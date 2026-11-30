import { createTestApp } from '../testing/test-app';
import {
  checkInShareCard,
  progressShareCard,
  timedDayShareCard,
  checkOffCompletionShareCard,
  shareCaption,
  shareFileName,
  shareInvite,
  shareMessage,
  shareText,
  timedCompletionShareCard,
} from './share-card';

const READING = { label: 'Reading', icon: '' };
const WATER = { label: 'Water Drinking', icon: '💧' };
const EXERCISE = { label: 'Exercise', icon: '' };

/** BR-31: what a share picture shows and what its message says. */
describe('Share cards', () => {
  describe('daily check-in (card B)', () => {
    async function readingOnDay3() {
      const app = createTestApp('2026-11-23');
      const reading = await app.startCheckOffChallenge.execute({
        name: 'Atomic Habits',
        category: 'reading',
      });
      await app.checkIn.execute({ challengeId: reading.id });
      app.clock.currentDate = '2026-11-24';
      await app.checkIn.execute({ challengeId: reading.id });
      app.clock.currentDate = '2026-11-25';
      await app.checkIn.execute({ challengeId: reading.id, note: 'Make it obvious' });
      const [overview] = await app.getCheckOffOverviews.execute();
      return overview;
    }

    it('shows Done with a tick, the 30 days and the streak for Just Done', async () => {
      const card = checkInShareCard(await readingOnDay3(), 3, READING);

      expect(card).toMatchObject({
        kind: 'day',
        challengeName: 'Atomic Habits',
        category: READING,
        dayNumber: 3,
        headline: 'Done',
        headlineSuffix: '✓',
        summary: 'done ✅',
        note: 'Make it obvious',
        currentStreak: 3,
      });
      expect(card.days).toHaveLength(30);
      expect(card.days.slice(0, 4)).toEqual(['done', 'done', 'done', 'open']);
    });

    it('says the day and streak in the caption, and adds the note only when asked', async () => {
      const card = checkInShareCard(await readingOnDay3(), 3, READING);

      expect(shareCaption(card)).toBe(
        'Day 3 of my 30-day Atomic Habits challenge: done ✅ 🔥 3-day streak',
      );
      expect(shareCaption(card, true)).toBe(
        'Day 3 of my 30-day Atomic Habits challenge: done ✅ 🔥 3-day streak\n“Make it obvious”',
      );
    });

    it('puts the days so far as ✅ and ⬜ in the text message, with the app name', async () => {
      const app = createTestApp('2026-11-23');
      const reading = await app.startCheckOffChallenge.execute({
        name: 'Book',
        category: 'reading',
      });
      await app.checkIn.execute({ challengeId: reading.id });
      app.clock.currentDate = '2026-11-25'; // day 2 missed
      await app.checkIn.execute({ challengeId: reading.id });
      const [overview] = await app.getCheckOffOverviews.execute();

      const text = shareText(checkInShareCard(overview, 3, READING));

      expect(text).toMatch(/^Day 3 of my 30-day Book challenge: done ✅\n✅⬜✅\n\nJoin me!/);
    });

    it('shows the count against the goal for a counted category such as water', async () => {
      const app = createTestApp('2026-11-23');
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
      await app.checkIn.execute({ challengeId: challenge.id, count: 8 });
      const [overview] = await app.getCheckOffOverviews.execute();

      const card = checkInShareCard(overview, 1, WATER);

      expect(card).toMatchObject({
        headline: '8',
        headlineSuffix: 'of 8 glasses',
        summary: '8 of 8 glasses ✅',
      });
      expect(shareCaption(card)).toBe(
        'Day 1 of my 30-day Drink more water challenge: 8 of 8 glasses ✅',
      );
      expect(shareFileName(card)).toBe('30-days-drink-more-water-day-1.png');
    });
  });

  describe('any day, even before it is done', () => {
    it("shows a timed day's best time against that day's target", async () => {
      const app = createTestApp('2026-11-01');
      const squat = await app.startChallenge.execute(60);
      await app.recordAttempt.execute({
        challengeId: squat.id,
        durationSeconds: 70,
        source: 'timer',
      });
      app.clock.currentDate = '2026-11-02';
      await app.recordAttempt.execute({
        challengeId: squat.id,
        durationSeconds: 84,
        source: 'timer',
      });
      const [overview] = await app.getTimedOverviews.execute();

      const card = timedDayShareCard(overview, 2, EXERCISE);

      expect(card).toMatchObject({
        kind: 'day',
        dayNumber: 2,
        headline: '1:24',
        headlineSuffix: 'target 1:00',
        note: '',
        currentStreak: 2,
      });
      expect(shareCaption(card)).toBe(
        'Day 2 of my 30-day Wall Squat challenge: 1:24 (target 1:00) ✅ 🔥 2-day streak',
      );
    });

    it('shows the days done so far when today is not done yet', async () => {
      const app = createTestApp('2026-11-23');
      const reading = await app.startCheckOffChallenge.execute({
        name: 'Book',
        category: 'reading',
      });
      await app.checkIn.execute({ challengeId: reading.id });
      app.clock.currentDate = '2026-11-24';
      await app.checkIn.execute({ challengeId: reading.id });
      app.clock.currentDate = '2026-11-25'; // day 3, nothing yet
      const [overview] = await app.getCheckOffOverviews.execute();

      const card = progressShareCard(overview, 3, READING);

      expect(card).toMatchObject({ headline: '2', headlineSuffix: 'of 30 days', currentStreak: 2 });
      expect(shareCaption(card)).toBe(
        'Day 3 of my 30-day Book challenge: 2 of 30 days done so far 🔥 2-day streak',
      );
      expect(shareText(card)).toContain('✅✅⬜');
    });

    it('works for a timed challenge with nothing recorded yet', async () => {
      const app = createTestApp('2026-11-01');
      await app.startChallenge.execute(60, 'Plank');
      const [overview] = await app.getTimedOverviews.execute();

      const card = progressShareCard(overview, 1, EXERCISE);

      expect(shareCaption(card)).toBe(
        'Day 1 of my 30-day Plank challenge: 0 of 30 days done so far',
      );
    });
  });

  describe('30-day completion (card E)', () => {
    it('shows the days done, best, average and longest streak of a timed challenge', async () => {
      const app = createTestApp('2026-11-01');
      const squat = await app.startChallenge.execute(60);
      for (const [dayNumber, durationSeconds] of [
        [1, 62],
        [2, 102],
        [3, 61],
      ]) {
        app.clock.currentDate = `2026-11-0${dayNumber}`;
        await app.recordAttempt.execute({
          challengeId: squat.id,
          durationSeconds,
          source: 'timer',
        });
      }
      app.clock.currentDate = '2026-12-01'; // the day after day 30
      const [overview] = await app.getTimedOverviews.execute();

      const card = timedCompletionShareCard(overview, EXERCISE);

      expect(card).toMatchObject({
        kind: 'completion',
        challengeName: 'Wall Squat',
        dateRange: '1 Nov → 30 Nov',
        daysComplete: 3,
        stats: [
          { label: 'Best', value: '1:42' },
          { label: 'Average', value: '1:15' },
          { label: 'Longest streak', value: '3 days' },
        ],
      });
      expect(shareCaption(card)).toBe(
        'I finished my 30-day Wall Squat challenge! 🏆 3/30 days. Best hold 1:42.',
      );
      expect(shareFileName(card)).toBe('30-days-wall-squat-completed.png');
    });

    it('shows the longest streak, make-ups and notes of a Just Done challenge', async () => {
      const app = createTestApp('2026-11-01');
      const reading = await app.startCheckOffChallenge.execute({
        name: 'Book',
        category: 'reading',
      });
      await app.checkIn.execute({ challengeId: reading.id, note: 'Chapter 1' });
      app.clock.currentDate = '2026-11-03';
      await app.checkIn.execute({ challengeId: reading.id, dayNumber: 2 }); // a make-up
      await app.checkIn.execute({ challengeId: reading.id });
      app.clock.currentDate = '2026-12-01';
      const [overview] = await app.getCheckOffOverviews.execute();

      const card = checkOffCompletionShareCard(overview, READING);

      expect(card.daysComplete).toBe(3);
      expect(card.stats).toEqual([
        { label: 'Longest streak', value: '1 day' },
        { label: 'Make-ups', value: '1' },
        { label: 'Notes', value: '1' },
      ]);
      expect(shareCaption(card)).toBe(
        'I finished my 30-day Book challenge! 🏆 3/30 days. Longest streak 1 day.',
      );
    });

    it('adds up everything counted for a counted challenge', async () => {
      const app = createTestApp('2026-11-01');
      const water = await app.addCheckOffCategory.execute({
        name: 'Water Drinking',
        tone: 'sky',
        icon: '💧',
        dailyGoal: 8,
        unit: 'glasses',
      });
      const challenge = await app.startCheckOffChallenge.execute({
        name: 'Water',
        customCategoryId: water.id,
      });
      await app.checkIn.execute({ challengeId: challenge.id, count: 8 });
      app.clock.currentDate = '2026-11-02';
      await app.checkIn.execute({ challengeId: challenge.id, count: 5 });
      app.clock.currentDate = '2026-12-01';
      const [overview] = await app.getCheckOffOverviews.execute();

      const card = checkOffCompletionShareCard(overview, WATER);

      expect(card.stats[2]).toEqual({ label: 'Total glasses', value: '13' });
      expect(card.days.slice(0, 2)).toEqual(['done', 'partly']);
    });

    it('does not say "challenge" twice when the name already ends with it', async () => {
      const app = createTestApp('2026-11-01');
      await app.startChallenge.execute(60, 'Plank Challenge');
      app.clock.currentDate = '2026-12-01';
      const [overview] = await app.getTimedOverviews.execute();

      const card = timedCompletionShareCard(overview, EXERCISE);

      expect(shareCaption(card)).toBe('I finished my 30-day Plank Challenge! 🏆 0/30 days.');
      expect(card.stats[0]).toEqual({ label: 'Best', value: '–' });
    });
  });

  describe('invite (BR-33)', () => {
    it('invites a friend to the same timed challenge, with its target and the app link', async () => {
      const app = createTestApp('2026-11-01');
      await app.startChallenge.execute(75);
      const [overview] = await app.getTimedOverviews.execute();

      const invite = shareInvite(progressShareCard(overview, 1, EXERCISE));

      expect(invite).toBe(
        'Join me! Start your own 30-day Wall Squat challenge (target 1:15) on 30 Days Challenges:\n' +
          'https://weendev0.github.io/wall-squat-30/\n' +
          'On iPhone: open the link in Safari, then Share › Add to Home Screen.',
      );
    });

    it('gives the daily goal of a counted challenge such as water', async () => {
      const app = createTestApp('2026-11-01');
      const water = await app.addCheckOffCategory.execute({
        name: 'Water Drinking',
        tone: 'sky',
        icon: '💧',
        dailyGoal: 8,
        unit: 'glasses',
      });
      await app.startCheckOffChallenge.execute({ name: 'Water', customCategoryId: water.id });
      app.clock.currentDate = '2026-12-01';
      const [overview] = await app.getCheckOffOverviews.execute();

      const invite = shareInvite(checkOffCompletionShareCard(overview, WATER));

      expect(invite).toContain('Start your own 30-day Water challenge (8 glasses a day) on');
    });

    it('sends the caption first, then the invite, with the picture', async () => {
      const app = createTestApp('2026-11-01');
      await app.startCheckOffChallenge.execute({ name: 'Book', category: 'reading' });
      const [overview] = await app.getCheckOffOverviews.execute();
      const card = progressShareCard(overview, 1, READING);

      expect(shareMessage(card)).toBe(`${shareCaption(card)}\n\n${shareInvite(card)}`);
      expect(shareInvite(card)).toContain('Start your own 30-day Book challenge on');
    });
  });
});
