/**
 * The kinds of record that are copied to the Google Sheet (BR-38).
 * Each kind is one tab in the sheet, except the two category kinds, which share the Categories tab.
 */
export type SyncRecordKind =
  'challenge' | 'attempt' | 'checkIn' | 'timedCategory' | 'checkOffCategory';

/**
 * One record that changed on the phone and still has to reach the sheet.
 *
 * Only the id is kept, not the record itself: when the change is sent, the latest
 * version of the record is read from the phone, so several edits travel as one.
 */
export interface PendingChange {
  /** `kind:recordId`, so a record is never waiting twice. */
  readonly key: string;
  readonly kind: SyncRecordKind;
  readonly recordId: string;
  /** True when the record was deleted on the phone (BR-42). */
  readonly deleted: boolean;
  /** When the change was made, as an ISO time. The sheet keeps the later change (BR-41). */
  readonly changedAt: string;
  /** Goes up by one on every change of this record, so a change made while sending is never lost. */
  readonly version: number;
}

/**
 * The "to send" list on the phone (BR-38, BR-39).
 * Repositories add to it whenever they save or delete; the sync use cases read and empty it.
 */
export interface SyncOutbox {
  findAll(): Promise<PendingChange[]>;
  count(): Promise<number>;
  /**
   * Removes changes the sheet has confirmed. A change that was made again while it
   * was being sent has a newer version, so it stays in the list.
   */
  remove(changes: readonly PendingChange[]): Promise<void>;
  /** Puts every record on the phone in the list: the first copy to the sheet (BR-40). */
  addEverything(): Promise<number>;
}

/** Builds the key that makes one record wait at most once. */
export function pendingChangeKey(kind: SyncRecordKind, recordId: string): string {
  return `${kind}:${recordId}`;
}
