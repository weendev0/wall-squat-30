import { TestBed } from '@angular/core/testing';
import { CheckInUseCase, StartCheckOffChallengeUseCase } from '../../application';
import { CheckOffChallenge } from '../../domain';
import { createChallengeHistory } from '../testing/challenge-history';
import { openScreen, setUpApp } from '../testing/screen-test-helpers';

/** BR-28: sharing a result to WhatsApp from Today, Check-in and Celebration. */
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

  function noteSwitch(screen: Awaited<ReturnType<typeof openScreen>>) {
    return screen.harness.routeNativeElement!.querySelector<HTMLInputElement>('.note-switch input');
  }

  it('is not offered on a Today card before the day is done', async () => {
    const screen = await openScreen('/today');

    expect(screen.hasButton('Share Atomic Habits')).toBe(false);
  });

  it('is offered on a Today card once the day is done', async () => {
    await markTodayDone();
    const screen = await openScreen('/today');

    expect(screen.hasButton('Share Atomic Habits')).toBe(true);
  });

  it("draws today's check-in in the current look, without the note", async () => {
    await markTodayDone('Make it obvious');
    const screen = await openScreen('/today');

    await screen.click('Share Atomic Habits');

    expect(screen.text()).toContain('Share your result');
    const [drawn] = fakes.shareImages.rendered;
    expect(drawn.card).toMatchObject({ kind: 'check-in', dayNumber: 1, headline: 'Done' });
    expect(drawn.options).toEqual({ includeNote: false });
    expect(screen.harness.routeNativeElement!.querySelector('.preview img')).not.toBeNull();
  });

  it('sends the picture with its caption from the share sheet', async () => {
    await markTodayDone();
    const screen = await openScreen('/today');
    await screen.click('Share Atomic Habits');

    await screen.click('Share…');

    const [post] = fakes.resultSharer.sharedPosts;
    expect(post.fileName).toBe('30-days-atomic-habits-day-1.png');
    expect(post.caption).toBe('Day 1 of my 30-day Atomic Habits challenge: done ✅');
    expect(post.text).toContain('30 Days Challenges');
    expect(screen.text()).toContain('Shared.');
  });

  it('adds the note to the picture and caption only when switched on', async () => {
    await markTodayDone('Make it obvious');
    const screen = await openScreen('/today');
    await screen.click('Share Atomic Habits');

    noteSwitch(screen)!.click();
    await screen.harness.fixture.whenStable();
    await screen.click('Share…');

    expect(fakes.shareImages.rendered.at(-1)!.options).toEqual({ includeNote: true });
    expect(fakes.resultSharer.sharedPosts[0].caption).toContain('“Make it obvious”');
  });

  it('has no note switch when the day has no note', async () => {
    await markTodayDone();
    const screen = await openScreen('/today');

    await screen.click('Share Atomic Habits');

    expect(noteSwitch(screen)).toBeNull();
  });

  it('says WhatsApp opened with the text when the phone cannot share pictures', async () => {
    fakes.resultSharer.outcome = 'opened-whatsapp';
    await markTodayDone();
    const screen = await openScreen('/today');
    await screen.click('Share Atomic Habits');

    await screen.click('Share…');

    expect(screen.text()).toContain('WhatsApp opened with the text');
  });

  it('copies the message as text', async () => {
    await markTodayDone();
    const screen = await openScreen('/today');
    await screen.click('Share Atomic Habits');

    await screen.click('Copy as text');

    expect(fakes.resultSharer.copiedTexts).toEqual([
      'Day 1 of my 30-day Atomic Habits challenge: done ✅\n✅\n\n30 Days Challenges',
    ]);
    expect(screen.text()).toContain('Copied.');
  });

  it('closes again', async () => {
    await markTodayDone();
    const screen = await openScreen('/today');
    await screen.click('Share Atomic Habits');

    await screen.click('Close');

    expect(screen.text()).not.toContain('Share your result');
  });

  it('is not offered on Check-in before the day is saved as done', async () => {
    const screen = await openScreen(`/check-in/${reading.id}`);

    await screen.click('Done'); // tapped, but not saved yet

    expect(screen.hasButton('Share')).toBe(false);
  });

  it('is offered on Check-in once the day is saved as done', async () => {
    await markTodayDone();
    const done = await openScreen(`/check-in/${reading.id}`);
    await done.click('Share');

    expect(fakes.shareImages.rendered[0].card).toMatchObject({ kind: 'check-in', dayNumber: 1 });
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
