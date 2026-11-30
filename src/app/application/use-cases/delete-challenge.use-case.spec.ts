import { DomainError } from '../../domain';
import { createTestApp } from '../testing/test-app';

/** BR-32: delete one challenge and everything recorded in it. */
describe('DeleteChallengeUseCase (BR-32)', () => {
  async function squatAndReading() {
    const app = createTestApp('2026-11-23');
    const squat = await app.startChallenge.execute(60);
    await app.recordAttempt.execute({
      challengeId: squat.id,
      durationSeconds: 70,
      source: 'timer',
    });
    const reading = await app.startCheckOffChallenge.execute({
      name: 'Atomic Habits',
      category: 'reading',
    });
    await app.checkIn.execute({ challengeId: reading.id, note: 'Chapter 1' });
    return { app, squat, reading };
  }

  it('removes a timed challenge and its attempts, from Today and from History', async () => {
    const { app, squat } = await squatAndReading();

    await app.deleteChallenge.execute(squat.id);

    expect(await app.challenges.findById(squat.id)).toBeNull();
    expect(await app.attempts.findAll()).toEqual([]);
    expect(await app.getTimedOverviews.execute()).toEqual([]);
    expect(await app.getSessionHistory.execute()).toEqual([]);
  });

  it('removes a check-off challenge and its check-ins', async () => {
    const { app, reading } = await squatAndReading();

    await app.deleteChallenge.execute(reading.id);

    expect(await app.challenges.findById(reading.id)).toBeNull();
    expect(await app.checkIns.findAll()).toEqual([]);
    expect(await app.getCheckOffOverviews.execute()).toEqual([]);
  });

  it('leaves the other challenges as they are', async () => {
    const { app, squat, reading } = await squatAndReading();

    await app.deleteChallenge.execute(squat.id);

    expect(await app.challenges.findById(reading.id)).not.toBeNull();
    expect(await app.checkIns.findAll()).toHaveLength(1);
  });

  it('says so when the challenge is already gone', async () => {
    const app = createTestApp('2026-11-23');

    await expect(app.deleteChallenge.execute('missing')).rejects.toThrow(DomainError);
  });
});
