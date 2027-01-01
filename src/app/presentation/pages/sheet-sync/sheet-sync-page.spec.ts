import { TestBed } from '@angular/core/testing';
import { openScreen, setUpApp } from '../../testing/screen-test-helpers';
import { SHEET_SYNC_PROMPT_STORAGE, SheetSyncStore } from '../../state/sheet-sync-store';

describe('Keep your progress safe screen (BR-37, BR-40, BR-43)', () => {
  let fakes: ReturnType<typeof setUpApp>;

  beforeEach(() => {
    fakes = setUpApp();
    fakes.syncRecords.put('challenge', { id: 'c1', name: 'Wall Squat', kind: 'timed' });
    fakes.syncRecords.put('attempt', { id: 'a1', challengeId: 'c1', durationSeconds: 74 });
  });

  it('keeps Next off until the email looks right', async () => {
    const screen = await openScreen('/sheet-sync');

    expect(screen.text()).toContain('Keep your progress safe');
    expect(screen.button('Next').hasAttribute('disabled')).toBe(true);

    await screen.type('Email', 'ween@');
    expect(screen.button('Next').hasAttribute('disabled')).toBe(true);

    await screen.type('Email', 'ween@example.com');
    expect(screen.button('Next').hasAttribute('disabled')).toBe(false);
  });

  it('says plainly who can see the records (BR-49)', async () => {
    const screen = await openScreen('/sheet-sync');

    expect(screen.text()).toContain("stored in a Google Sheet that the app's owner keeps");
    expect(screen.text()).toContain('Anyone who types the same email');
  });

  it('Not now goes back to Today without saving an email (BR-47)', async () => {
    const screen = await openScreen('/sheet-sync');

    await screen.click('Not now');

    expect(screen.currentUrl()).toBe('/today');
    expect(fakes.syncAccounts.account).toBeNull();
  });

  it('shows the email large to check, and can go back to change it', async () => {
    const screen = await openScreen('/sheet-sync');
    await screen.type('Email', ' Ween@Example.com ');
    await screen.click('Next');

    expect(screen.text()).toContain('Is this right?');
    expect(screen.text()).toContain('ween@example.com');

    await screen.click('Change email');
    expect(screen.text()).toContain('Keep your progress safe');
  });

  it('copies the history to the sheet after Yes, start saving', async () => {
    const screen = await openScreen('/sheet-sync');
    await screen.type('Email', 'ween@example.com');
    await screen.click('Next');

    await screen.click('Yes, start saving');
    await screen.harness.fixture.whenStable();

    expect(screen.text()).toContain('Copying your history');
    expect(screen.text()).toMatch(/Challenges 1 Timed attempts 1/);
    expect(fakes.syncAccounts.account?.email).toBe('ween@example.com');
    expect(fakes.syncGateway.sheet.get('ween@example.com')?.size).toBe(2);
    expect(screen.text()).toContain('All 2 saved to the sheet.');
  });

  it('says when the sheet could not be reached, and keeps the user on the check step', async () => {
    fakes.syncGateway.failNextCalls = 1;
    const screen = await openScreen('/sheet-sync');
    await screen.type('Email', 'ween@example.com');
    await screen.click('Next');

    await screen.click('Yes, start saving');

    expect(screen.text()).toContain("Couldn't reach the sheet");
    expect(screen.hasButton('Yes, start saving')).toBe(true);
    expect(fakes.syncAccounts.account).toBeNull();
  });

  it('tells a returning user their records came back', async () => {
    fakes.syncGateway.seed('ween@example.com', {
      kind: 'challenge',
      id: 'c9',
      deleted: false,
      changedAt: '2026-11-01T00:00:00.000Z',
      data: { id: 'c9', name: 'Plank' },
    });
    const screen = await openScreen('/sheet-sync');
    await screen.type('Email', 'ween@example.com');
    await screen.click('Next');

    await screen.click('Yes, start saving');

    expect(screen.text()).toContain('Your records came back from the sheet');
    expect(fakes.syncRecords.get('challenge', 'c9')).toEqual({ id: 'c9', name: 'Plank' });
  });
});

describe('Settings > Saved to sheet (BR-44, BR-46)', () => {
  let fakes: ReturnType<typeof setUpApp>;

  beforeEach(() => {
    fakes = setUpApp();
  });

  it('offers the sheet when signed out', async () => {
    const screen = await openScreen('/settings');

    await screen.click('Keep your progress safe Save your challenges to the 30 Days sheet ›');

    expect(screen.currentUrl()).toBe('/sheet-sync');
  });

  it('shows the email, last saved and waiting count, and saves now', async () => {
    fakes.syncAccounts.save({ email: 'ween@example.com', lastSavedAt: null });
    fakes.syncRecords.put('challenge', { id: 'c1', name: 'Wall Squat' });
    fakes.syncOutbox.add('challenge', 'c1', '2026-12-10T08:00:00.000Z');
    const screen = await openScreen('/settings');

    expect(screen.text()).toContain('ween@example.com');
    expect(screen.text()).toContain('Last saved Not yet');
    expect(screen.text()).toContain('Waiting 1');

    await screen.click('Save now');

    expect(screen.text()).toContain('Waiting 0');
    expect(screen.text()).toContain('Last saved Just now');
  });

  it('warns how many changes are not saved before signing out, then signs out', async () => {
    fakes.syncAccounts.save({ email: 'ween@example.com', lastSavedAt: null });
    fakes.syncOutbox.add('attempt', 'a1', '2026-12-10T08:00:00.000Z');
    const screen = await openScreen('/settings');

    await screen.click('Sign out of this phone');
    expect(screen.text()).toContain('1 changes are not saved to the sheet yet');

    await screen.click('Sign out');
    expect(fakes.syncAccounts.account).toBeNull();
    expect(screen.text()).toContain('Keep your progress safe');
  });
});

describe('SheetSyncStore background sending (BR-39)', () => {
  let fakes: ReturnType<typeof setUpApp>;

  beforeEach(() => {
    fakes = setUpApp();
    fakes.syncAccounts.save({ email: 'ween@example.com', lastSavedAt: null });
    fakes.syncRecords.put('challenge', { id: 'c1', name: 'Wall Squat' });
    fakes.syncOutbox.add('challenge', 'c1', '2026-12-10T08:00:00.000Z');
  });

  it('marks a failure and keeps the change waiting, then sends when back online', async () => {
    const store = TestBed.inject(SheetSyncStore);
    fakes.syncGateway.failNextCalls = 1;

    await store.sendNow();
    expect(store.status()).toBe('error');
    expect(store.waiting()).toBe(1);

    store.startAutoSync();
    window.dispatchEvent(new Event('online'));
    await vi.waitFor(() => expect(store.waiting()).toBe(0));
    expect(store.status()).toBe('idle');
  });
});

describe('first start after the update (BR-47)', () => {
  beforeEach(() => {
    localStorage.clear();
    setUpApp();
    TestBed.overrideProvider(SHEET_SYNC_PROMPT_STORAGE, { useValue: localStorage });
  });

  it('opens Keep your progress safe once, then Today as usual', async () => {
    const first = await openScreen('/today');
    expect(first.currentUrl()).toBe('/sheet-sync');

    await first.harness.navigateByUrl('/today');
    expect(first.currentUrl()).toBe('/today');
  });
});
