/** Who this phone saves to the sheet as, and when it last did (BR-46). */
export interface SyncAccount {
  readonly email: string;
  /** ISO time of the last successful save, or null before the first one. */
  readonly lastSavedAt: string | null;
}

/** Keeps the sync account on the phone. */
export interface SyncAccountStore {
  load(): SyncAccount | null;
  save(account: SyncAccount): void;
  clear(): void;
}
