import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core';
import {
  DEFAULT_TARGET_INCREASE,
  formatDuration,
  MAX_TARGET_INCREASE_EVERY_DAYS,
  MAX_TARGET_INCREASE_STEP_SECONDS,
  MAX_TARGET_SECONDS,
  TargetIncrease,
  targetForDay,
  CHALLENGE_LENGTH_DAYS,
} from '../../../domain';
import { DurationFields } from '../../shared/duration-fields';

/** A first guess for the cap when the user turns it on: one minute above the start. */
const DEFAULT_MAX_ABOVE_START_SECONDS = 60;

/**
 * BR-28: the "Increase target over time" part of New challenge (timed only).
 * Off by default. When on, the user picks how many seconds to add and how often,
 * and can set a maximum. `increase` is null while the switch is off.
 */
@Component({
  selector: 'app-target-increase-fields',
  imports: [DurationFields],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './target-increase-fields.html',
  styleUrl: './target-increase-fields.scss',
})
export class TargetIncreaseFields {
  /** The day 1 target picked above, used for the preview and the default cap. */
  readonly startingTargetSeconds = input.required<number>();
  readonly increase = model<TargetIncrease | null>(null);

  /** "Starts at 1:00 and reaches 1:20 by day 30." */
  protected readonly summary = computed(() => {
    const start = this.startingTargetSeconds();
    const lastDay = targetForDay(start, this.increase(), CHALLENGE_LENGTH_DAYS);
    return `Starts at ${formatDuration(start)} and reaches ${formatDuration(lastDay)} by day ${CHALLENGE_LENGTH_DAYS}.`;
  });

  protected setOn(isOn: boolean): void {
    this.increase.set(isOn ? DEFAULT_TARGET_INCREASE : null);
  }

  protected changeStep(deltaSeconds: number): void {
    this.update((rise) => ({
      ...rise,
      stepSeconds: clamp(rise.stepSeconds + deltaSeconds, 1, MAX_TARGET_INCREASE_STEP_SECONDS),
    }));
  }

  protected changeEveryDays(deltaDays: number): void {
    this.update((rise) => ({
      ...rise,
      everyDays: clamp(rise.everyDays + deltaDays, 1, MAX_TARGET_INCREASE_EVERY_DAYS),
    }));
  }

  protected setHasMax(hasMax: boolean): void {
    const defaultMax = this.startingTargetSeconds() + DEFAULT_MAX_ABOVE_START_SECONDS;
    this.update((rise) => ({
      ...rise,
      maxSeconds: hasMax ? Math.min(defaultMax, MAX_TARGET_SECONDS) : null,
    }));
  }

  /** The cap stays above the starting target and within the app's maximum. */
  protected setMax(seconds: number): void {
    const wholeSeconds = Number.isFinite(seconds) ? Math.round(seconds) : MAX_TARGET_SECONDS;
    const lowest = this.startingTargetSeconds() + 1;
    this.update((rise) => ({
      ...rise,
      maxSeconds: clamp(wholeSeconds, lowest, MAX_TARGET_SECONDS),
    }));
  }

  private update(change: (rise: TargetIncrease) => TargetIncrease): void {
    const current = this.increase();
    if (current !== null) {
      this.increase.set(change(current));
    }
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
