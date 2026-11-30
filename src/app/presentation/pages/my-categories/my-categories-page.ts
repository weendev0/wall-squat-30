import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnInit,
  PendingTasks,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  CheckOffCategoryOption,
  GetCheckOffCategoriesUseCase,
  GetOwnTimedCategoriesUseCase,
  TimedCategoryOption,
} from '../../../application';
import { CustomCheckOffCategory, isCountedGoal } from '../../../domain';
import { CategorySheet } from '../../shared/categories/category-sheet';
import { TimedCategorySheet } from '../../shared/categories/timed-category-sheet';
import { toneClassOf } from '../../shared/challenge-category';
import { ChallengeStore } from '../../state/challenge-store';
import { CheckOffStore } from '../../state/check-off-store';
import { CategoryList, CategoryRow, SheetState } from './category-list';

const IN_USE = ' · used by a challenge';

/**
 * BR-34, BR-35: Settings > My categories. Lists every category the user added, timed and
 * daily check-off. Tapping one opens its sheet to change the name, colour, icon or goal,
 * or to delete it when no challenge uses it. New ones can be added here too.
 */
@Component({
  selector: 'app-my-categories-page',
  imports: [CategoryList, CategorySheet, RouterLink, TimedCategorySheet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './my-categories-page.html',
  styleUrl: './my-categories-page.scss',
})
export class MyCategoriesPage implements OnInit {
  private readonly getTimedCategories = inject(GetOwnTimedCategoriesUseCase);
  private readonly getCheckOffCategories = inject(GetCheckOffCategoriesUseCase);
  private readonly challengeStore = inject(ChallengeStore);
  private readonly checkOffStore = inject(CheckOffStore);
  private readonly pendingTasks = inject(PendingTasks);

  private readonly timedOptions = signal<readonly TimedCategoryOption[]>([]);
  private readonly checkOffOptions = signal<readonly CheckOffCategoryOption[]>([]);
  protected readonly sheet = signal<SheetState | null>(null);

  protected readonly timedRows = computed<CategoryRow[]>(() =>
    this.timedOptions().map((option) => ({
      id: option.category.id,
      name: option.category.name,
      icon: '',
      toneClass: toneClassOf(option.category.tone),
      detail: `Timed${option.isInUse ? IN_USE : ''}`,
      sheet: { kind: 'timed', option },
    })),
  );

  protected readonly checkOffRows = computed<CategoryRow[]>(() =>
    this.checkOffOptions().map((option) => ({
      id: option.category.id,
      name: option.category.name,
      icon: option.category.icon,
      toneClass: toneClassOf(option.category.tone),
      detail: `${goalLabel(option.category)}${option.isInUse ? IN_USE : ''}`,
      sheet: { kind: 'checkoff', option },
    })),
  );

  async ngOnInit(): Promise<void> {
    // PendingTasks tells Angular the screen is still loading (tests wait for it).
    await this.pendingTasks.run(() => this.reload());
  }

  protected open(sheet: SheetState): void {
    this.sheet.set(sheet);
  }

  protected close(): void {
    this.sheet.set(null);
  }

  /**
   * After a save or delete: the list is loaded again, and so are the challenges,
   * so Today and Progress show a new colour or name straight away.
   */
  protected async onChanged(): Promise<void> {
    this.sheet.set(null);
    await this.reload();
    await Promise.all([this.challengeStore.load(), this.checkOffStore.load()]);
  }

  private async reload(): Promise<void> {
    const [timed, checkOff] = await Promise.all([
      this.getTimedCategories.execute(),
      this.getCheckOffCategories.execute(),
    ]);
    this.timedOptions.set(timed);
    this.checkOffOptions.set(checkOff);
  }
}

/** BR-22: "8 glasses a day" for a counted category, "Just Done" otherwise. */
function goalLabel(category: CustomCheckOffCategory): string {
  return isCountedGoal(category.dailyGoal)
    ? `${category.dailyGoal} ${category.unit} a day`
    : 'Just Done';
}
