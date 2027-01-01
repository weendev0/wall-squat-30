import { Table } from 'dexie';
import {
  IncomingRecord,
  StoredRecord,
  SyncCounts,
  SyncRecordKind,
  SyncRecordStore,
} from '../../application';
import { WallSquatDatabase } from './wall-squat-database';

/**
 * Reads and writes the phone's records as they are stored, for the Google Sheet sync.
 * Restored records are written straight to the tables, not through the repositories,
 * so they are not put back in the "to send" list.
 */
export class DexieSyncRecordStore implements SyncRecordStore {
  constructor(private readonly database: WallSquatDatabase) {}

  async read(kind: SyncRecordKind, ids: readonly string[]): Promise<Map<string, StoredRecord>> {
    const found = await this.tableFor(kind).bulkGet([...ids]);
    const byId = new Map<string, StoredRecord>();
    for (const record of found) {
      if (record) {
        byId.set(record.id, record);
      }
    }
    return byId;
  }

  async applyFromSheet(records: readonly IncomingRecord[]): Promise<void> {
    const db = this.database;
    const tables = [
      db.challenges,
      db.attempts,
      db.checkIns,
      db.timedCategories,
      db.checkOffCategories,
    ];
    await db.transaction('rw', tables, async () => {
      for (const record of records) {
        const table = this.tableFor(record.kind);
        if (record.deleted) {
          await table.delete(record.id);
        } else if (isStoredRecord(record.data, record.id)) {
          await table.put(record.data);
        }
      }
    });
  }

  async count(): Promise<SyncCounts> {
    const db = this.database;
    const [challenges, attempts, checkIns, timed, checkOff] = await Promise.all([
      db.challenges.count(),
      db.attempts.count(),
      db.checkIns.count(),
      db.timedCategories.count(),
      db.checkOffCategories.count(),
    ]);
    return { challenges, attempts, checkIns, categories: timed + checkOff };
  }

  private tableFor(kind: SyncRecordKind): Table<StoredRecord, string> {
    const db = this.database;
    const tables: Record<SyncRecordKind, Table> = {
      challenge: db.challenges,
      attempt: db.attempts,
      checkIn: db.checkIns,
      timedCategory: db.timedCategories,
      checkOffCategory: db.checkOffCategories,
    };
    return tables[kind];
  }
}

/** A restored record must be an object with the same id as its row. */
function isStoredRecord(data: unknown, id: string): data is StoredRecord {
  return typeof data === 'object' && data !== null && (data as StoredRecord).id === id;
}
