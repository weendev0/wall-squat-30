import { TestBed } from '@angular/core/testing';
import { StartCheckOffChallengeUseCase } from '../../../application';
import { createChallengeHistory } from '../../testing/challenge-history';
import { openScreen, setUpApp } from '../../testing/screen-test-helpers';

/** BR-31: Progress > Restart challenge, with its confirm pop-up. */
describe('Restart challenge on Progress', () => {
  let fakes: ReturnType<typeof setUpApp>;

  beforeEach(() => {
    fakes = setUpApp();
  });

  async function wallSquatProgressOnDay6() {
    const challenge = await createChallengeHistory(
      fakes,
      [{ dayNumber: 1, durationSeconds: 61 }],
      6,
    );
    const screen = await openScreen('/progress');
    return { challenge, screen };
  }

  it('asks first, saying which day ends', async () => {
    const { screen } = await wallSquatProgressOnDay6();

    await screen.click('Restart challenge…');

    expect(screen.text()).toContain('Restart Wall Squat?');
    expect(screen.text()).toContain('Day 6 of 30 ends now, a new Day 1 starts today.');
  });

  it('changes nothing on Cancel', async () => {
    const { challenge, screen } = await wallSquatProgressOnDay6();

    await screen.click('Restart challenge…');
    await screen.click('Cancel');

    expect(screen.text()).not.toContain('Restart Wall Squat?');
    expect(fakes.challenges.items.get(challenge.id)?.status).toBe('active');
  });

  it('starts again at day 1 and keeps the old run as restarted', async () => {
    const { challenge, screen } = await wallSquatProgressOnDay6();

    await screen.click('Restart challenge…');
    await screen.click('Restart');

    expect(fakes.challenges.items.get(challenge.id)?.status).toBe('restarted');
    expect(screen.text()).toContain('Wall Squat · started Sat 21 Nov');
    expect(screen.text()).toContain('0 of 30 days 30 to go');
    expect(screen.currentUrl()).toMatch(/^\/progress\?challenge=/);
    expect(screen.currentUrl()).not.toContain(challenge.id);
  });

  it('restarts a check-off challenge too', async () => {
    fakes.clock.currentDate = '2026-11-18';
    const reading = await TestBed.inject(StartCheckOffChallengeUseCase).execute({
      name: 'Atomic Habits',
      category: 'reading',
    });
    const screen = await openScreen(`/progress?challenge=${reading.id}`);

    await screen.click('Restart challenge…');
    expect(screen.text()).toContain('Restart Atomic Habits?');
    await screen.click('Restart');

    expect(fakes.challenges.items.get(reading.id)?.status).toBe('restarted');
    expect(screen.text()).toContain('Atomic Habits · started');
  });

  it('lists the restarted run under Past challenges in All sessions', async () => {
    const { screen } = await wallSquatProgressOnDay6();
    await screen.click('Restart challenge…');
    await screen.click('Restart');

    await screen.harness.navigateByUrl('/sessions?filter=past');
    await screen.harness.fixture.whenStable();

    expect(screen.text()).toContain('Wall Squat · started Mon 16 Nov · restarted');
  });
});
