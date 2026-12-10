import { AttemptRepository } from '../../application';
import { Attempt } from '../../domain';
import { DexieSyncOutbox } from './dexie-sync-outbox';
import { WallSquatDatabase } from './wall-squat-database';

/**
 * Stores attempts in IndexedDB on the phone.
 * Every save and delete is also put in the "to send" list for the Google Sheet (BR-38).
 */
export class DexieAttemptRepository implements AttemptRepository {
  constructor(
    private readonly database: WallSquatDatabase,
    private readonly outbox = new DexieSyncOutbox(database),
  ) {}

  async findByChallenge(challengeId: string): Promise<Attempt[]> {
    return this.database.attempts.where('challengeId').equals(challengeId).toArray();
  }

  async findAll(): Promise<Attempt[]> {
    return this.database.attempts.toArray();
  }

  async findById(id: string): Promise<Attempt | null> {
    return (await this.database.attempts.get(id)) ?? null;
  }

  async save(attempt: Attempt): Promise<void> {
    await this.inTransaction(async () => {
      await this.database.attempts.put(attempt);
      await this.outbox.recordSaved('attempt', attempt.id);
    });
  }

  async delete(id: string): Promise<void> {
    await this.inTransaction(async () => {
      await this.database.attempts.delete(id);
      await this.outbox.recordDeleted('attempt', id);
    });
  }

  async deleteByChallenge(challengeId: string): Promise<void> {
    await this.inTransaction(async () => {
      const ids = await this.database.attempts
        .where('challengeId')
        .equals(challengeId)
        .primaryKeys();
      await this.database.attempts.bulkDelete(ids);
      await this.outbox.recordDeleted('attempt', ...ids);
    });
  }

  async deleteAll(): Promise<void> {
    await this.inTransaction(async () => {
      const ids = await this.database.attempts.toCollection().primaryKeys();
      await this.database.attempts.clear();
      await this.outbox.recordDeleted('attempt', ...ids);
    });
  }

  /** The record and its "to send" entry are written together, or not at all. */
  private inTransaction(work: () => Promise<void>): Promise<void> {
    return this.database.transaction('rw', this.database.attempts, this.database.syncOutbox, work);
  }
}
