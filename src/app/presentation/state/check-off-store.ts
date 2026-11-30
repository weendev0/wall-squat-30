import { computed, inject, Injectable, signal } from '@angular/core';
import {
  CheckInInput,
  CheckInUseCase,
  CheckOffOverview,
  GetCheckOffOverviewsUseCase,
  MarkCelebrationShownUseCase,
  DeleteChallengeUseCase,
  RestartChallengeUseCase,
  StartCheckOffChallengeInput,
  StartCheckOffChallengeUseCase,
  UndoCheckInUseCase,
} from '../../application';
import { CheckOffChallenge } from '../../domain';
import { BadgeNoticeStore } from './badge-notice-store';

/**
 * The screens' single source of truth for Reading, Course and Study challenges.
 * Works like ChallengeStore: every change goes through a use case, then reloads.
 */
@Injectable({ providedIn: 'root' })
export class CheckOffStore {
  private readonly getOverviews = inject(GetCheckOffOverviewsUseCase);
  private readonly startUseCase = inject(StartCheckOffChallengeUseCase);
  private readonly checkInUseCase = inject(CheckInUseCase);
  private readonly undoUseCase = inject(UndoCheckInUseCase);
  private readonly markCelebrationShownUseCase = inject(MarkCelebrationShownUseCase);
  private readonly restartUseCase = inject(RestartChallengeUseCase);
  private readonly deleteUseCase = inject(DeleteChallengeUseCase);
  private readonly badgeNotices = inject(BadgeNoticeStore);

  private readonly overviewsState = signal<readonly CheckOffOverview[]>([]);

  /** Every check-off challenge: running ones first, then finished ones. */
  readonly overviews = this.overviewsState.asReadonly();

  /** BR-13: the challenges still running, shown on Today. */
  readonly active = computed(() =>
    this.overviewsState().filter((overview) => overview.challenge.status === 'active'),
  );

  /** BR-18: a just-finished challenge whose celebration has not been shown yet. */
  readonly awaitingCelebration = computed(
    () => this.overviewsState().find((overview) => overview.needsCelebration) ?? null,
  );

  async load(): Promise<readonly CheckOffOverview[]> {
    const overviews = await this.getOverviews.execute();
    this.overviewsState.set(overviews);
    return overviews;
  }

  find(challengeId: string): CheckOffOverview | null {
    return this.overviewsState().find((overview) => overview.challenge.id === challengeId) ?? null;
  }

  async start(input: StartCheckOffChallengeInput): Promise<CheckOffChallenge> {
    const challenge = await this.startUseCase.execute(input);
    await this.load();
    return challenge;
  }

  /** Saves a check-in; BR-29 shows the badge pop-up when it earns a badge. */
  async checkIn(input: CheckInInput): Promise<void> {
    const daysBefore = await this.daysCompleteOf(input.challengeId);
    await this.checkInUseCase.execute(input);
    await this.load();
    const overview = this.find(input.challengeId);
    if (overview !== null) {
      this.badgeNotices.announce(
        overview.challenge.name,
        daysBefore,
        overview.progress.daysComplete,
      );
    }
  }

  async undoCheckIn(challengeId: string, dayNumber: number): Promise<void> {
    await this.undoUseCase.execute(challengeId, dayNumber);
    await this.load();
  }

  /** BR-31: starts the challenge again at day 1 today. Returns the id of the new run. */
  async restart(challengeId: string): Promise<string> {
    const newRun = await this.restartUseCase.execute(challengeId);
    await this.load();
    return newRun.id;
  }

  /** BR-32: removes the challenge and everything recorded in it. */
  async delete(challengeId: string): Promise<void> {
    await this.deleteUseCase.execute(challengeId);
    await this.load();
  }

  async markCelebrationShown(challengeId: string): Promise<void> {
    await this.markCelebrationShownUseCase.execute(challengeId);
    await this.load();
  }

  /** Days done so far, loading first if the screens have not loaded the challenge yet. */
  private async daysCompleteOf(challengeId: string): Promise<number> {
    if (this.find(challengeId) === null) {
      await this.load();
    }
    return this.find(challengeId)?.progress.daysComplete ?? 0;
  }
}
