import { TestBed } from '@angular/core/testing';
import {
  AddCheckOffCategoryUseCase,
  CheckInUseCase,
  StartCheckOffChallengeUseCase,
} from '../../application';
import { CheckOffChallenge } from '../../domain';
import { createChallengeHistory } from '../testing/challenge-history';
import { openScreen, setUpApp } from '../testing/screen-test-helpers';

/** BR-31: sharing a result to WhatsApp from Today, Check-in and Celebration. */
describe('Share sheet', () => {
  let fakes: ReturnType<typeof setUpApp>;
  let reading: CheckOffChallenge;

  beforeEach(async () => {
    fakes = setUpApp('2026-11-23');
    reading = await TestBed.inject(StartCheckOffChallengeUseCase).execute({
      name: 'Atomic Habits',
      category: 'reading',
    });
  });

  async function markTodayDone(note?: string) {
    await TestBed.inject(CheckInUseCase).execute({ challengeId: reading.id, note });
  }

  type Screen = Awaited<ReturnType<typeof openScreen>>;

  /** Taps the card's empty space, then waits for the screen to update. */
  async function tapCard(screen: Screen, name: string) {
    screen.harness
      .routeNativeElement!.querySelector<HTMLElement>(`[aria-label="${name}"]`)!
      .click();
    await screen.harness.fixture.whenStable();
  }

  /** Drags the card 150px sideways, like a thumb on the iPhone. */
  async function swipe(screen: Screen, name: string, direction: 'left' | 'right') {
    const card = screen.harness.routeNativeElement!.querySelector(`[aria-label="${name}"]`)!;
    const content = card.closest('.content')!;
    const xs = direction === 'left' ? [300, 220, 150] : [150, 230, 300];
    for (const [type, clientX] of [
      ['pointerdown', xs[0]],
      ['pointermove', xs[1]],
      ['pointermove', xs[2]],
      ['pointerup', xs[2]],
    ] as const) {
      content.dispatchEvent(new PointerEvent(type, { clientX, clientY: 100, bubbles: true }));
    }
    await screen.harness.fixture.whenStable();
    await new Promise((resolve) => setTimeout(resolve)); // the next tap comes a moment later
  }

  /** BR-31: Share sits behind the card until it is swiped left. */
  async function shareFromToday(screen: Screen, name: string) {
    await swipe(screen, name, 'left');
    await screen.click(`Share ${name}`);
  }

  function noteSwitch(screen: Awaited<ReturnType<typeof openScreen>>) {
    return screen.harness.routeNativeElement!.querySelector<HTMLInputElement>('.note-switch input');
  }

  it('uncovers Share when the card is swiped left, and covers it again on a swipe right', async () => {
    const screen = await openScreen('/today');
    expect(screen.hasButton('Share Atomic Habits')).toBe(false);

    await swipe(screen, 'Atomic Habits', 'left');
    expect(screen.hasButton('Share Atomic Habits')).toBe(true);

    await swipe(screen, 'Atomic Habits', 'right');
    expect(screen.hasButton('Share Atomic Habits')).toBe(false);
  });

  it('does not uncover Share on a tap', async () => {
    const screen = await openScreen('/today');

    await tapCard(screen, 'Atomic Habits');

    expect(screen.hasButton('Share Atomic Habits')).toBe(false);
  });

  it('keeps one card open at a time', async () => {
    await createChallengeHistory(fakes, [], 8); // Wall Squat runs next to Atomic Habits
    const screen = await openScreen('/today');
    await swipe(screen, 'Atomic Habits', 'left');

    await swipe(screen, 'Wall Squat', 'left');

    expect(screen.hasButton('Share Wall Squat')).toBe(true);
    expect(screen.hasButton('Share Atomic Habits')).toBe(false);
  });

  it("does not show Share when tapping a card's own button, such as +1 glass", async () => {
    const water = await TestBed.inject(AddCheckOffCategoryUseCase).execute({
      name: 'Water Drinking',
      tone: 'sky',
      icon: '💧',
      dailyGoal: 8,
      unit: 'glasses',
    });
    await TestBed.inject(StartCheckOffChallengeUseCase).execute({
      name: 'Water',
      customCategoryId: water.id,
    });
    const screen = await openScreen('/today');

    await screen.click('+1 glass');

    expect((await fakes.checkIns.findAll()).map((checkIn) => checkIn.count)).toEqual([1]);
    expect(screen.hasButton('Share Water')).toBe(false);
  });

  it('can share every Today card, with the progress before the day is done', async () => {
    const screen = await openScreen('/today');

    await shareFromToday(screen, 'Atomic Habits');

    expect(fakes.shareImages.rendered[0].card).toMatchObject({
      kind: 'day',
      headline: '0',
      headlineSuffix: 'of 30 days',
    });
    await screen.click('Share…');
    expect(fakes.resultSharer.sharedPosts[0].caption).toMatch(
      /^Day 1 of my 30-day Atomic Habits challenge: 0 of 30 days done so far\n\nJoin me!/,
    );
  });

  it("shares a timed card's best time today once the target is reached", async () => {
    const squat = await createChallengeHistory(fakes, [{ dayNumber: 3, durationSeconds: 75 }], 3);
    const screen = await openScreen('/today');

    await shareFromToday(screen, squat.name);

    expect(fakes.shareImages.rendered[0].card).toMatchObject({
      kind: 'day',
      challengeName: 'Wall Squat',
      headline: '1:15',
      headlineSuffix: 'target 1:00',
    });
  });

  it('shares the progress of a timed card before the target is reached', async () => {
    await createChallengeHistory(fakes, [{ dayNumber: 1, durationSeconds: 70 }], 2);
    const screen = await openScreen('/today');

    await shareFromToday(screen, 'Wall Squat');

    expect(fakes.shareImages.rendered[0].card).toMatchObject({ headline: '1', dayNumber: 2 });
  });

  it("draws today's check-in in the current look, without the note", async () => {
    await markTodayDone('Make it obvious');
    const screen = await openScreen('/today');

    await shareFromToday(screen, 'Atomic Habits');

    expect(screen.text()).toContain('Share your result');
    const [drawn] = fakes.shareImages.rendered;
    expect(drawn.card).toMatchObject({ kind: 'day', dayNumber: 1, headline: 'Done' });
    expect(drawn.options).toEqual({ includeNote: false });
    expect(screen.harness.routeNativeElement!.querySelector('.preview img')).not.toBeNull();
  });

  it('sends the picture with its caption and an invite from the share sheet', async () => {
    await markTodayDone();
    const screen = await openScreen('/today');
    await shareFromToday(screen, 'Atomic Habits');

    await screen.click('Share…');

    const [post] = fakes.resultSharer.sharedPosts;
    expect(post.fileName).toBe('30-days-atomic-habits-day-1.png');
    expect(post.caption).toBe(
      'Day 1 of my 30-day Atomic Habits challenge: done ✅' +
        '\n\nJoin me! Start your own 30-day Atomic Habits challenge on 30 Days Challenges:' +
        '\nhttps://weendev0.github.io/wall-squat-30/' +
        '\nOn iPhone: open the link in Safari, then Share › Add to Home Screen.',
    );
    expect(post.text).toContain('https://weendev0.github.io/wall-squat-30/');
    expect(screen.text()).toContain('Shared.');
  });

  it('adds the note to the picture and caption only when switched on', async () => {
    await markTodayDone('Make it obvious');
    const screen = await openScreen('/today');
    await shareFromToday(screen, 'Atomic Habits');

    noteSwitch(screen)!.click();
    await screen.harness.fixture.whenStable();
    await screen.click('Share…');

    expect(fakes.shareImages.rendered.at(-1)!.options).toEqual({ includeNote: true });
    expect(fakes.resultSharer.sharedPosts[0].caption).toContain('“Make it obvious”');
  });

  it('has no note switch when the day has no note', async () => {
    await markTodayDone();
    const screen = await openScreen('/today');

    await shareFromToday(screen, 'Atomic Habits');

    expect(noteSwitch(screen)).toBeNull();
  });

  it('says WhatsApp opened with the text when the phone cannot share pictures', async () => {
    fakes.resultSharer.outcome = 'opened-whatsapp';
    await markTodayDone();
    const screen = await openScreen('/today');
    await shareFromToday(screen, 'Atomic Habits');

    await screen.click('Share…');

    expect(screen.text()).toContain('WhatsApp opened with the text');
  });

  it('copies the message as text', async () => {
    await markTodayDone();
    const screen = await openScreen('/today');
    await shareFromToday(screen, 'Atomic Habits');

    await screen.click('Copy as text');

    const [copied] = fakes.resultSharer.copiedTexts;
    expect(copied).toMatch(/^Day 1 of my 30-day Atomic Habits challenge: done ✅\n✅\n\nJoin me!/);
    expect(copied).toContain('https://weendev0.github.io/wall-squat-30/');
    expect(screen.text()).toContain('Copied.');
  });

  it('closes again', async () => {
    await markTodayDone();
    const screen = await openScreen('/today');
    await shareFromToday(screen, 'Atomic Habits');

    await screen.click('Close');

    expect(screen.text()).not.toContain('Share your result');
  });

  it('is offered on Check-in only once the day is done', async () => {
    const screen = await openScreen(`/check-in/${reading.id}`);
    expect(screen.hasButton('Share')).toBe(false);

    await screen.click('Done'); // BR-14: the big button saves straight away

    expect(screen.hasButton('Share')).toBe(true);
  });

  it('is offered on Check-in once the day is saved as done', async () => {
    await markTodayDone();
    const done = await openScreen(`/check-in/${reading.id}`);
    await done.click('Share');

    expect(fakes.shareImages.rendered[0].card).toMatchObject({ kind: 'day', dayNumber: 1 });
  });

  it('shares the whole 30 days from the Celebration screen', async () => {
    const squat = await createChallengeHistory(
      fakes,
      [
        { dayNumber: 1, durationSeconds: 62 },
        { dayNumber: 2, durationSeconds: 82 },
      ],
      31, // the day after day 30
    );
    const screen = await openScreen(`/celebration/${squat.id}`);

    await screen.click('Share my 30 days');

    expect(fakes.shareImages.rendered[0].card).toMatchObject({
      kind: 'completion',
      challengeName: 'Wall Squat',
      daysComplete: 2,
    });
  });
});
