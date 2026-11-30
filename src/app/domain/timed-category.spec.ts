import { CategoryTone } from './category-tone';
import { DomainError } from './domain-error';
import {
  assertTimedCategoryNameIsFree,
  createTimedCategory,
  editTimedCategory,
  findTimedCategoryByName,
  isSameCategoryName,
  timedCategoryChoices,
  timedCategoryNames,
} from './timed-category';

describe('timed categories (BR-15, BR-33, BR-34)', () => {
  const saved = [
    { id: 'c-1', name: 'Plank', tone: 'berry' as const },
    { id: 'c-2', name: 'wall squat', tone: 'sky' as const },
    { id: 'c-3', name: 'Lunge hold', tone: 'coral' as const },
  ];

  it('trims the name and refuses an empty or too long one', () => {
    expect(createTimedCategory('c-1', { name: '  Plank ', tone: 'leaf' })).toEqual({
      id: 'c-1',
      name: 'Plank',
      tone: 'leaf',
    });
    expect(() => createTimedCategory('c-1', { name: '   ', tone: 'leaf' })).toThrow(DomainError);
    expect(() => createTimedCategory('c-1', { name: 'x'.repeat(41), tone: 'leaf' })).toThrow(
      DomainError,
    );
  });

  it('refuses a colour that is not on the list', () => {
    const fields = { name: 'Plank', tone: 'black' as CategoryTone };

    expect(() => createTimedCategory('c-1', fields)).toThrow('Pick one of the colours.');
  });

  it('keeps the id when a category is edited', () => {
    const edited = editTimedCategory(saved[0], { name: 'Side plank', tone: 'latte' });

    expect(edited).toEqual({ id: 'c-1', name: 'Side plank', tone: 'latte' });
  });

  it('compares names ignoring case and spaces around them', () => {
    expect(isSameCategoryName('Wall Squat', 'Wall Squat')).toBe(true);
    expect(isSameCategoryName(' plank', 'Plank ')).toBe(true);
    expect(isSameCategoryName('Plank', 'Side plank')).toBe(false);
  });

  it('offers Wall Squat in coral first, then the saved categories once each', () => {
    expect(timedCategoryChoices(saved)).toEqual([
      { name: 'Wall Squat', tone: 'coral' },
      { name: 'Plank', tone: 'berry' },
      { name: 'Lunge hold', tone: 'coral' },
    ]);
    expect(timedCategoryNames(saved)).toEqual(['Wall Squat', 'Plank', 'Lunge hold']);
  });

  it('finds the category of a challenge by its name', () => {
    expect(findTimedCategoryByName(saved, 'plank')?.id).toBe('c-1');
    expect(findTimedCategoryByName(saved, 'Side plank')).toBeNull();
  });

  it('refuses a new name already taken by Wall Squat or another category', () => {
    expect(() => assertTimedCategoryNameIsFree('WALL SQUAT', saved, 'c-1')).toThrow(
      'There is already a category called Wall Squat.',
    );
    expect(() => assertTimedCategoryNameIsFree('lunge hold', saved, 'c-1')).toThrow(DomainError);
    expect(() => assertTimedCategoryNameIsFree('plank', saved, 'c-1')).not.toThrow();
  });
});
