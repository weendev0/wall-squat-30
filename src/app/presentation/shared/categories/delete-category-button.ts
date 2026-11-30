import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';

/**
 * BR-24, BR-35: the delete step at the bottom of a category sheet.
 * Delete asks once more before it happens. A category a challenge uses cannot be deleted,
 * so it shows why instead.
 */
@Component({
  selector: 'app-delete-category-button',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (!canDelete()) {
      <p class="muted small">A challenge uses this category, so it stays to keep your history.</p>
    } @else if (isAsking()) {
      <div class="confirm" role="group" aria-label="Confirm delete">
        <p class="question">Delete {{ name() }}? This cannot be undone.</p>
        <div class="choices">
          <button type="button" class="button-quiet" (click)="isAsking.set(false)">Keep</button>
          <button
            type="button"
            class="button-quiet delete"
            [disabled]="disabled()"
            (click)="confirmed.emit()"
          >
            Yes, delete
          </button>
        </div>
      </div>
    } @else {
      <button
        type="button"
        class="button-quiet delete"
        [disabled]="disabled()"
        (click)="isAsking.set(true)"
      >
        Delete category
      </button>
    }
  `,
  styles: `
    :host {
      display: block;
    }
    .small {
      margin: 0;
      font-size: 13px;
    }
    .delete {
      width: 100%;
      color: var(--color-accent-text);
    }
    .confirm {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .question {
      margin: 0;
      font-weight: 600;
      text-align: center;
    }
    .choices {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px;
    }
  `,
})
export class DeleteCategoryButton {
  /** The category's name, used in the question. */
  readonly name = input.required<string>();
  /** False when a challenge uses the category (BR-24, BR-35). */
  readonly canDelete = input.required<boolean>();
  /** True while a save or delete is running. */
  readonly disabled = input(false);

  /** The user said yes to deleting. */
  readonly confirmed = output<void>();

  protected readonly isAsking = signal(false);
}
