import Dexie from 'dexie';
import { DexieAttemptRepository } from './dexie-attempt-repository';
import { DexieChallengeRepository } from './dexie-challenge-repository';
import { DexieCheckInRepository } from './dexie-check-in-repository';
import { DexieTimedCategoryRepository } from './dexie-timed-category-repository';
import { WallSquatDatabase } from './wall-squat-database';

/**
 * Upgrade tests (spec section 5): data saved by an older app version must come
 * through an update unchanged. Each test writes old-shape data with a plain Dexie
 * database at the old version, then opens it with today's WallSquatDatabase.
 */
describe('WallSquatDatabase upgrades', () => {
  let name: string;

  beforeEach(() => {
    name = `upgrade-test-${crypto.randomUUID()}`;
  });

  afterEach(async () => {
    await Dexie.delete(name);
  });

  it('version 1 to 2: keeps the wall squat challenge and its attempts, and names it', async () => {
    const version1 = new Dexie(name);
    version1
      .version(1)
      .stores({ challenges: 'id, status, startDate', attempts: 'id, challengeId' });
    const oldChallenge = {
      id: 'c1',
      startDate: '2026-11-16',
      targetSeconds: 60,
      status: 'active',
      completedOn: null,
      celebrationShown: false,
    };
    const oldAttempt = {
      id: 'a1',
      challengeId: 'c1',
      dayNumber: 1,
      recordedOn: '2026-11-16',
      durationSeconds: 74,
      source: 'timer',
      isMakeUp: false,
      feeling: 'solid',
      note: 'Felt good',
    };
    await version1.table('challenges').put(oldChallenge);
    await version1.table('attempts').put(oldAttempt);
    version1.close();

    const upgraded = new WallSquatDatabase(name);
    const challenge = await new DexieChallengeRepository(upgraded).findById('c1');
    const attempts = await new DexieAttemptRepository(upgraded).findByChallenge('c1');

    expect(challenge).toEqual({
      ...oldChallenge,
      name: 'Wall Squat',
      kind: 'timed',
      category: 'exercise',
      targetIncrease: null,
    });
    expect(attempts).toEqual([oldAttempt]);
    expect(await upgraded.checkIns.count()).toBe(0);
    upgraded.close();
  });

  it('version 2 to 3: keeps every challenge and adds an empty categories table', async () => {
    const version2 = new Dexie(name);
    version2
      .version(1)
      .stores({ challenges: 'id, status, startDate', attempts: 'id, challengeId' });
    version2.version(2).stores({ checkIns: 'id, challengeId, &[challengeId+dayNumber]' });
    const oldChallenge = {
      id: 'c1',
      name: 'Wall squat',
      kind: 'timed',
      category: 'exercise',
      startDate: '2026-11-16',
      targetSeconds: 60,
      status: 'active',
      completedOn: null,
      celebrationShown: false,
    };
    await version2.table('challenges').put(oldChallenge);
    version2.close();

    const upgraded = new WallSquatDatabase(name);

    expect(await new DexieChallengeRepository(upgraded).findById('c1')).toEqual({
      ...oldChallenge,
      targetIncrease: null,
    });
    expect(await upgraded.timedCategories.count()).toBe(0);
    upgraded.close();
  });

  it('version 3 to 4: every old check-in stays done and old challenges become Just Done', async () => {
    const version3 = new Dexie(name);
    version3
      .version(1)
      .stores({ challenges: 'id, status, startDate', attempts: 'id, challengeId' });
    version3.version(2).stores({ checkIns: 'id, challengeId, &[challengeId+dayNumber]' });
    version3.version(3).stores({ timedCategories: 'id, order' });
    const oldReading = {
      id: 'r1',
      name: 'Atomic Habits',
      kind: 'checkoff',
      category: 'reading',
      startDate: '2026-11-16',
      status: 'active',
      completedOn: null,
      celebrationShown: false,
    };
    const oldSquat = {
      id: 'c1',
      name: 'Wall Squat',
      kind: 'timed',
      category: 'exercise',
      startDate: '2026-11-16',
      targetSeconds: 60,
      status: 'active',
      completedOn: null,
      celebrationShown: false,
    };
    const oldCheckIn = {
      id: 'k1',
      challengeId: 'r1',
      dayNumber: 1,
      recordedOn: '2026-11-16',
      isMakeUp: false,
      note: 'Chapter 1',
    };
    await version3.table('challenges').bulkPut([oldReading, oldSquat]);
    await version3.table('checkIns').put(oldCheckIn);
    version3.close();

    const upgraded = new WallSquatDatabase(name);
    const challenges = new DexieChallengeRepository(upgraded);

    expect(await challenges.findById('r1')).toEqual({
      ...oldReading,
      customCategoryId: null,
      dailyGoal: 1,
      unit: '',
    });
    expect(await challenges.findById('c1')).toEqual({ ...oldSquat, targetIncrease: null });
    expect(await new DexieCheckInRepository(upgraded).findByDay('r1', 1)).toEqual({
      ...oldCheckIn,
      count: 1,
    });
    expect(await upgraded.checkOffCategories.count()).toBe(0);
    upgraded.close();
  });

  it('version 4 to 5: old timed challenges keep the same target every day', async () => {
    const version4 = new Dexie(name);
    version4
      .version(1)
      .stores({ challenges: 'id, status, startDate', attempts: 'id, challengeId' });
    version4.version(2).stores({ checkIns: 'id, challengeId, &[challengeId+dayNumber]' });
    version4.version(3).stores({ timedCategories: 'id, order' });
    version4.version(4).stores({ checkOffCategories: 'id, order' });
    const oldPlank = {
      id: 'p1',
      name: 'Plank',
      kind: 'timed',
      category: 'exercise',
      startDate: '2026-11-20',
      targetSeconds: 45,
      status: 'active',
      completedOn: null,
      celebrationShown: false,
    };
    const oldReading = {
      id: 'r1',
      name: 'Atomic Habits',
      kind: 'checkoff',
      category: 'reading',
      customCategoryId: null,
      dailyGoal: 1,
      unit: '',
      startDate: '2026-11-20',
      status: 'active',
      completedOn: null,
      celebrationShown: false,
    };
    await version4.table('challenges').bulkPut([oldPlank, oldReading]);
    version4.close();

    const upgraded = new WallSquatDatabase(name);
    const challenges = new DexieChallengeRepository(upgraded);

    expect(await challenges.findById('p1')).toEqual({ ...oldPlank, targetIncrease: null });
    expect(await challenges.findById('r1')).toEqual(oldReading);
    upgraded.close();
  });

  it('version 5 to 6: old timed categories stay coral, as they always showed', async () => {
    const version5 = new Dexie(name);
    version5
      .version(1)
      .stores({ challenges: 'id, status, startDate', attempts: 'id, challengeId' });
    version5.version(2).stores({ checkIns: 'id, challengeId, &[challengeId+dayNumber]' });
    version5.version(3).stores({ timedCategories: 'id, order' });
    version5.version(4).stores({ checkOffCategories: 'id, order' });
    version5.version(5).stores({});
    await version5.table('timedCategories').bulkPut([
      { id: 't1', name: 'Plank', order: 0 },
      { id: 't2', name: 'Lunge hold', order: 1 },
    ]);
    version5.close();

    const upgraded = new WallSquatDatabase(name);
    const categories = new DexieTimedCategoryRepository(upgraded);

    expect(await categories.findAll()).toEqual([
      { id: 't1', name: 'Plank', tone: 'coral' },
      { id: 't2', name: 'Lunge hold', tone: 'coral' },
    ]);
    upgraded.close();
  });
  it('version 6 to 7: keeps every record and starts with an empty "to send" list', async () => {
    const version6 = new Dexie(name);
    version6
      .version(1)
      .stores({ challenges: 'id, status, startDate', attempts: 'id, challengeId' });
    version6.version(2).stores({ checkIns: 'id, challengeId, &[challengeId+dayNumber]' });
    version6.version(3).stores({ timedCategories: 'id, order' });
    version6.version(4).stores({ checkOffCategories: 'id, order' });
    version6.version(5).stores({});
    version6.version(6).stores({});
    await version6
      .table('timedCategories')
      .put({ id: 't1', name: 'Plank', tone: 'lilac', order: 0 });
    version6.close();

    const upgraded = new WallSquatDatabase(name);
    const categories = new DexieTimedCategoryRepository(upgraded);

    expect(await categories.findAll()).toEqual([{ id: 't1', name: 'Plank', tone: 'lilac' }]);
    expect(await upgraded.syncOutbox.count()).toBe(0);
    upgraded.close();
  });
});
