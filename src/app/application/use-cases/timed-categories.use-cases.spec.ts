import { DomainError } from '../../domain';
import { createTestApp } from '../testing/test-app';

describe('timed category use cases (BR-15, BR-33 to BR-35)', () => {
  const plank = { name: 'Plank', tone: 'berry' as const };

  it('offers Wall Squat in coral before anything is added', async () => {
    const app = createTestApp();
    expect(await app.getTimedCategories.execute()).toEqual([{ name: 'Wall Squat', tone: 'coral' }]);
  });

  it('saves a new category, trimmed, in its colour, and offers it next time', async () => {
    const app = createTestApp();

    expect(await app.addTimedCategory.execute({ name: '  Plank ', tone: 'berry' })).toBe('Plank');

    expect(await app.getTimedCategories.execute()).toEqual([
      { name: 'Wall Squat', tone: 'coral' },
      { name: 'Plank', tone: 'berry' },
    ]);
  });

  it('does not save the same name twice, and returns the existing spelling', async () => {
    const app = createTestApp();
    await app.addTimedCategory.execute(plank);

    expect(await app.addTimedCategory.execute({ name: 'plank', tone: 'sky' })).toBe('Plank');
    expect(await app.addTimedCategory.execute({ name: 'WALL SQUAT', tone: 'sky' })).toBe(
      'Wall Squat',
    );
    expect(app.categories.items).toHaveLength(1);
  });

  it('refuses an empty name', async () => {
    const app = createTestApp();
    await expect(app.addTimedCategory.execute({ name: '   ', tone: 'sky' })).rejects.toThrow(
      DomainError,
    );
  });

  it('BR-33: a timed challenge shows in the colour of its category', async () => {
    const app = createTestApp();
    await app.addTimedCategory.execute(plank);
    await app.startChallenge.execute(45, 'Plank');
    await app.startChallenge.execute(60, 'Wall Squat');

    const overviews = await app.getTimedOverviews.execute();

    const tones = overviews.map((overview) => [
      overview.challenge.name,
      overview.timedCategory?.tone ?? null,
    ]);
    expect(tones).toEqual([
      ['Plank', 'berry'],
      ['Wall Squat', null],
    ]);
  });

  it('BR-34: lists your own categories and which ones a challenge uses', async () => {
    const app = createTestApp();
    await app.addTimedCategory.execute(plank);
    await app.addTimedCategory.execute({ name: 'Lunge hold', tone: 'leaf' });
    await app.startChallenge.execute(45, 'Plank');

    const options = await app.getOwnTimedCategories.execute();

    expect(options.map(({ category, isInUse }) => [category.name, isInUse])).toEqual([
      ['Plank', true],
      ['Lunge hold', false],
    ]);
  });

  it('BR-34: a new colour and name also rename the challenges of the category', async () => {
    const app = createTestApp();
    await app.addTimedCategory.execute(plank);
    const challenge = await app.startChallenge.execute(45, 'Plank');
    const [{ id }] = app.categories.items;

    const edited = await app.editTimedCategory.execute(id, { name: 'Side plank', tone: 'latte' });

    expect(edited).toEqual({ id, name: 'Side plank', tone: 'latte' });
    expect((await app.challenges.findById(challenge.id))?.name).toBe('Side plank');
    const [overview] = await app.getTimedOverviews.execute();
    expect(overview.timedCategory?.tone).toBe('latte');
  });

  it('BR-34: refuses a name that Wall Squat or another category has', async () => {
    const app = createTestApp();
    await app.addTimedCategory.execute(plank);
    await app.addTimedCategory.execute({ name: 'Lunge hold', tone: 'leaf' });
    const [{ id }] = app.categories.items;

    await expect(
      app.editTimedCategory.execute(id, { name: 'wall squat', tone: 'berry' }),
    ).rejects.toThrow('There is already a category called Wall Squat.');
    await expect(
      app.editTimedCategory.execute(id, { name: 'Lunge Hold', tone: 'berry' }),
    ).rejects.toThrow(DomainError);
    await expect(app.editTimedCategory.execute('missing', plank)).rejects.toThrow(DomainError);
  });

  it('BR-35: deletes a category no challenge uses', async () => {
    const app = createTestApp();
    await app.addTimedCategory.execute(plank);
    const [{ id }] = app.categories.items;

    await app.deleteTimedCategory.execute(id);

    expect(app.categories.items).toEqual([]);
  });

  it('BR-35: keeps a category that a challenge uses, even a finished one', async () => {
    const app = createTestApp();
    await app.addTimedCategory.execute(plank);
    const challenge = await app.startChallenge.execute(45, 'Plank');
    await app.challenges.save({ ...challenge, status: 'completed', completedOn: '2026-12-15' });
    const [{ id }] = app.categories.items;

    await expect(app.deleteTimedCategory.execute(id)).rejects.toThrow(DomainError);
    expect(app.categories.items).toHaveLength(1);
  });
});
