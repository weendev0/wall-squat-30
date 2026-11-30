import { createChallengeHistory } from '../../testing/challenge-history';
import { openScreen, setUpApp } from '../../testing/screen-test-helpers';

describe('Progress screen', () => {
  let fakes: ReturnType<typeof setUpApp>;

  beforeEach(() => {
    fakes = setUpApp();
  });

  function cell(screen: Awaited<ReturnType<typeof openScreen>>, dayNumber: number): HTMLElement {
    const cells = screen.harness.routeNativeElement!.querySelectorAll<HTMLElement>('.grid li');
    return cells[dayNumber - 1];
  }

  it("shows today's result when the target was hit", async () => {
    await createChallengeHistory(fakes, [{ dayNumber: 3, durationSeconds: 74 }], 3);

    const screen = await openScreen('/progress');

    expect(screen.text()).toContain('Wall Squat · started Mon 16 Nov');
    expect(screen.text()).toContain('Target hit. Day 3 done. 1:14 +14s over target');
  });

  it('counts complete, short and missed days', async () => {
    await createChallengeHistory(
      fakes,
      [
        { dayNumber: 1, durationSeconds: 61 },
        { dayNumber: 2, durationSeconds: 45 },
        { dayNumber: 4, durationSeconds: 60 },
      ],
      5,
    );

    const screen = await openScreen('/progress');

    expect(screen.text()).toContain('2 of 30 days 28 to go');
    expect(screen.text()).toContain('Current streak 1 day · 1 short day · 1 missed');
  });

  it('colours each day and marks made-up and hand-added days', async () => {
    await createChallengeHistory(
      fakes,
      [
        { dayNumber: 1, durationSeconds: 65 },
        { dayNumber: 2, durationSeconds: 70, source: 'manual', savedDaysLater: 2 },
      ],
      4,
    );

    const screen = await openScreen('/progress');

    expect(cell(screen, 1).className).toContain('complete');
    expect(cell(screen, 2).getAttribute('aria-label')).toBe('Day 2, 1:10, made up');
    expect(cell(screen, 2).querySelector('.made-up')).not.toBeNull();
    expect(cell(screen, 2).querySelector('.manual')).not.toBeNull();
    expect(cell(screen, 3).className).toContain('missed');
    expect(cell(screen, 4).className).toContain('today');
    expect(cell(screen, 5).className).toContain('upcoming');
  });

  it('suggests making up the earliest unfinished day', async () => {
    const challenge = await createChallengeHistory(
      fakes,
      [
        { dayNumber: 1, durationSeconds: 50 },
        { dayNumber: 3, durationSeconds: 61 },
      ],
      4,
    );

    const screen = await openScreen('/progress');
    expect(screen.text()).toContain('Day 1 was under target (0:50)');

    await screen.click('Make up');
    expect(screen.currentUrl()).toBe(`/add-attempt/${challenge.id}?day=1`);
  });

  it('offers no make-up when every past day is done', async () => {
    await createChallengeHistory(fakes, [{ dayNumber: 1, durationSeconds: 60 }], 2);

    const screen = await openScreen('/progress');

    expect(screen.hasButton('Make up')).toBe(false);
  });

  it('BR-29: shows the 7, 14 and 30 day badges with days to go', async () => {
    const holds = [1, 2, 3, 4, 5, 6, 7, 8].map((dayNumber) => ({ dayNumber, durationSeconds: 61 }));
    await createChallengeHistory(fakes, holds, 9);

    const screen = await openScreen('/progress');
    const badges = [
      ...screen.harness.routeNativeElement!.querySelectorAll<HTMLElement>('.badge'),
    ].map((badge) => badge.getAttribute('aria-label'));

    expect(badges).toEqual([
      '7 day badge, earned',
      '14 day badge, 6 days to go',
      '30 day badge, 22 days to go',
    ]);
  });

  it('BR-28: judges each day by its own target and explains a rising target', async () => {
    await createChallengeHistory(
      fakes,
      [
        { dayNumber: 7, durationSeconds: 62 },
        { dayNumber: 8, durationSeconds: 62 },
      ],
      9,
      60,
      { stepSeconds: 5, everyDays: 7, maxSeconds: null },
    );

    const screen = await openScreen('/progress');

    expect(cell(screen, 7).classList).toContain('complete');
    expect(cell(screen, 8).classList).toContain('under-target');
    expect(screen.text()).toContain(
      "Today's target 1:05, +5s every 7 days. Next it rises to 1:10 on day 15.",
    );
    expect(screen.text()).toContain('Hit target');
  });
});
