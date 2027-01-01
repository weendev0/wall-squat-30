import { CheckInRepository } from '../../application';
import { CheckIn } from '../../domain';
import { DexieSyncOutbox } from './dexie-sync-outbox';
import { WallSquatDatabase } from './wall-squat-database';

/**
 * Stores the daily Done of check-off challenges in IndexedDB on the phone.
 * Every save and delete is also put in the "to send" list for the Google Sheet (BR-38).
 */
export class DexieCheckInRepository implements CheckInRepository {
  constructor(
    private readonly database: WallSquatDatabase,
    private readonly outbox = new DexieSyncOutbox(database),
  ) {}

  async findByChallenge(challengeId: string): Promise<CheckIn[]> {
    return this.database.checkIns.where('challengeId').equals(challengeId).toArray();
  }

  async findByDay(challengeId: string, dayNumber: number): Promise<CheckIn | null> {
    const checkIn = await this.database.checkIns
      .where('[challengeId+dayNumber]')
      .equals([challengeId, dayNumber])
      .first();
    return checkIn ?? null;
  }

  async findAll(): Promise<CheckIn[]> {
    return this.database.checkIns.toArray();
  }

  async save(checkIn: CheckIn): Promise<void> {
    await this.inTransaction(async () => {
      await this.database.checkIns.put(checkIn);
      await this.outbox.recordSaved('checkIn', checkIn.id);
    });
  }

  async delete(id: string): Promise<void> {
    await this.inTransaction(async () => {
      await this.database.checkIns.delete(id);
      await this.outbox.recordDeleted('checkIn', id);
    });
  }

  async deleteByChallenge(challengeId: string): Promise<void> {
    await this.inTransaction(async () => {
      const ids = await this.database.checkIns
        .where('challengeId')
        .equals(challengeId)
        .primaryKeys();
      await this.database.checkIns.bulkDelete(ids);
      await this.outbox.recordDeleted('checkIn', ...ids);
    });
  }

  async deleteAll(): Promise<void> {
    await this.inTransaction(async () => {
      const ids = await this.database.checkIns.toCollection().primaryKeys();
      await this.database.checkIns.clear();
      await this.outbox.recordDeleted('checkIn', ...ids);
    });
  }

  /** The record and its "to send" entry are written together, or not at all. */
  private inTransaction(work: () => Promise<void>): Promise<void> {
    return this.database.transaction('rw', this.database.checkIns, this.database.syncOutbox, work);
  }
}
