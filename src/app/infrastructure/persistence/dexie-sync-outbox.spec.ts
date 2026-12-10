import {
  createAttempt,
  createCheckIn,
  createCheckOffChallenge,
  createTimedChallenge,
} from '../../domain';
import { aWaterCategory } from '../../domain/testing/domain-builders';
import { DexieAttemptRepository } from './dexie-attempt-repository';
import { DexieChallengeRepository } from './dexie-challenge-repository';
import { DexieCheckInRepository } from './dexie-check-in-repository';
import { DexieCheckOffCategoryRepository } from './dexie-check-off-category-repository';
import { DexieSyncOutbox } from './dexie-sync-outbox';
import { DexieTimedCategoryRepository } from './dexie-timed-category-repository';
import { WallSquatDatabase } from './wall-squat-database';

/**
 * The "to send" list for the Google Sheet (BR-38 to BR-42).
 * Every repository write must leave exactly one waiting change per record.
 */
describe('DexieSyncOutbox', () => {
  let database: WallSquatDatabase;
  let time: Date;
  let outbox: DexieSyncOutbox;
  let challenges: DexieChallengeRepository;
  let attempts: DexieAttemptRepository;
  let checkIns: DexieCheckInRepository;
  let timedCategories: DexieTimedCategoryRepository;
  let checkOffCategories: DexieCheckOffCategoryRepository;

  const squat = createTimedChallenge({ id: 'c1', startDate: '2026-11-16', targetSeconds: 60 });
  const attemptOn = (id: string, dayNumber: number) =>
    createAttempt({
      id,
      challenge: squat,
      dayNumber,
      recordedOn: '2026-11-17',
      durationSeconds: 65,
      source: 'timer',
    });
  const reading = createCheckOffChallenge({
    id: 'r1',
    startDate: '2026-11-23',
    name: 'Atomic Habits',
    category: 'reading',
  });
  const checkIn = createCheckIn({
    id: 'k1',
    challenge: reading,
    dayNumber: 1,
    recordedOn: '2026-11-23',
  });

  beforeEach(() => {
    database = new WallSquatDatabase(`test-${crypto.randomUUID()}`);
    time = new Date('2026-12-10T07:15:00.000Z');
    outbox = new DexieSyncOutbox(database, () => time);
    challenges = new DexieChallengeRepository(database, outbox);
    attempts = new DexieAttemptRepository(database, outbox);
    checkIns = new DexieCheckInRepository(database, outbox);
    timedCategories = new DexieTimedCategoryRepository(database, outbox);
    checkOffCategories = new DexieCheckOffCategoryRepository(database, outbox);
  });

  afterEach(async () => {
    await database.delete();
  });

  it('starts empty', async () => {
    expect(await outbox.count()).toBe(0);
  });

  it('queues every saved record, of every kind, with the time of the change', async () => {
    await challenges.save(squat);
    await attempts.save(attemptOn('a1', 1));
    await checkIns.save(checkIn);
    await timedCategories.save({ id: 't1', name: 'Plank', tone: 'lilac' });
    await checkOffCategories.save(aWaterCategory());

    const waiting = await outbox.findAll();

    expect(waiting.map((change) => change.key).sort()).toEqual(
      [
        'attempt:a1',
        'challenge:c1',
        'checkIn:k1',
        `checkOffCategory:${aWaterCategory().id}`,
        'timedCategory:t1',
      ].sort(),
    );
    expect(waiting.every((change) => !change.deleted)).toBe(true);
    expect(waiting.every((change) => change.changedAt === '2026-12-10T07:15:00.000Z')).toBe(true);
  });

  it('keeps one waiting change per record, however often it is saved', async () => {
    await challenges.save(squat);
    time = new Date('2026-12-10T08:00:00.000Z');
    await challenges.save({ ...squat, name: 'Wall Squat Pro' });

    const waiting = await outbox.findAll();

    expect(waiting).toEqual([
      {
        key: 'challenge:c1',
        kind: 'challenge',
        recordId: 'c1',
        deleted: false,
        changedAt: '2026-12-10T08:00:00.000Z',
        version: 2,
      },
    ]);
  });

  it('marks a deleted record as deleted (BR-42)', async () => {
    await attempts.save(attemptOn('a1', 1));
    await attempts.delete('a1');

    expect(await outbox.findAll()).toEqual([
      expect.objectContaining({ key: 'attempt:a1', deleted: true }),
    ]);
  });

  it('marks every attempt and check-in of a deleted challenge as deleted', async () => {
    await attempts.save(attemptOn('a1', 1));
    await attempts.save(attemptOn('a2', 2));
    await checkIns.save(checkIn);
    await outbox.remove(await outbox.findAll());

    await attempts.deleteByChallenge('c1');
    await checkIns.deleteByChallenge('r1');

    const waiting = await outbox.findAll();
    expect(waiting.map((change) => change.key).sort()).toEqual([
      'attempt:a1',
      'attempt:a2',
      'checkIn:k1',
    ]);
    expect(waiting.every((change) => change.deleted)).toBe(true);
  });

  it('marks everything as deleted when all history is reset', async () => {
    await challenges.save(squat);
    await attempts.save(attemptOn('a1', 1));
    await timedCategories.save({ id: 't1', name: 'Plank', tone: 'lilac' });
    await outbox.remove(await outbox.findAll());

    await challenges.deleteAll();
    await attempts.deleteAll();
    await timedCategories.deleteAll();

    const waiting = await outbox.findAll();
    expect(waiting).toHaveLength(3);
    expect(waiting.every((change) => change.deleted)).toBe(true);
  });

  it('removes changes the sheet confirmed', async () => {
    await challenges.save(squat);

    await outbox.remove(await outbox.findAll());

    expect(await outbox.count()).toBe(0);
  });

  it('keeps a change made again while the first one was being sent', async () => {
    await challenges.save(squat);
    const sending = await outbox.findAll();
    await challenges.save({ ...squat, name: 'Wall Squat Pro' });

    await outbox.remove(sending);

    expect(await outbox.findAll()).toEqual([expect.objectContaining({ version: 2 })]);
  });

  it('puts every record on the phone in the list for the first copy (BR-40)', async () => {
    await challenges.save(squat);
    await attempts.save(attemptOn('a1', 1));
    await checkIns.save(checkIn);
    await checkOffCategories.save(aWaterCategory());
    await outbox.remove(await outbox.findAll());

    const added = await outbox.addEverything();

    expect(added).toBe(4);
    expect(await outbox.count()).toBe(4);
  });

  it('does not save the record when queuing it fails, so nothing is ever missed', async () => {
    const failing = new DexieSyncOutbox(database);
    failing.recordSaved = () => Promise.reject(new Error('disk full'));
    const repository = new DexieChallengeRepository(database, failing);

    await expect(repository.save(squat)).rejects.toThrow('disk full');

    expect(await challenges.findById('c1')).toBeNull();
  });
});
