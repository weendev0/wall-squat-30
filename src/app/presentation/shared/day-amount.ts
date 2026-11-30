import { CheckIn, CheckOffChallenge, isCheckInDone, isCountedGoal } from '../../domain';

/**
 * BR-27: how far one day of a counted challenge got, against its daily goal (the scale),
 * ready to show on Progress and History. For example 3 of 8 glasses.
 */
export interface DayAmount {
  /** "3 of 8 glasses" */
  readonly label: string;
  /** "3/8", short enough for a Progress grid square. */
  readonly shortLabel: string;
  /** How full the scale is, from 0 to 1. Above the goal it stays full. */
  readonly share: number;
  /** The goal was reached, so the day counts as done (BR-22). */
  readonly isDone: boolean;
}

/**
 * The amount of one day, or null for a Just Done challenge (it has no scale).
 * `checkIn` is undefined for a day where nothing was counted yet.
 */
export function dayAmountOf(
  challenge: CheckOffChallenge,
  checkIn: CheckIn | undefined,
): DayAmount | null {
  const { dailyGoal, unit } = challenge;
  if (!isCountedGoal(dailyGoal)) {
    return null;
  }
  const count = checkIn?.count ?? 0;
  return {
    label: `${count} of ${dailyGoal} ${unit}`,
    shortLabel: `${count}/${dailyGoal}`,
    share: Math.min(count / dailyGoal, 1),
    isDone: checkIn !== undefined && isCheckInDone(challenge, checkIn),
  };
}
