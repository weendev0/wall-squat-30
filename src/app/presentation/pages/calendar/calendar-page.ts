import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnInit,
  PendingTasks,
  signal,
} from '@angular/core';
import { CalendarEntry, CalendarOverview, GetCalendarUseCase } from '../../../application';
import { addMonths, CalendarMonth, datesInMonth, LocalDate, monthOf } from '../../../domain';
import { monthLabel } from '../../shared/date-label';
import { isAllDone, isDone } from './calendar-view';
import { DayChallenges } from './day-challenges';
import { MonthGrid } from './month-grid';

/**
 * BR-51: a month calendar across every challenge. Tapping a date lists what was done that day.
 * It opens on today and goes back to the month of the first challenge.
 */
@Component({
  selector: 'app-calendar-page',
  imports: [DayChallenges, MonthGrid],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './calendar-page.html',
  styleUrl: './calendar-page.scss',
})
export class CalendarPage implements OnInit {
  private readonly getCalendar = inject(GetCalendarUseCase);
  private readonly pendingTasks = inject(PendingTasks);

  /** null until loaded. */
  protected readonly calendar = signal<CalendarOverview | null>(null);
  protected readonly errorMessage = signal('');
  protected readonly month = signal<CalendarMonth>('');
  protected readonly selectedDate = signal<LocalDate | null>(null);

  protected readonly title = computed(() => monthLabel(this.month()));
  protected readonly selectedEntries = computed(() => this.entriesOn(this.selectedDate()));

  /** "18 active days · 10 all done" */
  protected readonly summary = computed(() => {
    const days = datesInMonth(this.month()).map((date) => this.entriesOn(date));
    const activeCount = days.filter((entries) => entries.some(isDone)).length;
    const allDoneCount = days.filter(isAllDone).length;
    return `${activeCount} active ${activeCount === 1 ? 'day' : 'days'} · ${allDoneCount} all done`;
  });

  protected readonly canGoBack = computed(() => this.month() > this.firstMonth());
  protected readonly canGoForward = computed(() => this.month() < this.currentMonth());

  private readonly currentMonth = computed(() => monthOf(this.calendar()?.today ?? ''));
  /** The month of the oldest challenge, or this month when there is none. */
  private readonly firstMonth = computed(() => {
    const dates = [...(this.calendar()?.entriesByDate.keys() ?? [])];
    return dates.map(monthOf).reduce((a, b) => (a < b ? a : b), this.currentMonth());
  });

  async ngOnInit(): Promise<void> {
    await this.pendingTasks.run(() => this.load());
  }

  /** Moves to another month. This month opens on today; an earlier one waits for a tap. */
  protected showMonth(monthsAhead: number): void {
    const month = addMonths(this.month(), monthsAhead);
    this.month.set(month);
    this.selectedDate.set(month === this.currentMonth() ? this.calendar()!.today : null);
  }

  private async load(): Promise<void> {
    try {
      const calendar = await this.getCalendar.execute();
      this.month.set(monthOf(calendar.today));
      this.selectedDate.set(calendar.today);
      this.calendar.set(calendar);
    } catch {
      this.errorMessage.set('Could not load the calendar. Please try again.');
    }
  }

  private entriesOn(date: LocalDate | null): readonly CalendarEntry[] {
    return (date && this.calendar()?.entriesByDate.get(date)) || [];
  }
}
