import { assertLocalDate, assertReminderTime, LocalDate, ReminderTime } from '../../domain';

/**
 * The daily reminder as a calendar file (.ics), BR-25 and BR-26.
 *
 * Why a calendar file? A Home Screen web app on iPhone cannot schedule its own
 * notifications without a server. The iPhone Calendar can: the user adds this
 * repeating event once and Calendar alerts them every day at the chosen time.
 *
 * The same text is published on the website (see tools/make-reminder-files.mjs)
 * and shared from Settings, so both ways give exactly the same event.
 */

/** Where the reminder sends the user back to. */
export const APP_URL = 'https://weendev0.github.io/wall-squat-30/';

/** The folder on the website that holds one reminder file per picker time. */
export const REMINDER_FOLDER = 'reminders';

export const CALENDAR_MIME_TYPE = 'text/calendar';

const EVENT_TITLE = '30 Days Challenges';
const EVENT_NOTES = "Time for today's challenges. Open the app and tick them off.";
const EVENT_LENGTH = 'PT5M'; // five minutes, in the calendar's duration format
const MAX_LINE_LENGTH = 75;

/** The file name for a time, for example 'daily-reminder-2000.ics' for 8:00 PM. */
export function reminderFileName(time: ReminderTime): string {
  assertReminderTime(time);
  return `daily-reminder-${time.replace(':', '')}.ics`;
}

/** Where the published reminder for `time` lives, relative to the app's address. */
export function reminderFilePath(time: ReminderTime): string {
  return `${REMINDER_FOLDER}/${reminderFileName(time)}`;
}

/**
 * Builds the calendar file: one event at `time` that repeats every day from `firstDay`,
 * with no end date, and alerts when it starts.
 *
 * The time has no time zone on purpose (a "floating" time in calendar terms):
 * 8:00 PM stays 8:00 PM on the phone's clock, wherever the phone is.
 */
export function buildDailyReminderCalendar(time: ReminderTime, firstDay: LocalDate): string {
  assertReminderTime(time);
  assertLocalDate(firstDay);
  const day = firstDay.replaceAll('-', '');
  const clockTime = `${time.replace(':', '')}00`;

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//30 Days Challenges//Daily reminder//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    // The same time always gets the same id, so adding it twice updates one event.
    `UID:daily-reminder-${time.replace(':', '')}@30-days-challenges`,
    `DTSTAMP:${day}T000000Z`,
    `DTSTART:${day}T${clockTime}`,
    `DURATION:${EVENT_LENGTH}`,
    'RRULE:FREQ=DAILY',
    `SUMMARY:${escapeText(EVENT_TITLE)}`,
    `DESCRIPTION:${escapeText(`${EVENT_NOTES}\n${APP_URL}`)}`,
    `URL:${APP_URL}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeText(EVENT_TITLE)}`,
    'TRIGGER:PT0M', // alert right when the event starts
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  // Calendar files end every line with CRLF (RFC 5545).
  return lines.map(foldLine).join('\r\n') + '\r\n';
}

/**
 * RFC 5545 asks for lines of at most 75 characters. A longer line is split, and each
 * following piece starts with a space, which calendar apps remove when reading.
 * (Our text is plain English, so one character is one byte.)
 */
function foldLine(line: string): string {
  const pieces = [line.slice(0, MAX_LINE_LENGTH)];
  for (let start = MAX_LINE_LENGTH; start < line.length; start += MAX_LINE_LENGTH - 1) {
    pieces.push(' ' + line.slice(start, start + MAX_LINE_LENGTH - 1));
  }
  return pieces.join('\r\n');
}

/** Escapes the characters that have a meaning in calendar text (RFC 5545, section 3.3.11). */
function escapeText(text: string): string {
  return text
    .replaceAll('\\', '\\\\')
    .replaceAll(';', '\\;')
    .replaceAll(',', '\\,')
    .replaceAll('\n', '\\n');
}
