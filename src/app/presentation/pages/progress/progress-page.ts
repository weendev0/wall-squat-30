import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import {
  CHALLENGE_LENGTH_DAYS,
  DayResult,
  DayStatus,
  describeTargetIncrease,
  DomainError,
  formatDuration,
} from '../../../domain';
import { BadgeShelf } from '../../shared/badge-shelf';
import { DurationPipe } from '../../shared/duration.pipe';
import { RestartChallenge } from '../../shared/restart-challenge';
import { nextRaiseLabel } from '../../shared/target-label';
import { shortDateLabel } from '../../shared/date-label';
import { ChallengeTabs, selectedChallenge } from '../../shared/challenge-tabs';
import { ChallengeStore, todayResult } from '../../state/challenge-store';
import { CheckOffStore } from '../../state/check-off-store';
import { CheckOffProgress } from './check-off-progress';

/** One square of the 30-day grid, ready to show. */
interface DayCell {
  readonly dayNumber: number;
  readonly status: DayStatus;
  /** '1:05', 'missed' or '' for days still to come. */
  readonly caption: string;
  readonly isToday: boolean;
  /** BR-07: the target was only reached by a later make-up. */
  readonly isMadeUp: boolean;
  /** BR-08: at least one attempt was typed in by hand. */
  readonly hasManualAttempt: boolean;
  /** Read out by VoiceOver, e.g. "Day 4, missed". */
  readonly accessibleLabel: string;
}

/** A past day that can still be made up (BR-07), shown under the grid. */
interface MakeUpSuggestion {
  readonly dayNumber: number;
  readonly reason: string;
}

/** BR-31: the running challenge the Restart button applies to. */
interface RestartTarget {
  readonly id: string;
  readonly kind: 'timed' | 'checkoff';
  readonly name: string;
  readonly dayNumber: number;
}

/**
 * Screens 4 and 15: the 30-day grid with today's result, the totals and the next make-up.
 * Tabs at the top switch between challenges; a check-off challenge shows CheckOffProgress.
 * BR-31: Restart challenge at the bottom starts the selected challenge again at day 1.
 */
@Component({
  selector: 'app-progress-page',
  imports: [
    BadgeShelf,
    ChallengeTabs,
    CheckOffProgress,
    DurationPipe,
    RestartChallenge,
    RouterLink,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './progress-page.html',
  styleUrl: './progress-page.scss',
})
export class ProgressPage {
  private readonly store = inject(ChallengeStore);
  private readonly checkOffStore = inject(CheckOffStore);
  private readonly router = inject(Router);

  /** From ?challenge=<id>, set by the tabs. */
  readonly challenge = input<string>();

  protected readonly checkOffs = this.checkOffStore.active;
  protected readonly selected = selectedChallenge(
    this.challenge,
    this.store.active,
    this.checkOffs,
  );

  protected readonly challengeLength = CHALLENGE_LENGTH_DAYS;
  /** The selected timed challenge; check-off challenges show CheckOffProgress instead. */
  protected readonly overview = this.selected.timed;
  protected readonly today = computed(() => {
    const overview = this.overview();
    return overview ? todayResult(overview) : null;
  });

  /** BR-28: the target of today, or of day 1 once the challenge has ended. */
  protected readonly targetSeconds = computed(() => {
    const overview = this.overview();
    return this.today()?.targetSeconds ?? overview?.challenge.targetSeconds ?? 0;
  });

  /** BR-28: the legend says "target" when the target changes over the days, else e.g. "1:00". */
  protected readonly targetLegend = computed(() =>
    this.overview()?.challenge.targetIncrease ? 'target' : formatDuration(this.targetSeconds()),
  );

  /** BR-28: "Target rises +5s every 7 days · rises to 1:10 on day 15", or '' for a fixed target. */
  protected readonly targetPlan = computed(() => {
    const overview = this.overview();
    const increase = overview?.challenge.targetIncrease ?? null;
    if (!overview || increase === null) {
      return '';
    }
    const plan = `Today's target ${formatDuration(this.targetSeconds())}, ${describeTargetIncrease(increase)}`;
    const nextRaise =
      overview.todayDayNumber === null
        ? ''
        : nextRaiseLabel(overview.challenge, overview.todayDayNumber);
    return nextRaise ? `${plan}. Next it ${nextRaise}.` : `${plan}.`;
  });

  protected readonly startedLabel = computed(() => {
    const startDate = this.overview()?.challenge.startDate;
    return startDate ? shortDateLabel(startDate) : '';
  });

  protected readonly daysToGo = computed(
    () => CHALLENGE_LENGTH_DAYS - (this.overview()?.progress.daysComplete ?? 0),
  );

  protected readonly completedShare = computed(
    () => (this.overview()?.progress.daysComplete ?? 0) / CHALLENGE_LENGTH_DAYS,
  );

  protected readonly shortDayCount = computed(() => this.countPastDays('under-target'));
  protected readonly missedDayCount = computed(() => this.countPastDays('missed'));

  protected readonly cells = computed<DayCell[]>(() => {
    const overview = this.overview();
    if (!overview) {
      return [];
    }
    return overview.days.map((day) => toCell(day, overview.todayDayNumber));
  });

  /** The earliest past day that is not done yet, so the user can fill it in. */
  protected readonly makeUp = computed<MakeUpSuggestion | null>(() => {
    const overview = this.overview();
    const dayNumber = overview?.progress.daysToMakeUp[0];
    if (!overview || dayNumber === undefined || overview.todayDayNumber === null) {
      return null; // nothing to make up, or the challenge has ended
    }
    const day = overview.days[dayNumber - 1];
    const reason =
      day.status === 'missed'
        ? `Day ${dayNumber} was missed`
        : `Day ${dayNumber} was under target (${formatDuration(day.bestSeconds ?? 0)})`;
    return { dayNumber, reason };
  });

  /** BR-31: the selected challenge while it is still running, or null. */
  protected readonly restartTarget = computed<RestartTarget | null>(() => {
    const timed = this.selected.timed();
    const checkOff = this.selected.checkOff();
    const overview = timed ?? checkOff;
    if (overview === null || overview.todayDayNumber === null) {
      return null;
    }
    return {
      id: overview.challenge.id,
      kind: timed !== null ? 'timed' : 'checkoff',
      name: overview.challenge.name,
      dayNumber: overview.todayDayNumber,
    };
  });

  protected readonly restartError = signal('');

  /** BR-31: restarts the challenge, then shows the new run's day 1. */
  protected async restart(target: RestartTarget): Promise<void> {
    this.restartError.set('');
    try {
      const store = target.kind === 'timed' ? this.store : this.checkOffStore;
      const newRunId = await store.restart(target.id);
      await this.router.navigate(['/progress'], { queryParams: { challenge: newRunId } });
    } catch (error) {
      this.restartError.set(
        error instanceof DomainError ? error.message : 'Could not restart. Try again.',
      );
    }
  }

  private countPastDays(status: DayStatus): number {
    const overview = this.overview();
    if (!overview) {
      return 0;
    }
    return overview.progress.daysToMakeUp.filter(
      (dayNumber) => overview.days[dayNumber - 1].status === status,
    ).length;
  }
}

function toCell(day: DayResult, todayDayNumber: number | null): DayCell {
  const caption =
    day.bestSeconds !== null
      ? formatDuration(day.bestSeconds)
      : day.status === 'missed'
        ? 'missed'
        : '';
  return {
    dayNumber: day.dayNumber,
    status: day.status,
    caption,
    isToday: day.dayNumber === todayDayNumber,
    isMadeUp: day.completedByMakeUp,
    hasManualAttempt: day.hasManualAttempt,
    accessibleLabel: `Day ${day.dayNumber}, ${caption || day.status}${day.completedByMakeUp ? ', made up' : ''}`,
  };
}
