import { DomainError } from '../../domain';
import {
  FakeSyncGateway,
  InMemorySyncAccountStore,
  InMemorySyncOutbox,
  InMemorySyncRecordStore,
} from '../testing/sync-fakes';
import { MAX_RECORDS_PER_PUSH, SendPendingChangesUseCase } from './send-pending-changes.use-case';
import { StartSheetSyncUseCase } from './start-sheet-sync.use-case';
import { StopSheetSyncUseCase } from './stop-sheet-sync.use-case';
import { retryDelayMs } from './sync-retry';

describe('Google Sheet sync use cases', () => {
  let gateway: FakeSyncGateway;
  let accounts: InMemorySyncAccountStore;
  let records: InMemorySyncRecordStore;
  let outbox: InMemorySyncOutbox;
  let start: StartSheetSyncUseCase;
  let send: SendPendingChangesUseCase;

  const now = new Date('2026-12-10T09:00:00.000Z');
  const squat = { id: 'c1', name: 'Wall Squat', kind: 'timed', targetSeconds: 60 };
  const attempt = { id: 'a1', challengeId: 'c1', dayNumber: 1, durationSeconds: 74 };

  beforeEach(() => {
    gateway = new FakeSyncGateway();
    accounts = new InMemorySyncAccountStore();
    records = new InMemorySyncRecordStore();
    outbox = new InMemorySyncOutbox(records);
    start = new StartSheetSyncUseCase(gateway, accounts, outbox, records);
    send = new SendPendingChangesUseCase(gateway, accounts, outbox, records, () => now);
  });

  describe('StartSheetSyncUseCase', () => {
    it('refuses an email that does not look right, and saves nothing (BR-37)', async () => {
      await expect(start.execute('ween@')).rejects.toThrow(DomainError);

      expect(accounts.account).toBeNull();
    });

    it('remembers the email, lower-cased, and queues everything on the phone (BR-40)', async () => {
      records.put('challenge', squat);
      records.put('attempt', attempt);

      const result = await start.execute(' Ween@Example.com ');

      expect(accounts.account).toEqual({ email: 'ween@example.com', lastSavedAt: null });
      expect(result).toEqual({
        restored: false,
        queued: 2,
        counts: { challenges: 1, attempts: 1, checkIns: 0, categories: 0 },
      });
      expect(await outbox.count()).toBe(2);
    });

    it('brings back what the sheet holds for the email on a new phone (BR-43)', async () => {
      gateway.seed('ween@example.com', {
        kind: 'challenge',
        id: 'c1',
        deleted: false,
        changedAt: '2026-12-01T00:00:00.000Z',
        data: squat,
      });
      gateway.seed('ween@example.com', {
        kind: 'attempt',
        id: 'gone',
        deleted: true,
        changedAt: '2026-12-01T00:00:00.000Z',
      });

      const result = await start.execute('ween@example.com');

      expect(result.restored).toBe(true);
      expect(records.get('challenge', 'c1')).toEqual(squat);
      expect(records.get('attempt', 'gone')).toBeUndefined();
    });

    it('keeps a change made on this phone that was not sent yet over the sheet copy', async () => {
      const renamed = { ...squat, name: 'Wall Squat Pro' };
      records.put('challenge', renamed);
      outbox.add('challenge', 'c1', '2026-12-10T08:00:00.000Z');
      gateway.seed('ween@example.com', {
        kind: 'challenge',
        id: 'c1',
        deleted: false,
        changedAt: '2026-12-01T00:00:00.000Z',
        data: squat,
      });

      await start.execute('ween@example.com');

      expect(records.get('challenge', 'c1')).toEqual(renamed);
    });

    it('saves no email when the sheet cannot be reached, so the user can try again', async () => {
      gateway.failNextCalls = 1;

      await expect(start.execute('ween@example.com')).rejects.toThrow('No signal');

      expect(accounts.account).toBeNull();
    });
  });

  describe('SendPendingChangesUseCase', () => {
    it('sends nothing before an email is confirmed', async () => {
      outbox.add('challenge', 'c1', '2026-12-10T08:00:00.000Z');

      expect(await send.execute()).toEqual({ sent: 0, waiting: 1 });
      expect(gateway.pushes).toEqual([]);
    });

    it('sends each waiting record with its columns and data, and clears the list (BR-39)', async () => {
      accounts.save({ email: 'ween@example.com', lastSavedAt: null });
      records.put('challenge', squat);
      outbox.add('challenge', 'c1', '2026-12-10T08:00:00.000Z');

      const result = await send.execute();

      expect(result).toEqual({ sent: 1, waiting: 0 });
      expect(gateway.pushes[0]).toEqual([
        {
          kind: 'challenge',
          id: 'c1',
          deleted: false,
          changedAt: '2026-12-10T08:00:00.000Z',
          columns: expect.objectContaining({ Name: 'Wall Squat', Type: 'Timed', 'Target (s)': 60 }),
          data: squat,
        },
      ]);
      expect(accounts.account?.lastSavedAt).toBe('2026-12-10T09:00:00.000Z');
    });

    it('sends a deleted record as deleted, without its data (BR-42)', async () => {
      accounts.save({ email: 'ween@example.com', lastSavedAt: null });
      outbox.add('attempt', 'a1', '2026-12-10T08:00:00.000Z', true);

      await send.execute();

      expect(gateway.pushes[0]).toEqual([
        { kind: 'attempt', id: 'a1', deleted: true, changedAt: '2026-12-10T08:00:00.000Z' },
      ]);
    });

    it('sends in batches of at most 50, reporting after each one', async () => {
      accounts.save({ email: 'ween@example.com', lastSavedAt: null });
      for (let i = 0; i < MAX_RECORDS_PER_PUSH * 2 + 5; i++) {
        records.put('attempt', { ...attempt, id: `a${i}` });
        outbox.add('attempt', `a${i}`, '2026-12-10T08:00:00.000Z');
      }

      const waitingAfterEachBatch: number[] = [];

      const result = await send.execute(async () => {
        waitingAfterEachBatch.push(await outbox.count());
      });

      expect(gateway.pushes.map((batch) => batch.length)).toEqual([50, 50, 5]);
      expect(waitingAfterEachBatch).toEqual([55, 5, 0]);
      expect(result).toEqual({ sent: 105, waiting: 0 });
    });

    it('keeps everything waiting when there is no signal', async () => {
      accounts.save({ email: 'ween@example.com', lastSavedAt: null });
      records.put('challenge', squat);
      outbox.add('challenge', 'c1', '2026-12-10T08:00:00.000Z');
      gateway.failNextCalls = 1;

      await expect(send.execute()).rejects.toThrow('No signal');

      expect(await outbox.count()).toBe(1);
      expect(accounts.account?.lastSavedAt).toBeNull();
    });

    it('keeps a record the sheet did not confirm', async () => {
      accounts.save({ email: 'ween@example.com', lastSavedAt: null });
      records.put('challenge', squat);
      records.put('attempt', attempt);
      outbox.add('challenge', 'c1', '2026-12-10T08:00:00.000Z');
      outbox.add('attempt', 'a1', '2026-12-10T08:00:00.000Z');
      gateway.ignoredKeys.add('attempt:a1');

      expect(await send.execute()).toEqual({ sent: 1, waiting: 1 });
    });
  });

  it('StopSheetSyncUseCase forgets the email and keeps the waiting list (BR-44)', async () => {
    accounts.save({ email: 'ween@example.com', lastSavedAt: null });
    outbox.add('challenge', 'c1', '2026-12-10T08:00:00.000Z');

    new StopSheetSyncUseCase(accounts).execute();

    expect(accounts.account).toBeNull();
    expect(await outbox.count()).toBe(1);
  });

  it.each([
    [1, 30_000],
    [2, 120_000],
    [3, 600_000],
    [9, 600_000],
  ])('waits longer after each failure: %i in a row -> %i ms', (failures, delay) => {
    expect(retryDelayMs(failures)).toBe(delay);
  });
});
