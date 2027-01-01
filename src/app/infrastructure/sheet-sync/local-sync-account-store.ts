import { SyncAccount, SyncAccountStore } from '../../application';

/** The key under which the sheet account is remembered on the phone. */
export const SYNC_ACCOUNT_STORAGE_KEY = '30dc-sheet-sync';

/**
 * Keeps the email and last-saved time in the browser's localStorage, on the phone only.
 * A phone that refuses storage simply acts as signed out.
 */
export class LocalSyncAccountStore implements SyncAccountStore {
  constructor(private readonly storage: Storage | null) {}

  load(): SyncAccount | null {
    try {
      const saved = this.storage?.getItem(SYNC_ACCOUNT_STORAGE_KEY);
      const parsed: unknown = saved ? JSON.parse(saved) : null;
      return isSyncAccount(parsed) ? parsed : null;
    } catch {
      return null;
    }
  }

  save(account: SyncAccount): void {
    this.storage?.setItem(SYNC_ACCOUNT_STORAGE_KEY, JSON.stringify(account));
  }

  clear(): void {
    this.storage?.removeItem(SYNC_ACCOUNT_STORAGE_KEY);
  }
}

function isSyncAccount(value: unknown): value is SyncAccount {
  const account = value as SyncAccount | null;
  return typeof account?.email === 'string' && account.email.length > 0;
}
