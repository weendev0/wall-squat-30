import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { CalendarEntry } from '../../../application';
import { CHALLENGE_LENGTH_DAYS, LocalDate } from '../../../domain';
import { shortDateLabel } from '../../shared/date-label';
import { calendarRows, doneLabel } from './calendar-view';

/** BR-51: what was done on the picked date, one card per challenge. View only. */
@Component({
  selector: 'app-day-challenges',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './day-challenges.html',
  styleUrl: './day-challenges.scss',
})
export class DayChallenges {
  readonly date = input.required<LocalDate>();
  readonly entries = input.required<readonly CalendarEntry[]>();

  protected readonly challengeLength = CHALLENGE_LENGTH_DAYS;
  protected readonly title = computed(() => shortDateLabel(this.date()));
  protected readonly summary = computed(() => doneLabel(this.entries()));
  protected readonly rows = computed(() => calendarRows(this.entries()));
}
