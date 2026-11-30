import { DomainError } from '../../domain';
import { ChallengeRepository, TimedCategoryRepository } from '../ports';
import { findTimedChallengesInCategory } from './find-timed-challenges-in-category';

/** BR-35: deletes a timed category of the user's own, but only when no challenge uses it. */
export class DeleteTimedCategoryUseCase {
  constructor(
    private readonly categories: TimedCategoryRepository,
    private readonly challenges: ChallengeRepository,
  ) {}

  async execute(id: string): Promise<void> {
    const category = await this.categories.findById(id);
    if (category === null) {
      return;
    }
    const inCategory = await findTimedChallengesInCategory(this.challenges, category.name);
    if (inCategory.length > 0) {
      throw new DomainError('A challenge uses this category, so it stays to keep your history.');
    }
    await this.categories.delete(id);
  }
}
