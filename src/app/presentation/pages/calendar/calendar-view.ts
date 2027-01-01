import { CalendarEntry, CheckOffCalendarEntry, TimedCalendarEntry } from '../../../application';
import { formatDuration } from '../../../domain';
import { CategoryLook, challengeLook } from '../../shared/challenge-category';
import { shortDateLabel } from '../../shared/date-label';
import { dayAmountOf } from '../../shared/day-amount';

/** Turns calendar entries into the words the Calendar screen shows (BR-51). */

/** One challenge in the list under the calendar. */
export interface CalendarRow {
  readonly challengeId: string;
  readonly name: string;
  readonly look: CategoryLook;
  readonly dayNumber: number;
  /** What was recorded, for example "Best 1:12 · 3 attempts". Empty when Done says it all. */
  readonly detail: string;
  readonly notes: readonly string[];
  /** "Made up on Mon 14 Dec", or empty. */
  readonly makeUpLabel: string;
  readonly statusLabel: string;
  readonly isDone: boolean;
}

export function isDone(entry: CalendarEntry): boolean {
  return entry.day.status === 'complete';
}

/** True when at least one challenge was running and every one of them was done. */
export function isAllDone(entries: readonly CalendarEntry[]): boolean {
  return entries.length > 0 && entries.every(isDone);
}

/** "3 of 4 done", or empty when no challenge was running. */
export function doneLabel(entries: readonly CalendarEntry[]): string {
  return entries.length === 0 ? '' : `${entries.filter(isDone).length} of ${entries.length} done`;
}

/** The rows of one day: the done challenges first, then the others. */
export function calendarRows(entries: readonly CalendarEntry[]): CalendarRow[] {
  const done = entries.filter(isDone);
  const notDone = entries.filter((entry) => !isDone(entry));
  return [...done, ...notDone].map(toRow);
}

function toRow(entry: CalendarEntry): CalendarRow {
  const { challenge, category, day, madeUpOn } = entry;
  return {
    challengeId: challenge.id,
    name: challenge.name,
    look: challengeLook(challenge, category),
    dayNumber: day.dayNumber,
    detail: entry.kind === 'timed' ? timedDetail(entry) : checkOffDetail(entry),
    notes: notesOf(entry),
    makeUpLabel: madeUpOn === null ? '' : `Made up on ${shortDateLabel(madeUpOn)}`,
    statusLabel: statusLabel(entry),
    isDone: isDone(entry),
  };
}

function timedDetail({ day }: TimedCalendarEntry): string {
  if (day.bestSeconds === null) {
    return '';
  }
  const target = day.status === 'complete' ? '' : ` of ${formatDuration(day.targetSeconds ?? 0)}`;
  const attempts = `${day.attemptCount} ${day.attemptCount === 1 ? 'attempt' : 'attempts'}`;
  return `Best ${formatDuration(day.bestSeconds)}${target} · ${attempts}`;
}

/** BR-27: a counted challenge shows its amount; a Just Done one has nothing to add. */
function checkOffDetail({ challenge, checkIn }: CheckOffCalendarEntry): string {
  return checkIn === undefined ? '' : (dayAmountOf(challenge, checkIn)?.label ?? '');
}

function notesOf(entry: CalendarEntry): string[] {
  const notes =
    entry.kind === 'timed'
      ? entry.attempts.map((attempt) => attempt.note)
      : [entry.checkIn?.note ?? ''];
  return notes.filter((note) => note !== '');
}

function statusLabel({ day }: CalendarEntry): string {
  switch (day.status) {
    case 'complete':
      return 'Done ✓';
    case 'under-target':
      return 'Not reached';
    case 'missed':
      return 'Missed';
    default:
      return 'Not yet';
  }
}
