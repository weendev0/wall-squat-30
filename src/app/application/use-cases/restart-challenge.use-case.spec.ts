import { DomainError } from '../../domain';
import { createTestApp } from '../testing/test-app';

/** BR-31: restart one challenge at day 1, keeping the old run in history. */
describe('RestartChallengeUseCase (BR-31)', () => {
  async function wallSquatOnDay6() {
    const app = createTestApp('2026-11-16');
    const old = await app.startChallenge.execute(60);
    await app.recordAttempt.execute({ challengeId: old.id, durationSeconds: 90, source: 'timer' });
    app.clock.currentDate = '2026-11-21'; // Day 6
    return { app, old };
  }

  it('starts the challenge again at day 1 today', async () => {
    const { app, old } = await wallSquatOnDay6();

    const newRun = await app.restartChallenge.execute(old.id);

    const [overview] = await app.getTimedOverviews.execute();
    expect(overview.challenge.id).toBe(newRun.id);
    expect(overview.todayDayNumber).toBe(1);
    expect(overview.progress.daysComplete).toBe(0); // so badges start from zero (BR-29)
  });

  it('keeps the old run and its attempts in history as restarted', async () => {
    const { app, old } = await wallSquatOnDay6();

    await app.restartChallenge.execute(old.id);

    expect(await app.challenges.findById(old.id)).toMatchObject({ status: 'restarted' });
    expect(await app.attempts.findAll()).toHaveLength(1);
    const history = await app.getSessionHistory.execute();
    expect(history.map((sessions) => sessions.challenge.id)).toContain(old.id);
  });

  it('keeps the personal best of the category (BR-30)', async () => {
    const { app, old } = await wallSquatOnDay6();

    await app.restartChallenge.execute(old.id);

    const [overview] = await app.getTimedOverviews.execute();
    expect(overview.categoryBestSeconds).toBe(90);
  });

  it('never shows a celebration for the restarted run', async () => {
    const { app, old } = await wallSquatOnDay6();

    await app.restartChallenge.execute(old.id);

    const overviews = await app.getTimedOverviews.execute();
    expect(overviews.some((overview) => overview.needsCelebration)).toBe(false);
  });

  it('leaves other running challenges alone', async () => {
    const { app, old } = await wallSquatOnDay6();
    const reading = await app.startCheckOffChallenge.execute({
      name: 'Atomic Habits',
      category: 'reading',
    });

    await app.restartChallenge.execute(old.id);

    expect(await app.challenges.findById(reading.id)).toEqual(reading);
  });

  it('restarts a check-off challenge too', async () => {
    const app = createTestApp('2026-11-16');
    const reading = await app.startCheckOffChallenge.execute({
      name: 'Atomic Habits',
      category: 'reading',
    });
    await app.checkIn.execute({ challengeId: reading.id, dayNumber: 1 });
    app.clock.currentDate = '2026-11-18';

    const newRun = await app.restartChallenge.execute(reading.id);

    const overviews = await app.getCheckOffOverviews.execute();
    const running = overviews.filter((overview) => overview.challenge.status === 'active');
    expect(running.map((overview) => overview.challenge.id)).toEqual([newRun.id]);
    expect(running[0].progress.daysComplete).toBe(0);
  });

  it('fails clearly for an unknown challenge', async () => {
    const app = createTestApp();
    await expect(app.restartChallenge.execute('nope')).rejects.toThrow(DomainError);
  });
});
