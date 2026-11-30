import { BADGE_MILESTONE_DAYS } from './challenge-rules.constants';

/** BR-29: a badge is named by the days done it needs: 7, 14 or 30. */
export type BadgeMilestone = (typeof BADGE_MILESTONE_DAYS)[number];

/** One badge of a challenge, as shown on Progress. */
export interface Badge {
  readonly milestone: BadgeMilestone;
  readonly isEarned: boolean;
  /** Days still to do before it is earned; 0 once earned. */
  readonly daysToGo: number;
}

/**
 * BR-29: the 7, 14 and 30 day badges of one challenge.
 * They count days done (make-ups included), not the streak, so a missed day
 * never takes a badge away.
 */
export function badgesFor(daysComplete: number): Badge[] {
  return BADGE_MILESTONE_DAYS.map((milestone) => ({
    milestone,
    isEarned: daysComplete >= milestone,
    daysToGo: Math.max(0, milestone - daysComplete),
  }));
}

/**
 * BR-29: the badge earned by going from `daysBefore` to `daysAfter` days done, or null.
 * When one change passes more than one milestone, the highest one is returned.
 */
export function badgeEarnedBetween(daysBefore: number, daysAfter: number): BadgeMilestone | null {
  const passed = BADGE_MILESTONE_DAYS.filter(
    (milestone) => daysBefore < milestone && daysAfter >= milestone,
  );
  return passed.length > 0 ? passed[passed.length - 1] : null;
}
