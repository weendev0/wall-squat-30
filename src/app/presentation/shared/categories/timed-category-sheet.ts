import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  signal,
} from '@angular/core';
import {
  AddTimedCategoryUseCase,
  DeleteTimedCategoryUseCase,
  EditTimedCategoryUseCase,
} from '../../../application';
import {
  CategoryTone,
  DEFAULT_TIMED_TONE,
  DomainError,
  MAX_CHALLENGE_NAME_LENGTH,
  TimedCategory,
  TimedCategoryFields,
} from '../../../domain';
import { DeleteCategoryButton } from './delete-category-button';
import { ToneSwatches } from './tone-swatches';

/** A new timed category starts in coral, the colour every timed challenge had before. */
const NEW_CATEGORY: TimedCategoryFields = { name: '', tone: DEFAULT_TIMED_TONE };

/**
 * BR-15, BR-33 to BR-35: the bottom sheet (New challenge, My categories) that adds or edits a
 * timed category of the user's own, such as Plank: its name and colour.
 * Pass `category` to edit it; leave it null to add a new one.
 */
@Component({
  selector: 'app-timed-category-sheet',
  imports: [DeleteCategoryButton, ToneSwatches],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './timed-category-sheet.html',
  styleUrl: './bottom-sheet.scss',
})
export class TimedCategorySheet {
  private readonly addUseCase = inject(AddTimedCategoryUseCase);
  private readonly editUseCase = inject(EditTimedCategoryUseCase);
  private readonly deleteUseCase = inject(DeleteTimedCategoryUseCase);

  /** The category to edit, or null to add a new one. */
  readonly category = input<TimedCategory | null>(null);
  /** BR-35: false when a challenge uses the category, so it cannot be deleted. */
  readonly canDelete = input(false);

  /** The category was added or edited. Gives its name, so New challenge can select it. */
  readonly saved = output<string>();
  /** The category was deleted. */
  readonly deleted = output<void>();
  readonly closed = output<void>();

  protected readonly maxNameLength = MAX_CHALLENGE_NAME_LENGTH;

  /** The fields on the sheet. Starts from the category being edited, or from NEW_CATEGORY. */
  protected readonly fields = linkedSignal<TimedCategoryFields>(
    () => this.category() ?? NEW_CATEGORY,
  );
  protected readonly isEditing = computed(() => this.category() !== null);
  protected readonly isSaving = signal(false);
  protected readonly errorMessage = signal('');

  protected setName(name: string): void {
    this.update({ name });
  }

  protected setTone(tone: CategoryTone): void {
    this.update({ tone });
  }

  protected async save(): Promise<void> {
    await this.run(async () => {
      const editing = this.category();
      const name = editing
        ? (await this.editUseCase.execute(editing.id, this.fields())).name
        : await this.addUseCase.execute(this.fields());
      this.saved.emit(name);
    });
  }

  protected async delete(): Promise<void> {
    const editing = this.category();
    if (editing === null) {
      return;
    }
    await this.run(async () => {
      await this.deleteUseCase.execute(editing.id);
      this.deleted.emit();
    });
  }

  private update(changes: Partial<TimedCategoryFields>): void {
    this.fields.update((fields) => ({ ...fields, ...changes }));
    this.errorMessage.set('');
  }

  /** Runs a save or delete, showing a rule the user broke (DomainError) as a message. */
  private async run(action: () => Promise<void>): Promise<void> {
    this.isSaving.set(true);
    this.errorMessage.set('');
    try {
      await action();
    } catch (error) {
      this.errorMessage.set(
        error instanceof DomainError ? error.message : 'Could not save. Try again.',
      );
    } finally {
      this.isSaving.set(false);
    }
  }
}
