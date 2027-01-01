import { IncomingRecord } from './sync-gateway';
import { SyncRecordKind } from './sync-outbox';

/** A record exactly as the phone stores it. */
export type StoredRecord = Readonly<Record<string, unknown>> & { readonly id: string };

/** How many records of each kind are on the phone (shown on "Copying your history"). */
export interface SyncCounts {
  readonly challenges: number;
  readonly attempts: number;
  readonly checkIns: number;
  readonly categories: number;
}

/**
 * Raw access to the phone's records for the sheet sync only. Screens and other use
 * cases keep using the repositories.
 */
export interface SyncRecordStore {
  /** The records of one kind with these ids; a deleted id is simply missing from the map. */
  read(kind: SyncRecordKind, ids: readonly string[]): Promise<Map<string, StoredRecord>>;
  /**
   * Writes records that came back from the sheet (BR-43): saves the live ones and removes
   * the deleted ones. It does not add them to the "to send" list.
   */
  applyFromSheet(records: readonly IncomingRecord[]): Promise<void>;
  count(): Promise<SyncCounts>;
}
