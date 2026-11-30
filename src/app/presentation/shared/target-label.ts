import { formatDuration, nextTargetRaise, TimedChallenge } from '../../domain';

/** BR-28: "rises to 1:10 on day 15", or '' when the target does not rise again. */
export function nextRaiseLabel(challenge: TimedChallenge, dayNumber: number): string {
  const raise = nextTargetRaise(challenge.targetSeconds, challenge.targetIncrease, dayNumber);
  return raise === null
    ? ''
    : `rises to ${formatDuration(raise.targetSeconds)} on day ${raise.dayNumber}`;
}
