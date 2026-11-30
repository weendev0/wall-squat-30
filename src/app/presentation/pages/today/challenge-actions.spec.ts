import { TestBed } from '@angular/core/testing';
import { CheckInUseCase, StartCheckOffChallengeUseCase } from '../../../application';
import { CheckOffChallenge } from '../../../domain';
import { LONG_PRESS_MS } from '../../shared/long-press';
import { createChallengeHistory } from '../../testing/challenge-history';
import { openScreen, setUpApp } from '../../testing/screen-test-helpers';

type Screen = Awaited<ReturnType<typeof openScreen>>;

/** BR-32: press and hold a Today card to restart or delete its challenge, asked first. */
describe('Restart and Delete on Today', () => {
  let fakes: ReturnType<typeof setUpApp>;
  let reading: CheckOffChallenge;

  beforeEach(async () => {
    fakes = setUpApp('2026-11-23');
    reading = await TestBed.inject(StartCheckOffChallengeUseCase).execute({
      name: 'Atomic Habits',
      category: 'reading',
    });
  });

  /** Holds a finger on the card for the long-press time, then lifts it. */
  async function pressAndHold(screen: Screen, name: string, holdMs = LONG_PRESS_MS) {
    const card = screen.harness.routeNativeElement!.querySelector(`[aria-label="${name}"]`)!;
    const at = (type: string) =>
      card.dispatchEvent(new PointerEvent(type, { clientX: 100, clientY: 100, bubbles: true }));
    vi.useFakeTimers();
    try {
      at('pointerdown');
      vi.advanceTimersByTime(holdMs);
      at('pointerup');
      vi.advanceTimersByTime(50); // lets the screen update while the clock is faked
    } finally {
      vi.useRealTimers();
    }
    await screen.harness.fixture.whenStable();
  }

  it('opens the menu after holding a card for a second', async () => {
    const screen = await openScreen('/today');

    await pressAndHold(screen, 'Atomic Habits');

    expect(screen.hasButton('Restart challenge')).toBe(true);
    expect(screen.hasButton('Delete challenge')).toBe(true);
  });

  it('does not open the menu on a shorter press', async () => {
    const screen = await openScreen('/today');

    await pressAndHold(screen, 'Atomic Habits', LONG_PRESS_MS - 200);

    expect(screen.hasButton('Delete challenge')).toBe(false);
  });

  it('closes the menu on Cancel without changing anything', async () => {
    const screen = await openScreen('/today');
    await pressAndHold(screen, 'Atomic Habits');

    await screen.click('Cancel');

    expect(screen.hasButton('Delete challenge')).toBe(false);
    expect(await fakes.challenges.findAll()).toHaveLength(1);
  });

  describe('Restart challenge', () => {
    it('asks first, saying what happens', async () => {
      await createChallengeHistory(fakes, [{ dayNumber: 1, durationSeconds: 61 }], 6);
      const screen = await openScreen('/today');
      await pressAndHold(screen, 'Wall Squat');

      await screen.click('Restart challenge');

      expect(screen.text()).toContain('Restart Wall Squat?');
      expect(screen.text()).toContain('Day 6 of 30 ends now, a new Day 1 starts today.');
      expect(fakes.challenges.items.size).toBe(2); // nothing happened yet
    });

    it('starts Day 1 today once confirmed, keeping the old run in History', async () => {
      const old = await createChallengeHistory(fakes, [{ dayNumber: 1, durationSeconds: 61 }], 6);
      const screen = await openScreen('/today');
      await pressAndHold(screen, 'Wall Squat');

      await screen.click('Restart challenge');
      await screen.click('Restart');

      expect(fakes.challenges.items.get(old.id)?.status).toBe('restarted');
      expect(screen.text()).toContain('Day 1 of 30');
      expect(screen.hasButton('Restart challenge')).toBe(false); // the menu closed
    });

    it('goes back to the menu on Cancel', async () => {
      const screen = await openScreen('/today');
      await pressAndHold(screen, 'Atomic Habits');

      await screen.click('Restart challenge');
      await screen.click('Cancel');

      expect(screen.text()).not.toContain('Restart Atomic Habits?');
      expect(screen.hasButton('Restart challenge')).toBe(true);
      expect(fakes.challenges.items.get(reading.id)?.status).toBe('active');
    });
  });

  describe('Delete challenge', () => {
    it("asks first, saying all its history goes and it can't be undone", async () => {
      const screen = await openScreen('/today');
      await pressAndHold(screen, 'Atomic Habits');

      await screen.click('Delete challenge');

      expect(screen.text()).toContain('Delete Atomic Habits?');
      expect(screen.text()).toContain('This removes Atomic Habits and all its history');
      expect(screen.text()).toContain("This can't be undone.");
      expect(await fakes.challenges.findAll()).toHaveLength(1);
    });

    it('removes the challenge and its check-ins once confirmed', async () => {
      await TestBed.inject(CheckInUseCase).execute({ challengeId: reading.id, note: 'Ch. 1' });
      const screen = await openScreen('/today');
      await pressAndHold(screen, 'Atomic Habits');

      await screen.click('Delete challenge');
      await screen.click('Delete');

      expect(await fakes.challenges.findAll()).toEqual([]);
      expect(await fakes.checkIns.findAll()).toEqual([]);
      expect(screen.text()).not.toContain('Atomic Habits');
      expect(screen.text()).toContain('No challenge is running yet.');
    });

    it('removes a timed challenge and its attempts, leaving the other challenges', async () => {
      await createChallengeHistory(fakes, [{ dayNumber: 1, durationSeconds: 61 }], 3);
      const screen = await openScreen('/today');
      await pressAndHold(screen, 'Wall Squat');

      await screen.click('Delete challenge');
      await screen.click('Delete');

      expect(await fakes.attempts.findAll()).toEqual([]);
      expect(screen.text()).not.toContain('Wall Squat');
      expect(await fakes.challenges.findById(reading.id)).not.toBeNull(); // the other one stays
    });

    it('keeps everything on Cancel', async () => {
      const screen = await openScreen('/today');
      await pressAndHold(screen, 'Atomic Habits');

      await screen.click('Delete challenge');
      await screen.click('Cancel');

      expect(await fakes.challenges.findAll()).toHaveLength(1);
      expect(screen.text()).not.toContain('Delete Atomic Habits?');
    });
  });
});
