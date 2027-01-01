import { LocalSyncAccountStore, SYNC_ACCOUNT_STORAGE_KEY } from './local-sync-account-store';

describe('LocalSyncAccountStore', () => {
  beforeEach(() => localStorage.clear());

  it('remembers, loads and forgets the account', () => {
    const store = new LocalSyncAccountStore(localStorage);

    store.save({ email: 'ween@example.com', lastSavedAt: '2026-12-10T09:00:00.000Z' });
    expect(new LocalSyncAccountStore(localStorage).load()).toEqual({
      email: 'ween@example.com',
      lastSavedAt: '2026-12-10T09:00:00.000Z',
    });

    store.clear();
    expect(store.load()).toBeNull();
  });

  it('acts as signed out when the saved value is broken or storage is missing', () => {
    localStorage.setItem(SYNC_ACCOUNT_STORAGE_KEY, '{not json');

    expect(new LocalSyncAccountStore(localStorage).load()).toBeNull();
    expect(new LocalSyncAccountStore(null).load()).toBeNull();
  });
});
