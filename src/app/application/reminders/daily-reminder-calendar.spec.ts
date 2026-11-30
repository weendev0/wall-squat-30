import { DomainError } from '../../domain';
import {
  APP_URL,
  buildDailyReminderCalendar,
  reminderFileName,
  reminderFilePath,
} from './daily-reminder-calendar';

describe('daily reminder calendar file (BR-25, BR-26)', () => {
  const calendar = buildDailyReminderCalendar('20:00', '2026-11-29');
  // Calendar apps join a folded line back together by removing CRLF plus a space.
  const lines = calendar.replaceAll('\r\n ', '').split('\r\n');

  it('names the file after the time', () => {
    expect(reminderFileName('20:00')).toBe('daily-reminder-2000.ics');
    expect(reminderFileName('07:15')).toBe('daily-reminder-0715.ics');
    expect(reminderFilePath('20:00')).toBe('reminders/daily-reminder-2000.ics');
  });

  it('is one calendar with one event', () => {
    expect(lines[0]).toBe('BEGIN:VCALENDAR');
    expect(lines).toContain('VERSION:2.0');
    expect(lines.filter((line) => line === 'BEGIN:VEVENT')).toHaveLength(1);
    expect(lines.at(-2)).toBe('END:VCALENDAR');
  });

  it('ends every line with CRLF', () => {
    expect(calendar.endsWith('\r\n')).toBe(true);
    expect(calendar.replaceAll('\r\n', '')).not.toContain('\n');
  });

  it('starts on the first day at the chosen time, on the phone clock, for five minutes', () => {
    expect(lines).toContain('DTSTART:20261129T200000'); // no Z: the phone's own time zone
    expect(lines).toContain('DURATION:PT5M');
  });

  it('repeats every day with no end date', () => {
    expect(lines).toContain('RRULE:FREQ=DAILY');
  });

  it('alerts when the event starts', () => {
    const alarm = lines.slice(lines.indexOf('BEGIN:VALARM'), lines.indexOf('END:VALARM') + 1);

    expect(alarm).toContain('ACTION:DISPLAY');
    expect(alarm).toContain('TRIGGER:PT0M');
  });

  it('is called 30 Days Challenges and links back to the app', () => {
    expect(lines).toContain('SUMMARY:30 Days Challenges');
    expect(lines).toContain(`URL:${APP_URL}`);
    expect(lines).toContain(
      `DESCRIPTION:Time for today's challenges. Open the app and tick them off.\\n${APP_URL}`,
    );
  });

  it('gives the same time the same id, so adding it again updates the event', () => {
    const later = buildDailyReminderCalendar('20:00', '2026-12-05');
    const uid = (text: string) => text.split('\r\n').find((line) => line.startsWith('UID:'));

    expect(uid(later)).toBe(uid(calendar));
    expect(uid(buildDailyReminderCalendar('07:00', '2026-11-29'))).not.toBe(uid(calendar));
  });

  it('folds long lines so none is longer than 75 characters', () => {
    expect(calendar).toContain('\r\n '); // the notes line is long enough to fold
    for (const line of calendar.split('\r\n')) {
      expect(line.length).toBeLessThanOrEqual(75);
    }
  });

  it('refuses a time or day that is not valid', () => {
    expect(() => buildDailyReminderCalendar('20:10', '2026-11-29')).toThrow(DomainError);
    expect(() => buildDailyReminderCalendar('20:00', '29/11/2026')).toThrow(DomainError);
  });
});
