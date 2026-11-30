import { createChallengeHistory } from '../../testing/challenge-history';
import { openScreen, setUpApp } from '../../testing/screen-test-helpers';

describe('Settings screen', () => {
  let fakes: ReturnType<typeof setUpApp>;

  beforeEach(async () => {
    fakes = setUpApp();
    await createChallengeHistory(fakes, [{ dayNumber: 1, durationSeconds: 65 }], 2);
  });

  it('opens from the gear on Today', async () => {
    const screen = await openScreen('/today');

    screen.harness
      .routeNativeElement!.querySelector<HTMLElement>('[aria-label="Settings"]')!
      .click();
    await screen.harness.fixture.whenStable();

    expect(screen.currentUrl()).toBe('/settings');
  });

  it('starts in the cute look and switches to dark and back', async () => {
    const screen = await openScreen('/settings');
    const root = document.documentElement;
    expect(root.dataset['theme']).toBe('cute');

    await screen.click('Dark');
    expect(root.dataset['theme']).toBe('dark');

    await screen.click('Cute');
    expect(root.dataset['theme']).toBe('cute');
  });

  describe('daily reminder (BR-25, BR-26)', () => {
    const timePicker = (screen: Awaited<ReturnType<typeof openScreen>>) =>
      screen.harness.routeNativeElement!.querySelector<HTMLSelectElement>('select')!;

    async function pickTime(screen: Awaited<ReturnType<typeof openScreen>>, time: string) {
      const picker = timePicker(screen);
      picker.value = time;
      picker.dispatchEvent(new Event('change'));
      await screen.harness.fixture.whenStable();
    }

    it('offers 8:00 PM first and links to its published calendar file', async () => {
      const screen = await openScreen('/settings');

      expect(timePicker(screen).value).toBe('20:00');
      expect(timePicker(screen).selectedOptions[0].textContent?.trim()).toBe('8:00 PM');
      const link = screen.button('Add to Calendar') as HTMLAnchorElement;
      expect(link.getAttribute('href')).toBe('reminders/daily-reminder-2000.ics');
      expect(link.target).toBe('_blank'); // opens in Safari, which adds it to Calendar
    });

    it('links to the file for the time the user picks', async () => {
      const screen = await openScreen('/settings');

      await pickTime(screen, '07:15');

      const link = screen.button('Add to Calendar') as HTMLAnchorElement;
      expect(link.getAttribute('href')).toBe('reminders/daily-reminder-0715.ics');
    });

    it('can share the calendar file instead, starting today', async () => {
      const screen = await openScreen('/settings');
      await pickTime(screen, '06:30');

      await screen.click('Share file instead');

      const [file] = fakes.fileSharer.sharedFiles;
      expect(file.fileName).toBe('daily-reminder-0630.ics');
      expect(file.text).toContain('DTSTART:20261117T063000');
      expect(file.text).toContain('RRULE:FREQ=DAILY');
    });

    it('says so when sharing fails', async () => {
      fakes.fileSharer.shareText = () => Promise.reject(new Error('blocked'));
      const screen = await openScreen('/settings');

      await screen.click('Share file instead');

      expect(screen.text()).toContain('Could not share the reminder. Try again.');
    });
  });

  it('shares the history as a CSV file named with today', async () => {
    const screen = await openScreen('/settings');

    await screen.click('Export history (CSV)');

    const [file] = fakes.fileSharer.sharedFiles;
    expect(file.fileName).toBe('30-days-challenges-2026-11-17.csv');
    expect(file.text.split('\n')).toHaveLength(2); // header and one attempt
    expect(screen.text()).toContain('History exported.');
  });

  it('says nothing when the share sheet is closed', async () => {
    fakes.fileSharer.outcome = 'cancelled';
    const screen = await openScreen('/settings');

    await screen.click('Export history (CSV)');

    expect(screen.text()).not.toContain('History exported.');
  });

  it('asks before resetting, offers to export first, then deletes everything', async () => {
    const screen = await openScreen('/settings');

    await screen.click('Reset all history…');
    expect(screen.text()).toContain("This can't be undone.");

    await screen.click('Export first');
    expect(fakes.fileSharer.sharedFiles).toHaveLength(1);

    await screen.click('Reset');

    expect(fakes.challenges.items.size).toBe(0);
    expect(fakes.attempts.items.size).toBe(0);
    expect(screen.currentUrl()).toBe('/today');
  });

  it('keeps everything on Cancel', async () => {
    const screen = await openScreen('/settings');

    await screen.click('Reset all history…');
    await screen.click('Cancel');

    expect(screen.text()).not.toContain('Reset all history?');
    expect(fakes.attempts.items.size).toBe(1);
  });
});
