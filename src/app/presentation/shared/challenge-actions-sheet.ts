import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { ConfirmDialog } from './confirm-dialog';
import { restartExplanation } from './restart-challenge';

/** What the sheet shows: the two choices, or the pop-up that asks about one of them. */
type Step = 'menu' | 'confirm-restart' | 'confirm-delete';

/**
 * BR-32: the menu that opens when a Today card is pressed for more than one second.
 * Restart challenge or Delete challenge, each asked about once more before it happens.
 * It only asks: the page does the work when `restart` or `delete` fires.
 */
@Component({
  selector: 'app-challenge-actions-sheet',
  imports: [ConfirmDialog],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @switch (step()) {
      @case ('menu') {
        <div class="backdrop" (click)="closed.emit()"></div>
        <section class="sheet" role="dialog" aria-labelledby="actions-title">
          <div class="grab" aria-hidden="true"></div>
          <h2 id="actions-title" class="sheet-title">{{ name() }}</h2>
          @if (errorMessage()) {
            <p class="error-text" role="alert">{{ errorMessage() }}</p>
          }
          <button
            type="button"
            class="sheet-row"
            aria-label="Restart challenge"
            (click)="step.set('confirm-restart')"
          >
            <span aria-hidden="true">↻</span> Restart challenge
          </button>
          <button
            type="button"
            class="sheet-row is-danger"
            aria-label="Delete challenge"
            (click)="step.set('confirm-delete')"
          >
            <span aria-hidden="true">🗑</span> Delete challenge
          </button>
          <button type="button" class="button-quiet" (click)="closed.emit()">Cancel</button>
        </section>
      }
      @case ('confirm-restart') {
        <app-confirm-dialog
          [title]="'Restart ' + name() + '?'"
          [message]="restartMessage()"
          confirmLabel="Restart"
          (confirmed)="choose('restart')"
          (cancelled)="step.set('menu')"
        />
      }
      @case ('confirm-delete') {
        <app-confirm-dialog
          [title]="'Delete ' + name() + '?'"
          [message]="deleteMessage()"
          confirmLabel="Delete"
          (confirmed)="choose('delete')"
          (cancelled)="step.set('menu')"
        />
      }
    }
  `,
  styles: `
    .backdrop {
      position: fixed;
      inset: 0;
      z-index: 20;
      background: rgb(20 16 22 / 40%);
    }
    .sheet {
      position: fixed;
      right: 0;
      bottom: 0;
      left: 0;
      z-index: 21;
      display: flex;
      flex-direction: column;
      gap: 10px;
      padding: 12px 20px calc(20px + env(safe-area-inset-bottom, 0px));
      border-radius: 26px 26px 0 0;
      background: var(--color-surface);
      box-shadow: 0 -8px 24px rgb(0 0 0 / 18%);
    }
    .grab {
      width: 40px;
      height: 5px;
      margin: 0 auto;
      border-radius: 3px;
      background: var(--color-border);
    }
    .sheet-title {
      margin: 0;
      font-size: 20px;
    }
    .sheet-row {
      display: flex;
      align-items: center;
      gap: 12px;
      min-height: 52px;
      padding: 0 16px;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-button);
      background: transparent;
      color: var(--color-text-primary);
      font: inherit;
      font-weight: 700;
      text-align: left;
      cursor: pointer;
    }
    .sheet-row.is-danger {
      color: var(--color-accent-text);
    }
  `,
})
export class ChallengeActionsSheet {
  /** The challenge's name, such as "Wall Squat". */
  readonly name = input.required<string>();
  /** Today's challenge day, 1 to 30. */
  readonly dayNumber = input.required<number>();
  /** Shown in the menu when the last restart or delete failed. */
  readonly errorMessage = input('');

  /** The user confirmed Restart. */
  readonly restart = output<void>();
  /** The user confirmed Delete. */
  readonly delete = output<void>();
  /** The user closed the menu without doing anything. */
  readonly closed = output<void>();

  protected readonly step = signal<Step>('menu');
  protected readonly restartMessage = computed(() => restartExplanation(this.dayNumber()));
  protected readonly deleteMessage = computed(
    () =>
      `This removes ${this.name()} and all its history: every day, time and note in it. ` +
      "This can't be undone.",
  );

  protected choose(action: 'restart' | 'delete'): void {
    // Back to the menu, so an error can show there if the work fails.
    this.step.set('menu');
    if (action === 'restart') {
      this.restart.emit();
    } else {
      this.delete.emit();
    }
  }
}
