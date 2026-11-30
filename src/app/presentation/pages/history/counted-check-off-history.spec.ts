import { TestBed } from '@angular/core/testing';
import {
  AddCheckOffCategoryUseCase,
  CheckInUseCase,
  StartCheckOffChallengeUseCase,
} from '../../../application';
import { CheckOffChallenge } from '../../../domain';
import { waterFields } from '../../../domain/testing/domain-builders';
import { openScreen, setUpApp } from '../../testing/screen-test-helpers';

/**
 * BR-27: a counted challenge (8 glasses of water a day) shows each day's amount against
 * its goal on Progress and History, and a day short of its goal is never called Done.
 */
describe('Progress and History of a counted check-off challenge', () => {
  let water: CheckOffChallenge;

  beforeEach(async () => {
    const fakes = setUpApp('2026-11-28');
    const category = await TestBed.inject(AddCheckOffCategoryUseCase).execute(waterFields());
    water = await TestBed.inject(StartCheckOffChallengeUseCase).execute({
      name: 'Water Drinking',
      customCategoryId: category.id,
    });
    const checkIn = TestBed.inject(CheckInUseCase);
    for (const [date, count, note] of [
      ['2026-11-28', 8, 'Easy'],
      ['2026-11-29', 3, ''],
    ] as const) {
      fakes.clock.currentDate = date;
      await checkIn.execute({ challengeId: water.id, count, note });
    }
    fakes.clock.currentDate = '2026-11-30'; // Day 3, nothing counted yet
  });

  it('History lists every day with its amount on the scale, newest first', async () => {
    const screen = await openScreen(`/history?challenge=${water.id}`);

    expect(screen.text()).toContain('Days done 1/30 Longest streak 1 Total glasses 11');
    expect(screen.text()).toContain(
      'Your days Day 2 · Sun 29 Nov 3 of 8 glasses Day 1 · Sat 28 Nov 8 of 8 glasses ✓ Easy',
    );
    expect(screen.text()).not.toContain('Done, no note');
    const scales = screen.harness.routeNativeElement!.querySelectorAll('[role="progressbar"]');
    expect([...scales].map((scale) => scale.getAttribute('aria-valuenow'))).toEqual([
      '37.5',
      '100',
    ]);
  });

  it('Progress shows the amount in each counted day square', async () => {
    const screen = await openScreen(`/progress?challenge=${water.id}`);

    expect(screen.text()).toContain('1 of 30 days 29 to go');
    expect(screen.text()).toContain('Done Goal not reached Missed');
    const label = (day: number) =>
      screen.harness
        .routeNativeElement!.querySelector(`[aria-label^="Day ${day},"]`)
        ?.getAttribute('aria-label');
    expect(label(1)).toBe('Day 1, done, 8 of 8 glasses, has a note');
    expect(label(2)).toBe('Day 2, goal not reached, 3 of 8 glasses');
    expect(label(3)).toBe('Day 3, pending');
    expect(screen.text()).toContain('1 8/8 ✎ 2 3/8 3');
  });
});
