import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

let nextDialogId = 0;

/**
 * A pop-up that asks before something big happens, such as a restart or a delete.
 * It only asks: the parent does the work when `confirmed` fires.
 */
@Component({
  selector: 'app-confirm-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="backdrop">
      <section
        class="card dialog"
        role="alertdialog"
        [attr.aria-labelledby]="id + '-title'"
        [attr.aria-describedby]="id + '-text'"
      >
        <h2 [id]="id + '-title'" class="dialog-title">{{ title() }}</h2>
        <p [id]="id + '-text'" class="muted">{{ message() }}</p>
        <div class="dialog-actions">
          <button type="button" class="button-quiet" (click)="cancelled.emit()">Cancel</button>
          <button type="button" class="button-primary" (click)="confirmed.emit()">
            {{ confirmLabel() }}
          </button>
        </div>
      </section>
    </div>
  `,
  styles: `
    .backdrop {
      position: fixed;
      inset: 0;
      z-index: 30;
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
export class ConfirmDialog {
  /** For example "Delete Wall Squat?". */
  readonly title = input.required<string>();
  /** What will happen, in one or two sentences. */
  readonly message = input.required<string>();
  /** The button that goes ahead, such as "Restart" or "Delete". */
  readonly confirmLabel = input.required<string>();
  readonly confirmed = output<void>();
  readonly cancelled = output<void>();

  /** Keeps the title and text ids apart when two dialogs are on one page. */
  protected readonly id = `confirm-${nextDialogId++}`;
}
