import {
  OutgoingRecord,
  PendingChange,
  StoredRecord,
  SyncAccountStore,
  SyncGateway,
  SyncOutbox,
  SyncRecordKind,
  SyncRecordStore,
} from '../ports';
import { sheetColumns } from './sheet-columns';

/**
 * How many records go in one call. The Apps Script accepts up to 200 (BR-39); smaller
 * batches let the first copy's progress bar move while it sends.
 */
export const MAX_RECORDS_PER_PUSH = 50;

export interface SendResult {
  readonly sent: number;
  readonly waiting: number;
}

/**
 * BR-39: sends everything in the "to send" list, in batches, and clears what the sheet
 * confirmed. Does nothing until the user has confirmed an email. A failure is thrown as a
 * SyncError; whatever was not confirmed stays in the list for the next try.
 */
export class SendPendingChangesUseCase {
  constructor(
    private readonly gateway: SyncGateway,
    private readonly accounts: SyncAccountStore,
    private readonly outbox: SyncOutbox,
    private readonly records: SyncRecordStore,
    private readonly now: () => Date = () => new Date(),
  ) {}

  /** `onBatchSent` is called after each batch the sheet confirmed, e.g. to move a progress bar. */
  async execute(onBatchSent: () => Promise<void> | void = () => {}): Promise<SendResult> {
    const account = this.accounts.load();
    if (account === null) {
      return { sent: 0, waiting: await this.outbox.count() };
    }

    const changes = (await this.outbox.findAll()).sort((a, b) =>
      a.changedAt.localeCompare(b.changedAt),
    );
    let sent = 0;
    for (const batch of inBatches(changes, MAX_RECORDS_PER_PUSH)) {
      const outgoing = await this.toOutgoing(batch);
      const accepted = new Set(await this.gateway.push(account.email, outgoing));
      await this.outbox.remove(batch.filter((change) => accepted.has(change.key)));
      sent += accepted.size;
      await onBatchSent();
    }

    this.accounts.save({ ...account, lastSavedAt: this.now().toISOString() });
    return { sent, waiting: await this.outbox.count() };
  }

  /** Reads the latest version of each record. A record no longer on the phone counts as deleted. */
  private async toOutgoing(batch: readonly PendingChange[]): Promise<OutgoingRecord[]> {
    const stored = await this.readByKind(batch);
    return batch.map((change) => {
      const record = stored.get(change.key);
      if (change.deleted || record === undefined) {
        return {
          kind: change.kind,
          id: change.recordId,
          deleted: true,
          changedAt: change.changedAt,
        };
      }
      return {
        kind: change.kind,
        id: change.recordId,
        deleted: false,
        changedAt: change.changedAt,
        columns: sheetColumns(change.kind, record),
        data: record,
      };
    });
  }

  private async readByKind(batch: readonly PendingChange[]): Promise<Map<string, StoredRecord>> {
    const idsByKind = new Map<SyncRecordKind, string[]>();
    for (const change of batch) {
      idsByKind.set(change.kind, [...(idsByKind.get(change.kind) ?? []), change.recordId]);
    }
    const byKey = new Map<string, StoredRecord>();
    for (const [kind, ids] of idsByKind) {
      for (const [id, record] of await this.records.read(kind, ids)) {
        byKey.set(`${kind}:${id}`, record);
      }
    }
    return byKey;
  }
}

function inBatches<T>(items: readonly T[], size: number): T[][] {
  const batches: T[][] = [];
  for (let start = 0; start < items.length; start += size) {
    batches.push(items.slice(start, start + size));
  }
  return batches;
}
