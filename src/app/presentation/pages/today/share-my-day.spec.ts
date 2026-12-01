import { TestBed } from '@angular/core/testing';
import { CheckInUseCase, StartCheckOffChallengeUseCase } from '../../../application';
import { createChallengeHistory } from '../../testing/challenge-history';
import { openScreen, setUpApp } from '../../testing/screen-test-helpers';

/** BR-36: Share my day on Today puts every running challenge on one picture. */
describe('Today: Share my day', () => {
  let fakes: ReturnType<typeof setUpApp>;

  beforeEach(() => {
    fakes = setUpApp('2026-11-23');
  });

  async function startReading(name = 'Atomic Habits') {
    return TestBed.inject(StartCheckOffChallengeUseCase).execute({ name, category: 'reading' });
  }

  it('is not offered when no challenge is running', async () => {
    const screen = await openScreen('/today');

    expect(screen.hasButton('Share my day')).toBe(false);
  });

  it('shares every challenge with today’s result, the done ones and the ones not done yet', async () => {
    await createChallengeHistory(fakes, [{ dayNumber: 1, durationSeconds: 84 }], 1);
    const reading = await startReading();
    await startReading('Deep Work');
    await TestBed.inject(CheckInUseCase).execute({ challengeId: reading.id, note: 'Private' });
    const screen = await openScreen('/today');

    await screen.click('Share my day');

    expect(screen.text()).toContain('Share my day');
    const [drawn] = fakes.shareImages.rendered;
    expect(drawn.card).toMatchObject({ kind: 'my-day', title: '2 of 3 done today' });
    expect(drawn.card.kind === 'my-day' && drawn.card.rows.map((row) => row.result)).toEqual([
      '1:24 ✓',
      'Done ✓',
      'Not yet',
    ]);
    expect(drawn.palette.rowTones).toHaveLength(3);
  });

  it('sends the picture with every challenge in the caption and no note', async () => {
    const reading = await startReading();
    await TestBed.inject(CheckInUseCase).execute({ challengeId: reading.id, note: 'Private' });
    const screen = await openScreen('/today');
    await screen.click('Share my day');

    await screen.click('Share…');

    const [post] = fakes.resultSharer.sharedPosts;
    expect(post.fileName).toBe('30-days-my-day-2026-11-23.png');
    expect(post.caption).toMatch(
      /^My day, Mon 23 Nov: 1 of 1 done today\n✅ Atomic Habits: done\n\nJoin me!/,
    );
    expect(post.caption).not.toContain('Private');
  });
});
