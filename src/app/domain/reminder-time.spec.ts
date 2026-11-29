import { DomainError } from './domain-error';
import {
  assertReminderTime,
  DEFAULT_REMINDER_TIME,
  formatReminderTime,
  reminderTimeOptions,
} from './reminder-time';

describe('reminder time (BR-25)', () => {
  it('defaults to 8:00 PM', () => {
    expect(formatReminderTime(DEFAULT_REMINDER_TIME)).toBe('8:00 PM');
  });

  it('offers every quarter of an hour of the day', () => {
    const options = reminderTimeOptions();

    expect(options).toHaveLength(96);
    expect(options[0]).toBe('00:00');
    expect(options[1]).toBe('00:15');
    expect(options.at(-1)).toBe('23:45');
    expect(options).toContain(DEFAULT_REMINDER_TIME);
  });

  it.each([
    ['00:00', '12:00 AM'],
    ['00:15', '12:15 AM'],
    ['07:30', '7:30 AM'],
    ['12:00', '12:00 PM'],
    ['13:45', '1:45 PM'],
    ['23:45', '11:45 PM'],
  ])('shows %s as %s', (time, shown) => {
    expect(formatReminderTime(time)).toBe(shown);
  });

  it('accepts every picker time', () => {
    for (const time of reminderTimeOptions()) {
      expect(() => assertReminderTime(time)).not.toThrow();
    }
  });

  it.each(['24:00', '8:00', '20:10', '20:60', 'soon', ''])('rejects "%s"', (value) => {
    expect(() => assertReminderTime(value)).toThrow(DomainError);
  });
});
