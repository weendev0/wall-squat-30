import { createTestApp } from '../testing/test-app';

describe('GetCalendarUseCase (BR-51)', () => {
  type TestApp = ReturnType<typeof createTestApp>;

  /** The challenges of one date as [name, status], in the order the calendar shows them. */
  async function statusesOn(app: TestApp, date: string) {
    const { entriesByDate } = await app.getCalendar.execute();
    return (entriesByDate.get(date) ?? []).map(({ challenge, day }) => [
      challenge.name,
      day.status,
    ]);
  }

  async function startReading(app: TestApp) {
    return app.startCheckOffChallenge.execute({ name: 'Atomic Habits', category: 'reading' });
  }

  it('puts timed and check-off challenges together on their dates, oldest first', async () => {
    const app = createTestApp('2026-11-16');
    const squat = await app.startChallenge.execute(60);
    await app.recordAttempt.execute({
      challengeId: squat.id,
      durationSeconds: 65,
      source: 'timer',
    });
    app.clock.currentDate = '2026-11-17';
    const reading = await startReading(app);
    await app.checkIn.execute({ challengeId: reading.id, note: 'Chapter 1' });

    expect(await statusesOn(app, '2026-11-16')).toEqual([['Wall Squat', 'complete']]);
    expect(await statusesOn(app, '2026-11-17')).toEqual([
      ['Wall Squat', 'pending'],
      ['Atomic Habits', 'complete'],
    ]);
  });

  it('leaves out days before, after and still to come', async () => {
    const app = createTestApp('2026-11-16');
    await app.startChallenge.execute(60);

    const { today, entriesByDate } = await app.getCalendar.execute();

    expect(today).toBe('2026-11-16');
    expect([...entriesByDate.keys()]).toEqual(['2026-11-16']);
  });

  it('keeps finished challenges', async () => {
    const app = createTestApp('2026-10-01');
    const squat = await app.startChallenge.execute(60);
    await app.recordAttempt.execute({
      challengeId: squat.id,
      durationSeconds: 65,
      source: 'timer',
    });
    app.clock.currentDate = '2026-12-01';

    expect(await statusesOn(app, '2026-10-01')).toEqual([['Wall Squat', 'complete']]);
    expect(await statusesOn(app, '2026-10-30')).toEqual([['Wall Squat', 'missed']]);
    expect(await statusesOn(app, '2026-10-31')).toEqual([]);
  });

  it('counts a make-up on the day it was for, with the date it was done', async () => {
    const app = createTestApp('2026-11-16');
    const squat = await app.startChallenge.execute(60);
    const reading = await startReading(app);
    app.clock.currentDate = '2026-11-18';
    await app.recordAttempt.execute({
      challengeId: squat.id,
      dayNumber: 1,
      durationSeconds: 65,
      source: 'manual',
    });
    await app.checkIn.execute({ challengeId: reading.id, dayNumber: 1 });

    const { entriesByDate } = await app.getCalendar.execute();

    expect(entriesByDate.get('2026-11-16')!.map((entry) => entry.madeUpOn)).toEqual([
      '2026-11-18',
      '2026-11-18',
    ]);
    expect(entriesByDate.get('2026-11-18')!.map((entry) => entry.madeUpOn)).toEqual([null, null]);
  });

  it('BR-31: never calls the days after a restart missed', async () => {
    const app = createTestApp('2026-11-16');
    const firstRun = await app.startChallenge.execute(60);
    app.clock.currentDate = '2026-11-18';
    await app.restartChallenge.execute(firstRun.id);
    app.clock.currentDate = '2026-11-19';

    expect(await statusesOn(app, '2026-11-17')).toEqual([['Wall Squat', 'missed']]);
    expect(await statusesOn(app, '2026-11-18')).toEqual([['Wall Squat', 'missed']]); // new run only
    expect(await statusesOn(app, '2026-11-19')).toEqual([['Wall Squat', 'pending']]);
  });

  it('BR-31: still shows what the old run recorded on the day of the restart', async () => {
    const app = createTestApp('2026-11-16');
    const firstRun = await app.startChallenge.execute(60);
    await app.recordAttempt.execute({
      challengeId: firstRun.id,
      durationSeconds: 65,
      source: 'timer',
    });
    await app.restartChallenge.execute(firstRun.id);

    const statuses = await statusesOn(app, '2026-11-16');

    expect(statuses).toHaveLength(2);
    expect(statuses).toContainEqual(['Wall Squat', 'complete']);
    expect(statuses).toContainEqual(['Wall Squat', 'pending']);
  });
});
