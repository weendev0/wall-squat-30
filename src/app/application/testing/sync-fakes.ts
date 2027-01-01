import {
  IncomingRecord,
  OutgoingRecord,
  PendingChange,
  pendingChangeKey,
  StoredRecord,
  SyncAccount,
  SyncAccountStore,
  SyncCounts,
  SyncError,
  SyncGateway,
  SyncOutbox,
  SyncRecordKind,
  SyncRecordStore,
} from '../ports';

/** In-memory stand-ins for the Google Sheet sync ports. */

/** Remembers the account in memory instead of localStorage. */
export class InMemorySyncAccountStore implements SyncAccountStore {
  account: SyncAccount | null = null;

  load(): SyncAccount | null {
    return this.account;
  }

  save(account: SyncAccount): void {
    this.account = account;
  }

  clear(): void {
    this.account = null;
  }
}

/** Records of every kind, kept in one map per kind. */
export class InMemorySyncRecordStore implements SyncRecordStore {
  readonly byKind = new Map<SyncRecordKind, Map<string, StoredRecord>>();

  /** Test helper: puts a record on the "phone". */
  put(kind: SyncRecordKind, record: StoredRecord): void {
    this.table(kind).set(record.id, record);
  }

  get(kind: SyncRecordKind, id: string): StoredRecord | undefined {
    return this.table(kind).get(id);
  }

  async read(kind: SyncRecordKind, ids: readonly string[]): Promise<Map<string, StoredRecord>> {
    const found = new Map<string, StoredRecord>();
    for (const id of ids) {
      const record = this.table(kind).get(id);
      if (record) {
        found.set(id, record);
      }
    }
    return found;
  }

  async applyFromSheet(records: readonly IncomingRecord[]): Promise<void> {
    for (const record of records) {
      if (record.deleted) {
        this.table(record.kind).delete(record.id);
      } else {
        this.put(record.kind, record.data as StoredRecord);
      }
    }
  }

  async count(): Promise<SyncCounts> {
    return {
      challenges: this.table('challenge').size,
      attempts: this.table('attempt').size,
      checkIns: this.table('checkIn').size,
      categories: this.table('timedCategory').size + this.table('checkOffCategory').size,
    };
  }

  private table(kind: SyncRecordKind): Map<string, StoredRecord> {
    if (!this.byKind.has(kind)) {
      this.byKind.set(kind, new Map());
    }
    return this.byKind.get(kind)!;
  }
}

/** The "to send" list in memory, with the same version rule as DexieSyncOutbox. */
export class InMemorySyncOutbox implements SyncOutbox {
  readonly changes = new Map<string, PendingChange>();

  constructor(private readonly records: InMemorySyncRecordStore = new InMemorySyncRecordStore()) {}

  /** Test helper: notes a change, as a repository would. */
  add(kind: SyncRecordKind, recordId: string, changedAt: string, deleted = false): void {
    const key = pendingChangeKey(kind, recordId);
    const version = (this.changes.get(key)?.version ?? 0) + 1;
    this.changes.set(key, { key, kind, recordId, deleted, changedAt, version });
  }

  async findAll(): Promise<PendingChange[]> {
    return [...this.changes.values()];
  }

  async count(): Promise<number> {
    return this.changes.size;
  }

  async remove(changes: readonly PendingChange[]): Promise<void> {
    for (const change of changes) {
      if (this.changes.get(change.key)?.version === change.version) {
        this.changes.delete(change.key);
      }
    }
  }

  async addEverything(): Promise<number> {
    let added = 0;
    for (const [kind, table] of this.records.byKind) {
      for (const id of table.keys()) {
        this.add(kind, id, '2026-12-10T00:00:00.000Z');
        added++;
      }
    }
    return added;
  }
}

/**
 * A pretend Google Sheet. It keeps what was pushed, per email and key, and can be told
 * to fail the next calls, like a phone with no signal.
 */
export class FakeSyncGateway implements SyncGateway {
  readonly sheet = new Map<string, Map<string, OutgoingRecord>>();
  readonly pushes: OutgoingRecord[][] = [];
  failNextCalls = 0;
  /** Keys the sheet "loses", to test a partial confirm. */
  readonly ignoredKeys = new Set<string>();

  async hello(email: string): Promise<{ hasRows: boolean }> {
    this.failIfAsked();
    return { hasRows: (this.sheet.get(email)?.size ?? 0) > 0 };
  }

  async push(email: string, records: readonly OutgoingRecord[]): Promise<string[]> {
    this.failIfAsked();
    this.pushes.push([...records]);
    const rows = this.rowsOf(email);
    const accepted: string[] = [];
    for (const record of records) {
      const key = pendingChangeKey(record.kind, record.id);
      if (this.ignoredKeys.has(key)) {
        continue;
      }
      rows.set(key, record);
      accepted.push(key);
    }
    return accepted;
  }

  async pull(email: string): Promise<IncomingRecord[]> {
    this.failIfAsked();
    return [...this.rowsOf(email).values()].map((record) => ({
      kind: record.kind,
      id: record.id,
      deleted: record.deleted,
      changedAt: record.changedAt,
      data: record.data ?? null,
    }));
  }

  /** Test helper: a row that another phone saved earlier. */
  seed(email: string, record: OutgoingRecord): void {
    this.rowsOf(email).set(pendingChangeKey(record.kind, record.id), record);
  }

  private rowsOf(email: string): Map<string, OutgoingRecord> {
    if (!this.sheet.has(email)) {
      this.sheet.set(email, new Map());
    }
    return this.sheet.get(email)!;
  }

  private failIfAsked(): void {
    if (this.failNextCalls > 0) {
      this.failNextCalls--;
      throw new SyncError('NETWORK', 'No signal');
    }
  }
}
