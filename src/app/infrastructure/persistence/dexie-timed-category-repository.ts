import { TimedCategoryRepository } from '../../application';
import { TimedCategory } from '../../domain';
import { StoredTimedCategory, WallSquatDatabase } from './wall-squat-database';

/** Stores the categories the user added for timed challenges (BR-15) in IndexedDB. */
export class DexieTimedCategoryRepository implements TimedCategoryRepository {
  constructor(private readonly database: WallSquatDatabase) {}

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
    await this.database.transaction('rw', table, async () => {
      const existing = await table.get(category.id);
      const order = existing?.order ?? (await table.count());
      await table.put({ ...category, order });
    });
  }

  async delete(id: string): Promise<void> {
    await this.database.timedCategories.delete(id);
  }

  async deleteAll(): Promise<void> {
    await this.database.timedCategories.clear();
  }
}

/** The order is only for sorting; the rest of the app never sees it. */
function withoutOrder({ id, name, tone }: StoredTimedCategory): TimedCategory {
  return { id, name, tone };
}
