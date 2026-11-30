import {
  assertTimedCategoryNameIsFree,
  DomainError,
  editTimedCategory,
  TimedCategory,
  TimedCategoryFields,
} from '../../domain';
import { ChallengeRepository, TimedCategoryRepository } from '../ports';
import { findTimedChallengesInCategory } from './find-timed-challenges-in-category';

/**
 * BR-34: changes the name or colour of a timed category of the user's own.
 * A timed challenge is named after its category, so a new name is given to every challenge
 * of the category too, running or finished. That keeps them together in the picker, on
 * Progress and in the personal best (BR-17).
 */
export class EditTimedCategoryUseCase {
  constructor(
    private readonly categories: TimedCategoryRepository,
    private readonly challenges: ChallengeRepository,
  ) {}

  async execute(id: string, fields: TimedCategoryFields): Promise<TimedCategory> {
    const existing = await this.categories.findById(id);
    if (existing === null) {
      throw new DomainError('This category no longer exists.');
    }
    const edited = editTimedCategory(existing, fields);
    assertTimedCategoryNameIsFree(edited.name, await this.categories.findAll(), id);

    const inCategory = await findTimedChallengesInCategory(this.challenges, existing.name);
    for (const challenge of inCategory) {
      await this.challenges.save({ ...challenge, name: edited.name });
    }
    await this.categories.save(edited);
    return edited;
  }
}
