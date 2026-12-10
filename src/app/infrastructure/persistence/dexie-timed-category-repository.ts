import { TimedCategoryRepository } from '../../application';
import { TimedCategory } from '../../domain';
import { DexieSyncOutbox } from './dexie-sync-outbox';
import { StoredTimedCategory, WallSquatDatabase } from './wall-squat-database';

/**
 * Stores the categories the user added for timed challenges (BR-15) in IndexedDB.
 * Every save and delete is also put in the "to send" list for the Google Sheet (BR-38).
 */
export class DexieTimedCategoryRepository implements TimedCategoryRepository {
  constructor(
    private readonly database: WallSquatDatabase,
    private readonly outbox = new DexieSyncOutbox(database),
  ) {}

  async findAll(): Promise<TimedCategory[]> {
    const stored = await this.database.timedCategories.orderBy('order').toArray();
    return stored.map(withoutOrder);
  }

  async findById(id: string): Promise<TimedCategory | null> {
    const stored = await this.database.timedCategories.get(id);
    return stored ? withoutOrder(stored) : null;
  }

  /** A new category goes to the end; an edited one keeps its place. */
  async save(category: TimedCategory): Promise<void> {
    const table = this.database.timedCategories;
    await this.inTransaction(async () => {
      const existing = await table.get(category.id);
      const order = existing?.order ?? (await table.count());
      await table.put({ ...category, order });
      await this.outbox.recordSaved('timedCategory', category.id);
    });
  }

  async delete(id: string): Promise<void> {
    await this.inTransaction(async () => {
      await this.database.timedCategories.delete(id);
      await this.outbox.recordDeleted('timedCategory', id);
    });
  }

  async deleteAll(): Promise<void> {
    await this.inTransaction(async () => {
      const ids = await this.database.timedCategories.toCollection().primaryKeys();
      await this.database.timedCategories.clear();
      await this.outbox.recordDeleted('timedCategory', ...ids);
    });
  }

  /** The record and its "to send" entry are written together, or not at all. */
  private inTransaction(work: () => Promise<void>): Promise<void> {
    return this.database.transaction(
      'rw',
      this.database.timedCategories,
      this.database.syncOutbox,
      work,
    );
  }
}

/** The order is only for sorting; the rest of the app never sees it. */
function withoutOrder({ id, name, tone }: StoredTimedCategory): TimedCategory {
  return { id, name, tone };
}
