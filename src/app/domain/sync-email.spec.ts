import { isValidEmail, normaliseEmail } from './sync-email';

describe('sync email (BR-37)', () => {
  it('trims and lower-cases', () => {
    expect(normaliseEmail('  Ween@Example.COM ')).toBe('ween@example.com');
  });

  it.each(['ween@example.com', ' Sister@Mail.co.uk '])('accepts %s', (email) => {
    expect(isValidEmail(email)).toBe(true);
  });

  it.each(['', 'ween', 'ween@', 'ween@example', 'we en@example.com', '@example.com'])(
    'refuses "%s"',
    (email) => {
      expect(isValidEmail(email)).toBe(false);
    },
  );
});
