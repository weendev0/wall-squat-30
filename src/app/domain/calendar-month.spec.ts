import { addMonths, blankDaysBefore, datesInMonth, monthOf } from './calendar-month';

describe('calendar month', () => {
  it('knows which month a date is in', () => {
    expect(monthOf('2026-12-18')).toBe('2026-12');
  });

  it('moves over the end of a year, both ways', () => {
    expect(addMonths('2026-12', 1)).toBe('2027-01');
    expect(addMonths('2027-01', -1)).toBe('2026-12');
  });

  it('lists every date of the month, also in a leap year', () => {
    const december = datesInMonth('2026-12');

    expect(december).toHaveLength(31);
    expect(december[0]).toBe('2026-12-01');
    expect(december[30]).toBe('2026-12-31');
    expect(datesInMonth('2027-02')).toHaveLength(28);
    expect(datesInMonth('2028-02')).toHaveLength(29);
  });

  it('BR-51: starts the week on Monday', () => {
    expect(blankDaysBefore('2027-02')).toBe(0); // 1 Feb 2027 is a Monday
    expect(blankDaysBefore('2026-12')).toBe(1); // a Tuesday
    expect(blankDaysBefore('2026-11')).toBe(6); // a Sunday
    expect(blankDaysBefore('2023-12')).toBe(4); // a Friday, before the known Monday
  });
});
