import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { CHALLENGE_LENGTH_DAYS } from '../../domain';

/**
 * BR-31: the "Restart challenge" button at the bottom of Progress and its confirm pop-up.
 * It only asks; the page does the restart when `confirmed` fires.
 */
@Component({
  selector: 'app-restart-challenge',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button type="button" class="restart-button" (click)="isConfirming.set(true)">
      Restart challenge…
    </button>
    @if (errorMessage()) {
      <p class="error-text" role="alert">{{ errorMessage() }}</p>
    }

    @if (isConfirming()) {
      <div class="backdrop">
        <section
          class="card dialog"
          role="alertdialog"
          aria-labelledby="restart-title"
          aria-describedby="restart-text"
        >
          <h2 id="restart-title" class="dialog-title">Restart {{ name() }}?</h2>
          <p id="restart-text" class="muted">{{ explanation() }}</p>
          <div class="dialog-actions">
            <button type="button" class="button-quiet" (click)="isConfirming.set(false)">
              Cancel
            </button>
            <button type="button" class="button-primary" (click)="confirm()">Restart</button>
          </div>
        </section>
      </div>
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
    .backdrop {
      position: fixed;
      inset: 0;
      z-index: 10;
      display: grid;
      place-items: center;
      padding: 20px;
      background: rgb(0 0 0 / 60%);
    }
    .dialog {
      display: flex;
      flex-direction: column;
      gap: 12px;
      width: 100%;
      max-width: 360px;
    }
    .dialog-title {
      margin: 0;
      font-size: 20px;
    }
    .dialog-actions {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px;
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

  protected readonly explanation = computed(
    () =>
      `Day ${this.dayNumber()} of ${CHALLENGE_LENGTH_DAYS} ends now, a new Day 1 starts today. ` +
      'This run stays in History as restarted. Badges start again; your personal best stays.',
  );

  protected confirm(): void {
    this.isConfirming.set(false);
    this.confirmed.emit();
  }
}
