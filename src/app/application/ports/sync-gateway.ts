import { SyncRecordKind } from './sync-outbox';

/** A cell value the sheet can hold. */
export type SheetCell = string | number | boolean;

/** One record on its way to the sheet (BR-38, BR-41, BR-42). */
export interface OutgoingRecord {
  readonly kind: SyncRecordKind;
  readonly id: string;
  readonly deleted: boolean;
  /** When it changed on the phone; the sheet keeps the later change. */
  readonly changedAt: string;
  /** The readable columns, for people looking at the sheet. Left out for a deleted record. */
  readonly columns?: Readonly<Record<string, SheetCell>>;
  /** The whole record as saved on the phone, so a restore brings it back exactly. */
  readonly data?: unknown;
}

/** One record coming back from the sheet when a phone restores (BR-43). */
export interface IncomingRecord {
  readonly kind: SyncRecordKind;
  readonly id: string;
  readonly deleted: boolean;
  readonly changedAt: string;
  readonly data: unknown;
}

/** Why a call to the sheet failed. NETWORK means no signal or the sheet was not reached. */
export type SyncErrorCode =
  'NETWORK' | 'BAD_EMAIL' | 'BAD_REQUEST' | 'TOO_MANY' | 'BAD_SHEET' | 'SERVER';

export class SyncError extends Error {
  constructor(
    readonly code: SyncErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'SyncError';
  }
}

/**
 * The Google Sheet, as the app sees it. The real one calls the Apps Script web app
 * (apps-script/Code.gs); tests use a fake. Every method throws a SyncError on failure.
 */
export interface SyncGateway {
  /** Registers the email and tells whether the sheet already holds records for it. */
  hello(email: string): Promise<{ hasRows: boolean }>;
  /** Sends up to 200 records and returns the keys (`kind:id`) the sheet handled. */
  push(email: string, records: readonly OutgoingRecord[]): Promise<string[]>;
  /** Every record saved under the email, deleted ones included. */
  pull(email: string): Promise<IncomingRecord[]>;
}
