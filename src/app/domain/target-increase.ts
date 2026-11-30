import {
  CHALLENGE_LENGTH_DAYS,
  MAX_TARGET_INCREASE_EVERY_DAYS,
  MAX_TARGET_INCREASE_STEP_SECONDS,
  MAX_TARGET_SECONDS,
} from './challenge-rules.constants';
import { DomainError } from './domain-error';
import { formatDuration } from './duration-format';

/**
 * BR-28: how a timed challenge's daily target rises over the 30 days,
 * for example "+5 seconds every 7 days, up to 2:00".
 * It is chosen when the challenge starts and never changes afterwards.
 */
export interface TargetIncrease {
  /** Seconds added to the target each time it rises. */
  readonly stepSeconds: number;
  /** The target rises after every this many days: 7 means on day 8, 15, 22 and 29. */
  readonly everyDays: number;
  /** The target never goes above this. null means no cap (up to the app's maximum). */
  readonly maxSeconds: number | null;
}

/** BR-28: what the New challenge screen offers when the switch is turned on. */
export const DEFAULT_TARGET_INCREASE: TargetIncrease = {
  stepSeconds: 5,
  everyDays: 7,
  maxSeconds: null,
};

/**
 * BR-28: checks a target increase against the starting target and returns it.
 * The cap, when given, must be above the starting target, or the target could never rise.
 */
export function createTargetIncrease(
  increase: TargetIncrease,
  startingTargetSeconds: number,
): TargetIncrease {
  assertWholeNumberBetween(increase.stepSeconds, 1, MAX_TARGET_INCREASE_STEP_SECONDS, 'step');
  assertWholeNumberBetween(increase.everyDays, 1, MAX_TARGET_INCREASE_EVERY_DAYS, 'days');
  if (increase.maxSeconds !== null) {
    const isAboveStart = increase.maxSeconds > startingTargetSeconds;
    if (
      !Number.isInteger(increase.maxSeconds) ||
      !isAboveStart ||
      increase.maxSeconds > MAX_TARGET_SECONDS
    ) {
      throw new DomainError(
        `The maximum must be above the starting target and at most ${formatDuration(MAX_TARGET_SECONDS)}.`,
      );
    }
  }
  return { ...increase };
}

/**
 * BR-28: the target of one challenge day.
 * Day 1 always uses the starting target. With +5s every 7 days and a 1:00 start,
 * days 1-7 are 1:00, days 8-14 are 1:05, and so on, never above the cap.
 */
export function targetForDay(
  startingTargetSeconds: number,
  increase: TargetIncrease | null,
  dayNumber: number,
): number {
  if (increase === null) {
    return startingTargetSeconds;
  }
  const timesRaised = Math.floor((dayNumber - 1) / increase.everyDays);
  const cap = increase.maxSeconds ?? MAX_TARGET_SECONDS;
  return Math.min(startingTargetSeconds + timesRaised * increase.stepSeconds, cap);
}

/** The next day the target goes up, and what it goes up to. */
export interface TargetRaise {
  readonly dayNumber: number;
  readonly targetSeconds: number;
}

/**
 * BR-28: the first day after `dayNumber` with a higher target, so Today can say
 * "Rises to 1:05 on day 8". null when it never rises again (no increase, cap reached, or day 30).
 */
export function nextTargetRaise(
  startingTargetSeconds: number,
  increase: TargetIncrease | null,
  dayNumber: number,
): TargetRaise | null {
  const current = targetForDay(startingTargetSeconds, increase, dayNumber);
  for (let laterDay = dayNumber + 1; laterDay <= CHALLENGE_LENGTH_DAYS; laterDay++) {
    const target = targetForDay(startingTargetSeconds, increase, laterDay);
    if (target > current) {
      return { dayNumber: laterDay, targetSeconds: target };
    }
  }
  return null;
}

/** BR-28: a short summary, such as "+5s every 7 days, up to 2:00". Empty when there is no increase. */
export function describeTargetIncrease(increase: TargetIncrease | null): string {
  if (increase === null) {
    return '';
  }
  const days = increase.everyDays === 1 ? 'every day' : `every ${increase.everyDays} days`;
  const cap = increase.maxSeconds === null ? '' : `, up to ${formatDuration(increase.maxSeconds)}`;
  return `+${increase.stepSeconds}s ${days}${cap}`;
}

function assertWholeNumberBetween(
  value: number,
  min: number,
  max: number,
  what: 'step' | 'days',
): void {
  if (Number.isInteger(value) && value >= min && value <= max) {
    return;
  }
  const message =
    what === 'step'
      ? `The target can rise by ${min} to ${max} seconds at a time.`
      : `The target can rise every ${min} to ${max} days.`;
  throw new DomainError(message);
}
