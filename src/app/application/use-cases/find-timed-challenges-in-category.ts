import { isSameCategoryName, isTimedChallenge, TimedChallenge } from '../../domain';
import { ChallengeRepository } from '../ports';

/**
 * Every timed challenge of a category, running or finished.
 * A timed challenge is named after its category, so they are found by name.
 */
export async function findTimedChallengesInCategory(
  challenges: ChallengeRepository,
  categoryName: string,
): Promise<TimedChallenge[]> {
  const all = (await challenges.findAll()).filter(isTimedChallenge);
  return all.filter((challenge) => isSameCategoryName(challenge.name, categoryName));
}
