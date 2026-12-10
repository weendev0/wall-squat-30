import { CheckOffCategoryRepository } from '../../application';
import { CustomCheckOffCategory } from '../../domain';
import { DexieSyncOutbox } from './dexie-sync-outbox';
import { StoredCheckOffCategory, WallSquatDatabase } from './wall-squat-database';

/**
 * Stores the user's own daily check-off categories (BR-21) in IndexedDB.
 * Every save and delete is also put in the "to send" list for the Google Sheet (BR-38).
 */
export class DexieCheckOffCategoryRepository implements CheckOffCategoryRepository {
  constructor(
    private readonly database: WallSquatDatabase,
    private readonly outbox = new DexieSyncOutbox(database),
  ) {}

  async findAll(): Promise<CustomCheckOffCategory[]> {
    const stored = await this.database.checkOffCategories.orderBy('order').toArray();
    return stored.map(withoutOrder);
  }

  async findById(id: string): Promise<CustomCheckOffCategory | null> {
    const stored = await this.database.checkOffCategories.get(id);
    return stored ? withoutOrder(stored) : null;
  }

  /** A new category goes to the end; an edited one keeps its place. */
  async save(category: CustomCheckOffCategory): Promise<void> {
    const table = this.database.checkOffCategories;
    await this.inTransaction(async () => {
      const existing = await table.get(category.id);
      const order = existing?.order ?? (await table.count());
      await table.put({ ...category, order });
      await this.outbox.recordSaved('checkOffCategory', category.id);
    });
  }

  async delete(id: string): Promise<void> {
    await this.inTransaction(async () => {
      await this.database.checkOffCategories.delete(id);
      await this.outbox.recordDeleted('checkOffCategory', id);
    });
  }

  async deleteAll(): Promise<void> {
    await this.inTransaction(async () => {
      const ids = await this.database.checkOffCategories.toCollection().primaryKeys();
      await this.database.checkOffCategories.clear();
      await this.outbox.recordDeleted('checkOffCategory', ...ids);
    });
  }

  /** The record and its "to send" entry are written together, or not at all. */
  private inTransaction(work: () => Promise<void>): Promise<void> {
    return this.database.transaction(
      'rw',
      this.database.checkOffCategories,
      this.database.syncOutbox,
      work,
    );
  }
}

/** The order is only for sorting; the rest of the app never sees it. */
function withoutOrder({
  order: _order,
  ...category
}: StoredCheckOffCategory): CustomCheckOffCategory {
  return category;
}
