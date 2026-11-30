import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { CHALLENGE_LENGTH_DAYS } from '../../domain';
import { ConfirmDialog } from './confirm-dialog';

/**
 * BR-31: the "Restart challenge" button at the bottom of Progress and its confirm pop-up.
 * It only asks; the page does the restart when `confirmed` fires.
 */
@Component({
  selector: 'app-restart-challenge',
  imports: [ConfirmDialog],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button type="button" class="restart-button" (click)="isConfirming.set(true)">
      Restart challenge…
    </button>
    @if (errorMessage()) {
      <p class="error-text" role="alert">{{ errorMessage() }}</p>
    }

    @if (isConfirming()) {
      <app-confirm-dialog
        [title]="'Restart ' + name() + '?'"
        [message]="explanation()"
        confirmLabel="Restart"
        (confirmed)="confirm()"
        (cancelled)="isConfirming.set(false)"
      />
    }
  `,
  styles: `
    .restart-button {
      width: 100%;
      min-height: 44px;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-button);
      background: transparent;
      color: var(--color-accent-text);
      font: inherit;
      font-weight: 600;
    }
  `,
})
export class RestartChallenge {
  /** The challenge's name, such as "Wall Squat". */
  readonly name = input.required<string>();
  /** Today's challenge day, 1 to 30. */
  readonly dayNumber = input.required<number>();
  /** Shown under the button when the restart failed. */
  readonly errorMessage = input('');

  /** Fires when the user taps Restart in the pop-up. */
  readonly confirmed = output<void>();

  protected readonly isConfirming = signal(false);

  protected readonly explanation = computed(() => restartExplanation(this.dayNumber()));

  protected confirm(): void {
    this.isConfirming.set(false);
    this.confirmed.emit();
  }
}

/** BR-31: what a restart does, said in the confirm pop-up on Progress and on Today. */
export function restartExplanation(dayNumber: number): string {
  return (
    `Day ${dayNumber} of ${CHALLENGE_LENGTH_DAYS} ends now, a new Day 1 starts today. ` +
    'This run stays in History as restarted. Badges start again; your personal best stays.'
  );
}
