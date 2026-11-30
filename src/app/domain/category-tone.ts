import { DomainError } from './domain-error';

/**
 * BR-21, BR-33: the colours a category of your own can take, in rainbow order.
 * Each one is a set of CSS variables in styles.scss (tone, soft background and text),
 * checked for readable contrast in both the Cute and the Dark look.
 */
export const CATEGORY_TONES = [
  'coral',
  'peach',
  'sun',
  'leaf',
  'mint',
  'sky',
  'lilac',
  'berry',
  'rose',
  'latte',
] as const;
export type CategoryTone = (typeof CATEGORY_TONES)[number];

/** BR-33: Wall Squat, and every timed category saved before colours existed, is coral. */
export const DEFAULT_TIMED_TONE: CategoryTone = 'coral';

/** Refuses a colour that is not on the list, for example from an old or broken save. */
export function assertCategoryTone(tone: string): asserts tone is CategoryTone {
  if (!(CATEGORY_TONES as readonly string[]).includes(tone)) {
    throw new DomainError('Pick one of the colours.');
  }
}
