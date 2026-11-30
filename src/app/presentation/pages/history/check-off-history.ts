import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { CheckOffOverview } from '../../../application';
import { CHALLENGE_LENGTH_DAYS, dateOfDay, isCountedGoal } from '../../../domain';
import { shortDateLabel } from '../../shared/date-label';
import { DayAmount, dayAmountOf } from '../../shared/day-amount';

/** One recorded day in the list. */
interface DayRow {
  readonly id: string;
  readonly title: string;
  readonly note: string;
  /** Shown when there is no note: "Done, no note", or nothing for a counted day. */
  readonly emptyNoteText: string;
  readonly isMakeUp: boolean;
  /** BR-27: how much was counted against the daily goal. Null for Just Done. */
  readonly amount: DayAmount | null;
}

/** The third total: notes for Just Done, the total amount for a counted challenge. */
interface ThirdStat {
  readonly label: string;
  readonly value: number;
}

/**
 * History of a check-off challenge: its totals and every recorded day, newest first,
 * with its note (BR-15) and, for a counted challenge, its amount on the scale (BR-27). Shares its look with the timed History screen.
 */
@Component({
  selector: 'app-check-off-history',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './check-off-history.html',
  styleUrl: './history-page.scss',
})
export class CheckOffHistory {
  readonly overview = input.required<CheckOffOverview>();

  protected readonly challengeLength = CHALLENGE_LENGTH_DAYS;

  protected readonly isCounted = computed(() => isCountedGoal(this.overview().challenge.dailyGoal));

  protected readonly thirdStat = computed<ThirdStat>(() => {
    const { challenge, checkIns } = this.overview();
    if (this.isCounted()) {
      const total = checkIns.reduce((sum, checkIn) => sum + checkIn.count, 0);
      return { label: `Total ${challenge.unit}`, value: total };
    }
    return { label: 'Notes', value: checkIns.filter(({ note }) => note !== '').length };
  });

  /**
   * Every recorded day, newest first (the overview already sorts them). A counted day
   * shows up as soon as something was counted, even before it reaches the goal (BR-27).
   */
  protected readonly rows = computed<DayRow[]>(() => {
    const { challenge, checkIns } = this.overview();
    return checkIns.map((checkIn) => ({
      id: checkIn.id,
      title: `Day ${checkIn.dayNumber} · ${shortDateLabel(dateOfDay(challenge, checkIn.dayNumber))}`,
      note: checkIn.note,
      emptyNoteText: this.isCounted() ? '' : 'Done, no note',
      isMakeUp: checkIn.isMakeUp,
      amount: dayAmountOf(challenge, checkIn),
    }));
  });
}
