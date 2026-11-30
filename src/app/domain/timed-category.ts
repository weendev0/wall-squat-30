import { assertCategoryTone, CategoryTone, DEFAULT_TIMED_TONE } from './category-tone';
import { MAX_CHALLENGE_NAME_LENGTH, WALL_SQUAT_NAME } from './challenge-rules.constants';
import { DomainError } from './domain-error';

/**
 * BR-15, BR-33: a category the user added for timed challenges, for example "Plank",
 * with the colour its challenges show in. Wall Squat is built in and never stored.
 */
export interface TimedCategory {
  readonly id: string;
  readonly name: string;
  readonly tone: CategoryTone;
}

/** What the user fills in on the timed category sheet. */
export type TimedCategoryFields = Omit<TimedCategory, 'id'>;

/** A category New challenge offers: Wall Squat or one of the user's own. */
export interface TimedCategoryChoice {
  readonly name: string;
  readonly tone: CategoryTone;
}

/** BR-15, BR-33: creates a category after checking its name and colour. */
export function createTimedCategory(id: string, fields: TimedCategoryFields): TimedCategory {
  assertCategoryTone(fields.tone);
  return { id, name: validCategoryName(fields.name), tone: fields.tone };
}

/** BR-34: the same checks apply when a category is edited; the id never changes. */
export function editTimedCategory(
  category: TimedCategory,
  fields: TimedCategoryFields,
): TimedCategory {
  return createTimedCategory(category.id, fields);
}

/** BR-15: a name is trimmed, required and short enough to fit on a Today card. */
export function validCategoryName(name: string): string {
  const trimmed = name.trim();
  if (trimmed.length === 0 || trimmed.length > MAX_CHALLENGE_NAME_LENGTH) {
    throw new DomainError(
      `A category needs a name of 1 to ${MAX_CHALLENGE_NAME_LENGTH} characters.`,
    );
  }
  return trimmed;
}

/** BR-15: "plank" and "Plank" are the same category. */
export function isSameCategoryName(a: string, b: string): boolean {
  return a.trim().toLocaleLowerCase() === b.trim().toLocaleLowerCase();
}

/**
 * BR-15, BR-33: the categories to offer on New challenge: Wall Squat (coral) first, then the
 * saved categories in the order they were added, without duplicate names.
 */
export function timedCategoryChoices(saved: readonly TimedCategory[]): TimedCategoryChoice[] {
  const choices: TimedCategoryChoice[] = [{ name: WALL_SQUAT_NAME, tone: DEFAULT_TIMED_TONE }];
  for (const { name, tone } of saved) {
    if (!choices.some((existing) => isSameCategoryName(existing.name, name))) {
      choices.push({ name, tone });
    }
  }
  return choices;
}

/** BR-15: just the names of `timedCategoryChoices`, Wall Squat first. */
export function timedCategoryNames(saved: readonly TimedCategory[]): string[] {
  return timedCategoryChoices(saved).map(({ name }) => name);
}

/**
 * The saved category a timed challenge belongs to, found by its name (a timed challenge is
 * named after its category). Null for Wall Squat and for a category that was deleted.
 */
export function findTimedCategoryByName(
  saved: readonly TimedCategory[],
  name: string,
): TimedCategory | null {
  return saved.find((category) => isSameCategoryName(category.name, name)) ?? null;
}

/**
 * BR-34: a renamed category must not take the name of Wall Squat or another category,
 * ignoring case. `exceptId` is the category being edited, so it does not clash with itself.
 */
export function assertTimedCategoryNameIsFree(
  name: string,
  saved: readonly TimedCategory[],
  exceptId: string,
): void {
  const otherNames = saved.filter(({ id }) => id !== exceptId).map((other) => other.name);
  const clash = [WALL_SQUAT_NAME, ...otherNames].find((known) => isSameCategoryName(known, name));
  if (clash !== undefined) {
    throw new DomainError(`There is already a category called ${clash}.`);
  }
}
