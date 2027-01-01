/**
 * The email that keys a person's records in the Google Sheet (BR-37).
 * The Apps Script applies the same two rules, so the phone and the sheet always agree.
 */

/** Trims and lower-cases, so " Ween@Gmail.com" and "ween@gmail.com" are the same person. */
export function normaliseEmail(value: string): string {
  return value.trim().toLowerCase();
}

/** True when the text looks like name@domain.tld. It does not prove the address exists. */
export function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normaliseEmail(value));
}
