import {
  BUILT_IN_CHECK_OFF_CATEGORIES,
  BUILT_IN_CHECK_OFF_NAMES,
  BuiltInCheckOffCategory,
  CategoryTone,
  Challenge,
  CustomCheckOffCategory,
  TimedCategory,
} from '../../domain';

/** How a category looks on screen: its word, its colour and an optional icon. */
export interface CategoryLook {
  /** For example "Reading" or "Water Drinking", shown on the coloured pill. */
  readonly label: string;
  /** The CSS class that gives an element the category's colours (see styles.scss). */
  readonly toneClass: string;
  /** BR-21: an emoji for the user's own categories. Empty for built-in ones. */
  readonly icon: string;
}

/** The categories that come with the app: timed exercise, and Reading, Course and Study. */
export type BuiltInCategory = 'exercise' | BuiltInCheckOffCategory;

/** The built-in check-off categories offered on New challenge, in this order. */
export const CHECK_OFF_CATEGORIES = BUILT_IN_CHECK_OFF_CATEGORIES;

/** BR-33: the name of each colour, read out by screen readers on the swatches. */
export const TONE_NAMES: Record<CategoryTone, string> = {
  coral: 'Coral',
  peach: 'Peach',
  sun: 'Sun',
  leaf: 'Leaf',
  mint: 'Mint',
  sky: 'Sky',
  lilac: 'Lilac',
  berry: 'Berry',
  rose: 'Rose',
  latte: 'Latte',
};

/** The CSS class of a colour, for example "tone-berry" (see styles.scss). */
export function toneClassOf(tone: CategoryTone): string {
  return `tone-${tone}`;
}

/** Course and Study share the mint colour; every other category has its own. */
export function builtInLook(category: BuiltInCategory): CategoryLook {
  const label = category === 'exercise' ? 'Exercise' : BUILT_IN_CHECK_OFF_NAMES[category];
  return { label, toneClass: `tone-${category}`, icon: '' };
}

/** BR-21: a category of the user's own, in the colour and icon they picked. */
export function customLook(category: CustomCheckOffCategory): CategoryLook {
  return { label: category.name, toneClass: toneClassOf(category.tone), icon: category.icon };
}

/** BR-33: a timed challenge stays "Exercise", in the colour of its category. */
export function timedLook(category: TimedCategory | null): CategoryLook {
  const exercise = builtInLook('exercise');
  return category ? { ...exercise, toneClass: toneClassOf(category.tone) } : exercise;
}

/** Used if a challenge's own category cannot be found; deleting a used one is refused (BR-24). */
const UNKNOWN_CUSTOM_LOOK: CategoryLook = { label: 'Daily', toneClass: 'tone-study', icon: '' };

/**
 * The look of any challenge. Pass the category it belongs to, when it has one of the user's own:
 * a timed category (BR-33) or a check-off category (BR-21).
 */
export function challengeLook(
  challenge: Challenge,
  category: TimedCategory | CustomCheckOffCategory | null = null,
): CategoryLook {
  if (challenge.kind === 'timed') {
    return timedLook(category);
  }
  if (challenge.category !== 'custom') {
    return builtInLook(challenge.category);
  }
  // Only a check-off category has an icon, so this also tells the two kinds apart.
  return category && 'icon' in category ? customLook(category) : UNKNOWN_CUSTOM_LOOK;
}
