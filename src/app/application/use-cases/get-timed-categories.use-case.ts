import { TimedCategoryChoice, timedCategoryChoices } from '../../domain';
import { TimedCategoryRepository } from '../ports';

/** BR-15, BR-33: the categories New challenge offers, with their colours, Wall Squat first. */
export class GetTimedCategoriesUseCase {
  constructor(private readonly categories: TimedCategoryRepository) {}

  async execute(): Promise<TimedCategoryChoice[]> {
    return timedCategoryChoices(await this.categories.findAll());
  }
}
