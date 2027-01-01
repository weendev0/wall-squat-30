import { CalendarMonth, LocalDate } from '../../domain';

/** '2026-11-27' → 'Fri 27 Nov', in the phone's local calendar. */
export function shortDateLabel(date: LocalDate): string {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
}

/** '2026-12' → 'December 2026'. */
export function monthLabel(month: CalendarMonth): string {
  const [year, monthNumber] = month.split('-').map(Number);
  return new Date(year, monthNumber - 1, 1).toLocaleDateString('en-GB', {
    month: 'long',
    year: 'numeric',
  });
}
