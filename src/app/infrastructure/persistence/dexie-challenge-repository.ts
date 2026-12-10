import { ChallengeRepository } from '../../application';
import { Challenge } from '../../domain';
import { DexieSyncOutbox } from './dexie-sync-outbox';
import { WallSquatDatabase } from './wall-squat-database';

/**
 * Stores challenges in IndexedDB on the phone.
 * Every save and delete is also put in the "to send" list for the Google Sheet (BR-38).
 */
export class DexieChallengeRepository implements ChallengeRepository {
  constructor(
    private readonly database: WallSquatDatabase,
    private readonly outbox = new DexieSyncOutbox(database),
  ) {}

  async findAllActive(): Promise<Challenge[]> {
    return this.database.challenges.where('status').equals('active').toArray();
  }

  async findById(id: string): Promise<Challenge | null> {
    return (await this.database.challenges.get(id)) ?? null;
  }

  async findAll(): Promise<Challenge[]> {
    return this.database.challenges.orderBy('startDate').reverse().toArray();
  }

  async save(challenge: Challenge): Promise<void> {
    await this.inTransaction(async () => {
      await this.database.challenges.put(challenge);
      await this.outbox.recordSaved('challenge', challenge.id);
    });
  }

  async delete(id: string): Promise<void> {
    await this.inTransaction(async () => {
      await this.database.challenges.delete(id);
      await this.outbox.recordDeleted('challenge', id);
    });
  }

  async deleteAll(): Promise<void> {
    await this.inTransaction(async () => {
      const ids = await this.database.challenges.toCollection().primaryKeys();
      await this.database.challenges.clear();
      await this.outbox.recordDeleted('challenge', ...ids);
    });
  }

  /** The record and its "to send" entry are written together, or not at all. */
  private inTransaction(work: () => Promise<void>): Promise<void> {
    return this.database.transaction(
      'rw',
      this.database.challenges,
      this.database.syncOutbox,
      work,
    );
  }
}
