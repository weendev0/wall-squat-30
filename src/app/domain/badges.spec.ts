import { badgeEarnedBetween, badgesFor } from './badges';

describe('BR-29: badges', () => {
  it('earns the 7, 14 and 30 day badges by days done', () => {
    expect(badgesFor(0).map((badge) => badge.isEarned)).toEqual([false, false, false]);
    expect(badgesFor(7).map((badge) => badge.isEarned)).toEqual([true, false, false]);
    expect(badgesFor(30).map((badge) => badge.isEarned)).toEqual([true, true, true]);
  });

  it('says how many days are still to go', () => {
    expect(badgesFor(10).map((badge) => badge.daysToGo)).toEqual([0, 4, 20]);
  });

  it('spots the badge a change has just earned', () => {
    expect(badgeEarnedBetween(6, 7)).toBe(7);
    expect(badgeEarnedBetween(13, 14)).toBe(14);
    expect(badgeEarnedBetween(29, 30)).toBe(30);
  });

  it('earns nothing between milestones, on a repeat or when days go down', () => {
    expect(badgeEarnedBetween(7, 8)).toBeNull();
    expect(badgeEarnedBetween(7, 7)).toBeNull();
    expect(badgeEarnedBetween(8, 6)).toBeNull();
  });

  it('returns the highest badge when one change passes two', () => {
    expect(badgeEarnedBetween(6, 14)).toBe(14);
  });
});
