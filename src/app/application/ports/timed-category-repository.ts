import { TimedCategory } from '../../domain';

/** Stores the categories the user added for timed challenges (BR-15). */
export interface TimedCategoryRepository {
  /** Every saved category, oldest first. */
  findAll(): Promise<TimedCategory[]>;
  findById(id: string): Promise<TimedCategory | null>;
  /** Adds a new category at the end, or replaces the one with the same id in its place. */
  save(category: TimedCategory): Promise<void>;
  delete(id: string): Promise<void>;
  deleteAll(): Promise<void>;
}
