import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BadgeShelf } from '../../shared/badge-shelf';
import { CheckOffOverview } from '../../../application';
import {
  CHALLENGE_LENGTH_DAYS,
  CheckIn,
  CheckOffChallenge,
  DayResult,
  DayStatus,
  isCountedGoal,
} from '../../../domain';
import { shortDateLabel } from '../../shared/date-label';
import { DayAmount, dayAmountOf } from '../../shared/day-amount';

/** One square of a check-off 30-day grid, ready to show. */
interface CheckOffCell {
  readonly dayNumber: number;
  readonly status: DayStatus;
  readonly caption: string;
  readonly isToday: boolean;
  readonly isMadeUp: boolean;
  readonly hasNote: boolean;
  /** BR-27: the day's amount on the scale, such as 3/8. Null when nothing was counted. */
  readonly amount: DayAmount | null;
  /** BR-37: a day up to today can be opened on Check-in to change it. */
  readonly canChange: boolean;
  readonly accessibleLabel: string;
}

/**
 * Screen 15: the 30-day grid of a Reading, Course or Study challenge (BR-14 to BR-18).
 * BR-37: while the challenge runs, tapping today or an earlier day opens it on Check-in,
 * so a past Done, note or count can be changed, added or taken back.
 * Shares its look with the timed Progress screen (same stylesheet).
 */
@Component({
  selector: 'app-check-off-progress',
  imports: [BadgeShelf, NgTemplateOutlet, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './check-off-progress.html',
  styleUrl: './progress-page.scss',
})
export class CheckOffProgress {
  readonly overview = input.required<CheckOffOverview>();

  protected readonly challengeLength = CHALLENGE_LENGTH_DAYS;
  protected readonly isCounted = computed(() => isCountedGoal(this.overview().challenge.dailyGoal));
  protected readonly startedLabel = computed(() =>
    shortDateLabel(this.overview().challenge.startDate),
  );
  protected readonly daysToGo = computed(
    () => CHALLENGE_LENGTH_DAYS - this.overview().progress.daysComplete,
  );
  protected readonly completedShare = computed(
    () => this.overview().progress.daysComplete / CHALLENGE_LENGTH_DAYS,
  );
  protected readonly missedDayCount = computed(() => this.overview().progress.daysToMakeUp.length);

  protected readonly cells = computed<CheckOffCell[]>(() => {
    const { challenge, checkIns, days, todayDayNumber } = this.overview();
    return days.map((day) => {
      const checkIn = checkIns.find(({ dayNumber }) => dayNumber === day.dayNumber);
      const canChange = todayDayNumber !== null && day.dayNumber <= todayDayNumber;
      return toCell(day, todayDayNumber, countedAmount(challenge, checkIn), canChange);
    });
  });

  /** BR-37: days can only be changed while the challenge is still running. */
  protected readonly isRunning = computed(() => this.overview().todayDayNumber !== null);

  /** BR-17: the earliest missed day, while the challenge is still running. */
  protected readonly makeUpDay = computed<number | null>(() => {
    const overview = this.overview();
    const dayNumber = overview.progress.daysToMakeUp[0];
    return dayNumber !== undefined && overview.todayDayNumber !== null ? dayNumber : null;
  });
}

/** BR-27: only a counted day with something counted shows an amount. */
function countedAmount(
  challenge: CheckOffChallenge,
  checkIn: CheckIn | undefined,
): DayAmount | null {
  return checkIn === undefined ? null : dayAmountOf(challenge, checkIn);
}

function toCell(
  day: DayResult,
  todayDayNumber: number | null,
  amount: DayAmount | null,
  canChange: boolean,
): CheckOffCell {
  const caption = amount?.shortLabel ?? defaultCaption(day.status);
  const extras = [
    amount?.label ?? '',
    day.completedByMakeUp ? 'made up' : '',
    day.hasNote ? 'has a note' : '',
  ]
    .filter((part) => part !== '')
    .map((part) => `, ${part}`)
    .join('');
  return {
    dayNumber: day.dayNumber,
    status: day.status,
    caption,
    isToday: day.dayNumber === todayDayNumber,
    isMadeUp: day.completedByMakeUp,
    hasNote: day.hasNote,
    amount,
    canChange,
    accessibleLabel: `Day ${day.dayNumber}, ${spokenStatus(day.status)}${extras}`,
  };
}

function defaultCaption(status: DayStatus): string {
  if (status === 'complete') {
    return '✓';
  }
  return status === 'missed' ? 'missed' : '';
}

/** The day's status in words for VoiceOver. */
function spokenStatus(status: DayStatus): string {
  if (status === 'complete') {
    return 'done';
  }
  return status === 'under-target' ? 'goal not reached' : status;
}
