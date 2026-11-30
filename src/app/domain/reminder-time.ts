import { DomainError } from './domain-error';

/**
 * The time of day of the daily calendar reminder (BR-25), written as 'HH:MM' on a
 * 24-hour clock, for example '20:00'. Like LocalDate it is a plain string, because it
 * means "this time on the phone's own clock", whatever the time zone.
 */
export type ReminderTime = string;

/** BR-25: the time shown when the user has not picked another one (8:00 PM). */
export const DEFAULT_REMINDER_TIME: ReminderTime = '20:00';

/** BR-25: the picker offers a time every this many minutes. */
export const REMINDER_TIME_STEP_MINUTES = 15;

const MINUTES_PER_HOUR = 60;
const MINUTES_PER_DAY = 24 * MINUTES_PER_HOUR;
const REMINDER_TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

/** Every time the picker offers, from '00:00' to '23:45'. */
export function reminderTimeOptions(): ReminderTime[] {
  const options: ReminderTime[] = [];
  for (let minutes = 0; minutes < MINUTES_PER_DAY; minutes += REMINDER_TIME_STEP_MINUTES) {
    options.push(toReminderTime(minutes));
  }
  return options;
}

/** Throws a DomainError when `value` is not a picker time such as '20:00' or '07:15'. */
export function assertReminderTime(value: string): void {
  const match = REMINDER_TIME_PATTERN.exec(value);
  const isOnStep = match !== null && Number(match[2]) % REMINDER_TIME_STEP_MINUTES === 0;
  if (!isOnStep) {
    throw new DomainError(`"${value}" is not a reminder time (expected HH:MM in 15 minute steps).`);
  }
}

/** The time as the iPhone shows it: '20:00' becomes '8:00 PM', '00:15' becomes '12:15 AM'. */
export function formatReminderTime(time: ReminderTime): string {
  const [hours, minutes] = time.split(':').map(Number);
  const period = hours < 12 ? 'AM' : 'PM';
  const hourOnDial = hours % 12 === 0 ? 12 : hours % 12;
  return `${hourOnDial}:${String(minutes).padStart(2, '0')} ${period}`;
}

function toReminderTime(minutesAfterMidnight: number): ReminderTime {
  const hours = Math.floor(minutesAfterMidnight / MINUTES_PER_HOUR);
  const minutes = minutesAfterMidnight % MINUTES_PER_HOUR;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}
