import { TestBed } from '@angular/core/testing';
import {
  AddCheckOffCategoryUseCase,
  AddTimedCategoryUseCase,
  StartChallengeUseCase,
  StartCheckOffChallengeUseCase,
} from '../../../application';
import { waterFields } from '../../../domain/testing/domain-builders';
import { openScreen, setUpApp } from '../../testing/screen-test-helpers';

/** BR-33 to BR-35: Settings > My categories, where your own categories are changed or deleted. */
describe('My categories screen', () => {
  let fakes: ReturnType<typeof setUpApp>;

  beforeEach(() => {
    fakes = setUpApp('2026-11-30');
  });

  async function addPlank(): Promise<void> {
    await TestBed.inject(AddTimedCategoryUseCase).execute({ name: 'Plank', tone: 'berry' });
  }

  it('is opened from Settings', async () => {
    const screen = await openScreen('/settings');

    await screen.click('My categories ›');

    expect(screen.currentUrl()).toBe('/settings/categories');
  });

  it('lists your timed and check-off categories with their colour and goal', async () => {
    await addPlank();
    await TestBed.inject(AddCheckOffCategoryUseCase).execute(waterFields());

    const screen = await openScreen('/settings/categories');

    const plank = screen.button('Plank Timed ›');
    expect(plank.classList).toContain('tone-berry');
    const water = screen.button('💧 Water Drinking 8 glasses a day ›');
    expect(water.classList).toContain('tone-sky');
    expect(screen.hasButton('Wall Squat Timed ›')).toBe(false);
  });

  it('says so when there are none yet', async () => {
    const screen = await openScreen('/settings/categories');

    expect(screen.text()).toContain('Timed None yet.');
    expect(screen.text()).toContain('Daily check-off None yet.');
  });

  it('BR-34: a new colour and name show on the running challenge on Today', async () => {
    await addPlank();
    await TestBed.inject(StartChallengeUseCase).execute(45, 'Plank');
    const screen = await openScreen('/settings/categories');

    await screen.click('Plank Timed · used by a challenge ›');
    await screen.type('Category name', 'Side plank');
    await screen.click('Latte');
    await screen.click('Save category');

    expect(fakes.categories.items[0]).toMatchObject({ name: 'Side plank', tone: 'latte' });
    expect(screen.hasButton('Side plank Timed · used by a challenge ›')).toBe(true);
    await screen.harness.navigateByUrl('/today');
    await screen.harness.fixture.whenStable();
    const card = screen.harness.routeNativeElement!.querySelector('[aria-label="Side plank"]');
    expect(card?.classList).toContain('tone-latte');
  });

  it('BR-34: edits the goal of a check-off category', async () => {
    await TestBed.inject(AddCheckOffCategoryUseCase).execute(waterFields());
    const screen = await openScreen('/settings/categories');

    await screen.click('💧 Water Drinking 8 glasses a day ›');
    await screen.click('Higher goal');
    await screen.click('Save category');

    expect(fakes.checkOffCategories.items[0].dailyGoal).toBe(9);
    expect(screen.hasButton('💧 Water Drinking 9 glasses a day ›')).toBe(true);
  });

  it('BR-35: deletes an unused category only after you confirm', async () => {
    await addPlank();
    const screen = await openScreen('/settings/categories');

    await screen.click('Plank Timed ›');
    await screen.click('Delete category');
    expect(screen.text()).toContain('Delete Plank? This cannot be undone.');
    await screen.click('Keep');
    expect(fakes.categories.items).toHaveLength(1);

    await screen.click('Delete category');
    await screen.click('Yes, delete');

    expect(fakes.categories.items).toEqual([]);
    expect(screen.text()).toContain('Timed None yet.');
  });

  it('BR-35: a category a challenge uses cannot be deleted', async () => {
    const water = await TestBed.inject(AddCheckOffCategoryUseCase).execute(waterFields());
    await TestBed.inject(StartCheckOffChallengeUseCase).execute({
      name: 'Water',
      customCategoryId: water.id,
    });
    const screen = await openScreen('/settings/categories');

    await screen.click('💧 Water Drinking 8 glasses a day · used by a challenge ›');

    expect(screen.hasButton('Delete category')).toBe(false);
    expect(screen.text()).toContain('A challenge uses this category');
  });

  it('adds a new timed category here too', async () => {
    const screen = await openScreen('/settings/categories');

    await screen.click('+ Add timed category');
    await screen.type('Category name', 'Lunge hold');
    await screen.click('Leaf');
    await screen.click('Add category');

    expect(fakes.categories.items).toEqual([
      { id: expect.any(String), name: 'Lunge hold', tone: 'leaf' },
    ]);
    expect(screen.hasButton('Lunge hold Timed ›')).toBe(true);
  });
});
