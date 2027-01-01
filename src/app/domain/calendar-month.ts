import { addDays, daysBetween, LocalDate } from './local-date';

/**
 * A calendar month, written as 'YYYY-MM' (for example '2026-12').
 * A plain string for the same reasons as LocalDate: easy to compare, store and read in tests.
 */
export type CalendarMonth = string;

const DAYS_PER_WEEK = 7;
/** A known Monday, used to work out the weekday of any other date. */
const ANY_MONDAY: LocalDate = '2024-01-01';

/** The month a date falls in: '2026-12-18' → '2026-12'. */
export function monthOf(date: LocalDate): CalendarMonth {
  return date.slice(0, 7);
}

/** The month after (or before, with a negative number) `month`. */
export function addMonths(month: CalendarMonth, months: number): CalendarMonth {
  const [year, monthNumber] = month.split('-').map(Number);
  return new Date(Date.UTC(year, monthNumber - 1 + months, 1)).toISOString().slice(0, 7);
}

/** Every date of the month, from the 1st to the last day. */
export function datesInMonth(month: CalendarMonth): LocalDate[] {
  const firstDay = firstDayOf(month);
  const dayCount = daysBetween(firstDay, firstDayOf(addMonths(month, 1)));
  return Array.from({ length: dayCount }, (_, index) => addDays(firstDay, index));
}

/**
 * BR-51: how many empty squares come before the 1st in a calendar whose weeks start
 * on Monday: 0 when the 1st is a Monday, up to 6 when it is a Sunday.
 */
export function blankDaysBefore(month: CalendarMonth): number {
  const daysSinceMonday = daysBetween(ANY_MONDAY, firstDayOf(month)) % DAYS_PER_WEEK;
  return (daysSinceMonday + DAYS_PER_WEEK) % DAYS_PER_WEEK; // never negative, also before 2024
}

function firstDayOf(month: CalendarMonth): LocalDate {
  return `${month}-01`;
}
