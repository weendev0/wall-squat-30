import { Table } from 'dexie';
import { PendingChange, pendingChangeKey, SyncOutbox, SyncRecordKind } from '../../application';
import { WallSquatDatabase } from './wall-squat-database';

/**
 * The "to send" list (BR-38), kept in IndexedDB next to the records it points to.
 *
 * The Dexie repositories call `recordSaved` and `recordDeleted` inside the same
 * transaction as their own write, so a record is never saved without being queued.
 */
export class DexieSyncOutbox implements SyncOutbox {
  constructor(
    private readonly database: WallSquatDatabase,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async findAll(): Promise<PendingChange[]> {
    return this.database.syncOutbox.toArray();
  }

  async count(): Promise<number> {
    return this.database.syncOutbox.count();
  }

  async remove(changes: readonly PendingChange[]): Promise<void> {
    const outbox = this.database.syncOutbox;
    await this.database.transaction('rw', outbox, async () => {
      for (const change of changes) {
        const stored = await outbox.get(change.key);
        if (stored?.version === change.version) {
          await outbox.delete(change.key);
        }
      }
    });
  }

  async addEverything(): Promise<number> {
    const tablesByKind = this.tablesByKind();
    const tables = tablesByKind.map(([, table]) => table);
    return this.database.transaction('rw', [...tables, this.database.syncOutbox], async () => {
      let added = 0;
      for (const [kind, table] of tablesByKind) {
        const ids = (await table.toCollection().primaryKeys()) as string[];
        await this.recordSaved(kind, ...ids);
        added += ids.length;
      }
      return added;
    });
  }

  /** Notes that these records were added or changed. Call it inside the repository's transaction. */
  async recordSaved(kind: SyncRecordKind, ...recordIds: string[]): Promise<void> {
    await this.record(kind, recordIds, false);
  }

  /** Notes that these records were deleted. Call it inside the repository's transaction. */
  async recordDeleted(kind: SyncRecordKind, ...recordIds: string[]): Promise<void> {
    await this.record(kind, recordIds, true);
  }

  private async record(kind: SyncRecordKind, recordIds: string[], deleted: boolean): Promise<void> {
    if (recordIds.length === 0) {
      return;
    }
    const outbox = this.database.syncOutbox;
    const changedAt = this.now().toISOString();
    const keys = recordIds.map((recordId) => pendingChangeKey(kind, recordId));
    const existing = await outbox.bulkGet(keys);
    const changes = recordIds.map((recordId, index): PendingChange => ({
      key: keys[index],
      kind,
      recordId,
      deleted,
      changedAt,
      version: (existing[index]?.version ?? 0) + 1,
    }));
    await outbox.bulkPut(changes);
  }

  /** Which table holds each kind of record. */
  private tablesByKind(): [SyncRecordKind, Table][] {
    const db = this.database;
    return [
      ['challenge', db.challenges],
      ['attempt', db.attempts],
      ['checkIn', db.checkIns],
      ['timedCategory', db.timedCategories],
      ['checkOffCategory', db.checkOffCategories],
    ];
  }
}
