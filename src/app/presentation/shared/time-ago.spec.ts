import { timeAgo } from './time-ago';

describe('timeAgo', () => {
  const now = new Date('2026-12-10T12:00:00.000Z');

  it.each([
    [null, 'Not yet'],
    ['2026-12-10T11:59:40.000Z', 'Just now'],
    ['2026-12-10T11:58:00.000Z', '2 min ago'],
    ['2026-12-10T09:00:00.000Z', '3 h ago'],
    ['2026-12-09T11:00:00.000Z', '1 day ago'],
    ['2026-12-05T12:00:00.000Z', '5 days ago'],
  ])('%s -> %s', (iso, expected) => {
    expect(timeAgo(iso, now)).toBe(expected);
  });
});
