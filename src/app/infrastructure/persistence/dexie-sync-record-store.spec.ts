import { createTimedChallenge } from '../../domain';
import { DexieChallengeRepository } from './dexie-challenge-repository';
import { DexieSyncOutbox } from './dexie-sync-outbox';
import { DexieSyncRecordStore } from './dexie-sync-record-store';
import { WallSquatDatabase } from './wall-squat-database';

describe('DexieSyncRecordStore', () => {
  let database: WallSquatDatabase;
  let store: DexieSyncRecordStore;
  const squat = createTimedChallenge({ id: 'c1', startDate: '2026-11-16', targetSeconds: 60 });

  beforeEach(() => {
    database = new WallSquatDatabase(`test-${crypto.randomUUID()}`);
    store = new DexieSyncRecordStore(database);
  });

  afterEach(async () => {
    await database.delete();
  });

  it('reads records as stored, leaving out ids that are gone', async () => {
    await new DexieChallengeRepository(database).save(squat);

    const found = await store.read('challenge', ['c1', 'missing']);

    expect([...found.keys()]).toEqual(['c1']);
    expect(found.get('c1')).toEqual(squat);
  });

  it('restores live records and removes deleted ones, without queuing them', async () => {
    await database.attempts.put({ id: 'a-old' } as never);

    await store.applyFromSheet([
      { kind: 'challenge', id: 'c1', deleted: false, changedAt: 'x', data: squat },
      { kind: 'attempt', id: 'a-old', deleted: true, changedAt: 'x', data: null },
      { kind: 'attempt', id: 'bad', deleted: false, changedAt: 'x', data: { id: 'other' } },
    ]);

    expect(await new DexieChallengeRepository(database).findById('c1')).toEqual(squat);
    expect(await database.attempts.count()).toBe(0);
    expect(await new DexieSyncOutbox(database).count()).toBe(0);
  });

  it('counts the records of each kind', async () => {
    await database.challenges.put(squat);
    await database.timedCategories.put({ id: 't1', name: 'Plank', tone: 'lilac', order: 0 });

    expect(await store.count()).toEqual({ challenges: 1, attempts: 0, checkIns: 0, categories: 1 });
  });
});
