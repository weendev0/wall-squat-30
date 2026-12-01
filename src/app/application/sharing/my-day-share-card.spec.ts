import { createTestApp } from '../testing/test-app';
import {
  checkOffMyDayRow,
  MY_DAY_MAX_ROWS,
  myDayPictureRows,
  myDayShareCard,
  MyDayShareRow,
  timedMyDayRow,
} from './my-day-share-card';
import { shareCaption, shareFileName, shareInvite, shareText } from './share-card';

const EXERCISE = { label: 'Exercise', icon: '' };
const READING = { label: 'Reading', icon: '' };
const WATER = { label: 'Water Drinking', icon: '💧' };

/** A row as the builders make it, for tests that only care about the card around it. */
function row(name: string, isDone: boolean, currentStreak = 0): MyDayShareRow {
  return {
    challengeName: name,
    category: READING,
    dayNumber: 1,
    isDone,
    result: isDone ? 'Done ✓' : 'Not yet',
    resultDetail: '',
    summary: isDone ? 'done' : 'not yet',
    currentStreak,
  };
}

/** BR-36: the My day card, with every running challenge on one picture. */
describe('My day share card', () => {
  describe('timed row', () => {
    async function squatWithAttempt(durationSeconds: number | null) {
      const app = createTestApp('2026-12-01');
      const squat = await app.startChallenge.execute(60);
      if (durationSeconds !== null) {
        await app.recordAttempt.execute({
          challengeId: squat.id,
          durationSeconds,
          source: 'timer',
        });
      }
      const [overview] = await app.getTimedOverviews.execute();
      return overview;
    }

    it("shows today's best time with a tick once the target is reached", async () => {
      const result = timedMyDayRow(await squatWithAttempt(84), 1, EXERCISE);

      expect(result).toMatchObject({
        challengeName: 'Wall Squat',
        dayNumber: 1,
        isDone: true,
        result: '1:24 ✓',
        resultDetail: 'target 1:00',
        summary: '1:24',
      });
    });

    it('shows the best time without a tick when it is under the target', async () => {
      const result = timedMyDayRow(await squatWithAttempt(48), 1, EXERCISE);

      expect(result).toMatchObject({ isDone: false, result: '0:48', summary: '0:48' });
    });

    it('says Not yet before the first attempt', async () => {
      const result = timedMyDayRow(await squatWithAttempt(null), 1, EXERCISE);

      expect(result).toMatchObject({
        isDone: false,
        result: 'Not yet',
        resultDetail: 'target 1:00',
        summary: 'not yet',
      });
    });
  });

  describe('check-off row', () => {
    it('says Done with a tick for a Just Done challenge, or Not yet', async () => {
      const app = createTestApp('2026-12-01');
      const reading = await app.startCheckOffChallenge.execute({
        name: 'Atomic Habits',
        category: 'reading',
      });
      let [overview] = await app.getCheckOffOverviews.execute();
      expect(checkOffMyDayRow(overview, 1, READING)).toMatchObject({
        isDone: false,
        result: 'Not yet',
      });

      await app.checkIn.execute({ challengeId: reading.id, note: 'Private thought' });
      [overview] = await app.getCheckOffOverviews.execute();

      const done = checkOffMyDayRow(overview, 1, READING);
      expect(done).toMatchObject({ isDone: true, result: 'Done ✓', summary: 'done' });
      expect(JSON.stringify(done)).not.toContain('Private thought'); // notes stay private
    });

    it('shows the count against the goal for a counted challenge such as water', async () => {
      const app = createTestApp('2026-12-01');
      const water = await app.addCheckOffCategory.execute({
        name: 'Water Drinking',
        tone: 'sky',
        icon: '💧',
        dailyGoal: 8,
        unit: 'glasses',
      });
      const challenge = await app.startCheckOffChallenge.execute({
        name: 'Drink more water',
        customCategoryId: water.id,
      });

      await app.checkIn.execute({ challengeId: challenge.id, count: 6 });
      let [overview] = await app.getCheckOffOverviews.execute();
      expect(checkOffMyDayRow(overview, 1, WATER)).toMatchObject({
        isDone: false,
        result: '6 / 8',
        resultDetail: 'glasses',
        summary: '6/8 glasses',
      });

      await app.checkIn.execute({ challengeId: challenge.id, count: 8 });
      [overview] = await app.getCheckOffOverviews.execute();
      expect(checkOffMyDayRow(overview, 1, WATER)).toMatchObject({
        isDone: true,
        result: '8 / 8 ✓',
      });
    });
  });

  describe('card', () => {
    it('counts the done challenges and names the day', () => {
      const card = myDayShareCard('2026-12-01', [row('A', true), row('B', false), row('C', true)]);

      expect(card).toMatchObject({
        kind: 'my-day',
        dateLabel: 'Tue 1 Dec',
        title: '2 of 3 done today',
        doneCount: 2,
      });
    });

    it('says All when every challenge is done', () => {
      expect(myDayShareCard('2026-12-01', [row('A', true), row('B', true)]).title).toBe(
        'All 2 done today',
      );
      expect(myDayShareCard('2026-12-01', [row('A', true)]).title).toBe('1 of 1 done today');
    });

    it('shows the longest current streak, but only from 2 days', () => {
      expect(myDayShareCard('2026-12-01', [row('A', true, 12), row('B', true, 3)]).bestStreak).toBe(
        12,
      );
      expect(myDayShareCard('2026-12-01', [row('A', true, 1)]).bestStreak).toBe(0);
    });

    it(`puts ${MY_DAY_MAX_ROWS} challenges on the picture and counts the rest`, () => {
      const rows = Array.from({ length: 8 }, (_, index) => row(`Challenge ${index + 1}`, true));

      const { shown, moreCount } = myDayPictureRows(myDayShareCard('2026-12-01', rows));

      expect(shown.map((each) => each.challengeName)).toEqual([
        'Challenge 1',
        'Challenge 2',
        'Challenge 3',
        'Challenge 4',
        'Challenge 5',
        'Challenge 6',
      ]);
      expect(moreCount).toBe(2);
    });
  });

  describe('message', () => {
    const card = myDayShareCard('2026-12-01', [
      { ...row('Wall Squat', true, 12), summary: '1:24' },
      row('Angular course', false),
    ]);

    it('lists every challenge in the caption, with the streak', () => {
      expect(shareCaption(card)).toBe(
        'My day, Tue 1 Dec: 1 of 2 done today 🔥 12-day streak\n' +
          '✅ Wall Squat: 1:24\n' +
          '⬜ Angular course: not yet',
      );
    });

    it('invites a friend to start a 30-day challenge, with the app link', () => {
      expect(shareInvite(card)).toMatch(
        /^Join me! Start your own 30-day challenge on 30 Days Challenges:\nhttps:\/\//,
      );
    });

    it('sends the same caption and invite as text, without a day strip', () => {
      expect(shareText(card)).toBe(`${shareCaption(card)}\n\n${shareInvite(card)}`);
    });

    it('names the picture after the day', () => {
      expect(shareFileName(card)).toBe('30-days-my-day-2026-12-01.png');
    });
  });
});
