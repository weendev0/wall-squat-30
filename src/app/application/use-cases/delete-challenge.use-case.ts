import { DomainError } from '../../domain';
import { AttemptRepository, ChallengeRepository, CheckInRepository } from '../ports';

/**
 * BR-32: Today > press and hold a card > Delete challenge. Removes the challenge and
 * everything recorded in it (attempts or check-ins), so it is gone from Today, Progress
 * and History. Other challenges, and earlier runs of the same category, are not touched.
 * This cannot be undone; the screen asks first.
 */
export class DeleteChallengeUseCase {
  constructor(
    private readonly challenges: ChallengeRepository,
    private readonly attempts: AttemptRepository,
    private readonly checkIns: CheckInRepository,
  ) {}

  async execute(challengeId: string): Promise<void> {
    const challenge = await this.challenges.findById(challengeId);
    if (challenge === null) {
      throw new DomainError('That challenge no longer exists.');
    }
    // The records go first, so a failure never leaves records without their challenge.
    await this.attempts.deleteByChallenge(challengeId);
    await this.checkIns.deleteByChallenge(challengeId);
    await this.challenges.delete(challengeId);
  }
}
