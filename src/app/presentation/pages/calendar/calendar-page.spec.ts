import { TestBed } from '@angular/core/testing';
import {
  CheckInUseCase,
  GetCalendarUseCase,
  StartCheckOffChallengeUseCase,
} from '../../../application';
import { createChallengeHistory } from '../../testing/challenge-history';
import { openScreen, setUpApp } from '../../testing/screen-test-helpers';

/** createChallengeHistory starts Wall Squat on Mon 16 Nov 2026, so day 15 is Mon 30 Nov. */
describe('Calendar screen (BR-51)', () => {
  let fakes: ReturnType<typeof setUpApp>;

  beforeEach(() => {
    fakes = setUpApp();
  });

  /** Starts a Reading challenge on the clock's date and returns its id. */
  async function startReading(name = 'Atomic Habits'): Promise<string> {
    const challenge = await TestBed.inject(StartCheckOffChallengeUseCase).execute({
      name,
      category: 'reading',
    });
    return challenge.id;
  }

  it('opens on today from its own tab', async () => {
    await createChallengeHistory(fakes, [{ dayNumber: 1, durationSeconds: 65 }], 2);
    const screen = await openScreen('/today');

    await screen.click('Calendar');

    expect(screen.currentUrl()).toBe('/calendar');
    expect(screen.text()).toContain('November 2026 1 active day · 1 all done');
    expect(screen.text()).toContain('Tue 17 Nov 0 of 1 done');
    expect(screen.text()).toContain('Not yet');
  });

  it('lists what was done on the tapped day, done challenges first', async () => {
    await createChallengeHistory(fakes, [{ dayNumber: 2, durationSeconds: 41 }], 2);
    const readingId = await startReading();
    await TestBed.inject(CheckInUseCase).execute({ challengeId: readingId, note: 'Chapter 1' });
    fakes.clock.currentDate = '2026-11-18';
    const screen = await openScreen('/calendar');

    await screen.click('Tue 17 Nov, 1 of 2 done');

    expect(screen.text()).toContain('Tue 17 Nov 1 of 2 done');
    expect(screen.text()).toContain('Day 1 of 30 Atomic Habits Chapter 1 Done ✓');
    expect(screen.text()).toContain(
      'Day 2 of 30 Wall Squat Best 0:41 of 1:00 · 1 attempt Not reached',
    );
    expect(screen.text().indexOf('Atomic Habits')).toBeLessThan(
      screen.text().indexOf('Wall Squat'),
    );
  });

  it('shows a missed day and a made-up day', async () => {
    await createChallengeHistory(
      fakes,
      [{ dayNumber: 1, durationSeconds: 65, savedDaysLater: 2 }],
      3,
    );
    const screen = await openScreen('/calendar');

    await screen.click('Mon 16 Nov, 1 of 1 done');
    expect(screen.text()).toContain('Best 1:05 · 1 attempt ↺ Made up on Wed 18 Nov Done ✓');

    await screen.click('Tue 17 Nov, 0 of 1 done');
    expect(screen.text()).toContain('Missed');
  });

  it('goes back only to the month of the first challenge, and never past this month', async () => {
    await createChallengeHistory(fakes, [{ dayNumber: 1, durationSeconds: 65 }], 17); // 2 Dec
    const screen = await openScreen('/calendar');
    expect(screen.text()).toContain('December 2026');
    expect(screen.button('Next month').hasAttribute('disabled')).toBe(true);
    expect(screen.button('Thu 3 Dec').hasAttribute('disabled')).toBe(true);

    await screen.click('Previous month');
    expect(screen.text()).toContain('November 2026');
    expect(screen.text()).toContain('Tap a day to see what you did.');
    expect(screen.button('Previous month').hasAttribute('disabled')).toBe(true);

    await screen.click('Next month');
    expect(screen.text()).toContain('Wed 2 Dec 0 of 1 done');
  });

  it('shows four dots and a count when more than five challenges run', async () => {
    for (let number = 1; number <= 6; number++) {
      await startReading(`Book ${number}`);
    }
    const screen = await openScreen('/calendar');
    const today = screen.button('Mon 16 Nov, 0 of 6 done');

    expect(today.querySelectorAll('.dot')).toHaveLength(4);
    expect(today.textContent).toContain('+2');
  });

  it('works before the first challenge', async () => {
    const screen = await openScreen('/calendar');

    expect(screen.text()).toContain('0 active days · 0 all done');
    expect(screen.text()).toContain('No challenge was running on this day.');
    expect(screen.button('Previous month').hasAttribute('disabled')).toBe(true);
  });

  it('says so when the calendar cannot be loaded', async () => {
    vi.spyOn(TestBed.inject(GetCalendarUseCase), 'execute').mockRejectedValue(new Error('broken'));

    const screen = await openScreen('/calendar');

    expect(screen.text()).toContain('Could not load the calendar. Please try again.');
  });
});
