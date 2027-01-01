import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { CalendarEntry } from '../../../application';
import { blankDaysBefore, CalendarMonth, datesInMonth, LocalDate } from '../../../domain';
import { challengeLook } from '../../shared/challenge-category';
import { shortDateLabel } from '../../shared/date-label';
import { doneLabel, isAllDone, isDone } from './calendar-view';

/** One challenge of a day, as a dot in its category colour. */
interface Dot {
  readonly challengeId: string;
  readonly toneClass: string;
  readonly isDone: boolean;
}

/** One date of the month. */
interface DateCell {
  readonly date: LocalDate;
  readonly dayOfMonth: number;
  readonly isFuture: boolean;
  readonly isAllDone: boolean;
  readonly dots: readonly Dot[];
  /** How many challenges did not fit as a dot. */
  readonly hiddenCount: number;
  readonly accessibleLabel: string;
}

/** Five dots fit under a date. With more challenges, four dots and "+2" are shown. */
const MAX_DOTS = 5;

/** BR-51: one month, Monday first, with a coloured dot per challenge under each date. */
@Component({
  selector: 'app-month-grid',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './month-grid.html',
  styleUrl: './month-grid.scss',
})
export class MonthGrid {
  readonly month = input.required<CalendarMonth>();
  readonly today = input.required<LocalDate>();
  readonly entriesByDate = input.required<ReadonlyMap<LocalDate, readonly CalendarEntry[]>>();
  readonly selectedDate = input.required<LocalDate | null>();
  readonly dateSelected = output<LocalDate>();

  protected readonly weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  /** The 1st goes in the column of its weekday; the other dates follow by themselves. */
  protected readonly firstColumn = computed(() => blankDaysBefore(this.month()) + 1);
  protected readonly cells = computed(() =>
    datesInMonth(this.month()).map((date) => this.toCell(date)),
  );

  private toCell(date: LocalDate): DateCell {
    const entries = this.entriesByDate().get(date) ?? [];
    const dotCount = entries.length > MAX_DOTS ? MAX_DOTS - 1 : entries.length;
    return {
      date,
      dayOfMonth: Number(date.slice(-2)),
      isFuture: date > this.today(),
      isAllDone: isAllDone(entries),
      dots: entries.slice(0, dotCount).map(toDot),
      hiddenCount: entries.length - dotCount,
      accessibleLabel: [shortDateLabel(date), doneLabel(entries)].filter(Boolean).join(', '),
    };
  }
}

function toDot(entry: CalendarEntry): Dot {
  return {
    challengeId: entry.challenge.id,
    toneClass: challengeLook(entry.challenge, entry.category).toneClass,
    isDone: isDone(entry),
  };
}
