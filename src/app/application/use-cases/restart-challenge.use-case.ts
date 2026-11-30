import { Challenge, DomainError, restartChallenge } from '../../domain';
import { ChallengeRepository, Clock, IdGenerator } from '../ports';

/**
 * BR-31: Progress > Restart challenge. Ends one running challenge (it stays in history
 * as restarted, with its attempts or check-ins) and starts it again at day 1 today.
 * Other challenges running beside it are not touched.
 */
export class RestartChallengeUseCase {
  constructor(
    private readonly challenges: ChallengeRepository,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  /** Returns the new run, so the screen can show it. */
  async execute(challengeId: string): Promise<Challenge> {
    const challenge = await this.challenges.findById(challengeId);
    if (challenge === null) {
      throw new DomainError('That challenge no longer exists.');
    }
    const { endedRun, newRun } = restartChallenge(challenge, this.clock.today(), this.ids.newId());

    // The old run is ended first, so there is never a moment with two runs of one category.
    await this.challenges.save(endedRun);
    await this.challenges.save(newRun);
    return newRun;
  }
}
