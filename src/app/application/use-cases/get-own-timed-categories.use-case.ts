import { TimedCategory } from '../../domain';
import { ChallengeRepository, TimedCategoryRepository } from '../ports';
import { findTimedChallengesInCategory } from './find-timed-challenges-in-category';

/** A timed category of the user's own, as Settings > My categories lists it. */
export interface TimedCategoryOption {
  readonly category: TimedCategory;
  /** BR-35: a category used by any challenge, running or finished, cannot be deleted. */
  readonly isInUse: boolean;
}

/** BR-34: the timed categories the user added, in the order they were added. */
export class GetOwnTimedCategoriesUseCase {
  constructor(
    private readonly categories: TimedCategoryRepository,
    private readonly challenges: ChallengeRepository,
  ) {}

  async execute(): Promise<TimedCategoryOption[]> {
    const categories = await this.categories.findAll();
    return Promise.all(
      categories.map(async (category) => ({
        category,
        isInUse: (await findTimedChallengesInCategory(this.challenges, category.name)).length > 0,
      })),
    );
  }
}
