import { createTimedChallenge, targetOnDay } from './challenge';
import { buildDayResults } from './day-result';
import { DomainError } from './domain-error';
import {
  createTargetIncrease,
  DEFAULT_TARGET_INCREASE,
  describeTargetIncrease,
  nextTargetRaise,
  TargetIncrease,
  targetForDay,
} from './target-increase';
import { aChallenge, anAttempt, START_DATE } from './testing/domain-builders';

describe('BR-28: progressive target', () => {
  const plusFiveWeekly: TargetIncrease = { stepSeconds: 5, everyDays: 7, maxSeconds: null };

  describe('targetForDay', () => {
    it('keeps the same target every day without an increase', () => {
      expect(targetForDay(60, null, 1)).toBe(60);
      expect(targetForDay(60, null, 30)).toBe(60);
    });

    it('rises by the step after every N days', () => {
      expect(targetForDay(60, plusFiveWeekly, 1)).toBe(60);
      expect(targetForDay(60, plusFiveWeekly, 7)).toBe(60);
      expect(targetForDay(60, plusFiveWeekly, 8)).toBe(65);
      expect(targetForDay(60, plusFiveWeekly, 15)).toBe(70);
      expect(targetForDay(60, plusFiveWeekly, 30)).toBe(80);
    });

    it('never goes above the cap', () => {
      const capped = { ...plusFiveWeekly, maxSeconds: 70 };
      expect(targetForDay(60, capped, 22)).toBe(70);
      expect(targetForDay(60, capped, 30)).toBe(70);
    });
  });

  describe('createTargetIncrease', () => {
    it('accepts the defaults', () => {
      expect(createTargetIncrease(DEFAULT_TARGET_INCREASE, 60)).toEqual(DEFAULT_TARGET_INCREASE);
    });

    it.each([
      [{ ...plusFiveWeekly, stepSeconds: 0 }],
      [{ ...plusFiveWeekly, stepSeconds: 61 }],
      [{ ...plusFiveWeekly, stepSeconds: 2.5 }],
      [{ ...plusFiveWeekly, everyDays: 0 }],
      [{ ...plusFiveWeekly, everyDays: 16 }],
      [{ ...plusFiveWeekly, maxSeconds: 60 }],
      [{ ...plusFiveWeekly, maxSeconds: 601 }],
    ])('rejects %o for a 1:00 start', (increase) => {
      expect(() => createTargetIncrease(increase, 60)).toThrow(DomainError);
    });
  });

  it('nextTargetRaise tells when and to what the target rises next', () => {
    expect(nextTargetRaise(60, plusFiveWeekly, 3)).toEqual({ dayNumber: 8, targetSeconds: 65 });
    expect(nextTargetRaise(60, plusFiveWeekly, 29)).toBeNull();
    expect(nextTargetRaise(60, { ...plusFiveWeekly, maxSeconds: 65 }, 9)).toBeNull();
    expect(nextTargetRaise(60, null, 1)).toBeNull();
  });

  it('describes the increase in a few words', () => {
    expect(describeTargetIncrease(plusFiveWeekly)).toBe('+5s every 7 days');
    expect(describeTargetIncrease({ stepSeconds: 2, everyDays: 1, maxSeconds: 120 })).toBe(
      '+2s every day, up to 2:00',
    );
    expect(describeTargetIncrease(null)).toBe('');
  });

  describe('on a timed challenge', () => {
    const challenge = aChallenge({ targetSeconds: 60, targetIncrease: plusFiveWeekly });

    it('is stored on the challenge and checked when it starts', () => {
      expect(challenge.targetIncrease).toEqual(plusFiveWeekly);
      expect(aChallenge().targetIncrease).toBeNull();
      expect(() =>
        createTimedChallenge({
          id: 'c',
          startDate: START_DATE,
          targetSeconds: 60,
          targetIncrease: { ...plusFiveWeekly, maxSeconds: 30 },
        }),
      ).toThrow(DomainError);
    });

    it('gives each day its own target', () => {
      expect(targetOnDay(challenge, 7)).toBe(60);
      expect(targetOnDay(challenge, 8)).toBe(65);
    });

    it("judges each day against that day's target, so earlier days stay done", () => {
      const attempts = [anAttempt(challenge, 7, 62), anAttempt(challenge, 8, 62)];
      const days = buildDayResults(challenge, attempts, '2026-11-27');
      expect(days[6]).toMatchObject({ status: 'complete', targetSeconds: 60 });
      expect(days[7]).toMatchObject({ status: 'under-target', targetSeconds: 65 });
    });
  });
});
