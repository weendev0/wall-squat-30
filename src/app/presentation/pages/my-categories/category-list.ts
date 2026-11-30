import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { CheckOffCategoryOption, TimedCategoryOption } from '../../../application';

/** Which sheet is open: a timed or a check-off category, to edit (option) or add (null). */
export type SheetState =
  | { readonly kind: 'timed'; readonly option: TimedCategoryOption | null }
  | { readonly kind: 'checkoff'; readonly option: CheckOffCategoryOption | null };

/** One line of the list: a category's colour, icon, name and what it is. */
export interface CategoryRow {
  readonly id: string;
  readonly name: string;
  readonly icon: string;
  readonly toneClass: string;
  readonly detail: string;
  readonly sheet: SheetState;
}

/** BR-34: one list of categories on My categories, each a button that opens its sheet. */
@Component({
  selector: 'app-category-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './category-list.html',
  styleUrl: './category-list.scss',
})
export class CategoryList {
  readonly rows = input.required<readonly CategoryRow[]>();
  /** A row was tapped: the sheet to open for it. */
  readonly picked = output<SheetState>();
}
