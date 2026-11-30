import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';
import { CATEGORY_TONES, CategoryTone } from '../../../domain';
import { TONE_NAMES, toneClassOf } from '../challenge-category';

/**
 * BR-21, BR-33: the round colour swatches of a category sheet. One can be picked.
 * Use it as <app-tone-swatches labelId="tone-label" [(tone)]="tone" />.
 */
@Component({
  selector: 'app-tone-swatches',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="swatches" role="radiogroup" [attr.aria-labelledby]="labelId()">
      @for (option of tones; track option) {
        <button
          type="button"
          role="radio"
          class="swatch"
          [class]="toneClassOf(option)"
          [attr.aria-checked]="option === tone()"
          [attr.aria-label]="toneNames[option]"
          (click)="tone.set(option)"
        ></button>
      }
    </div>
  `,
  styles: `
    .swatches {
      display: grid;
      grid-template-columns: repeat(5, 36px);
      gap: 12px;
    }
    .swatch {
      width: 36px;
      height: 36px;
      border: 3px solid var(--color-surface);
      border-radius: 50%;
      background: var(--tone);
      box-shadow: 0 0 0 1.5px var(--color-border);
      cursor: pointer;

      &[aria-checked='true'] {
        box-shadow: 0 0 0 2.5px var(--color-text-primary);
      }
    }
  `,
})
export class ToneSwatches {
  /** The picked colour. */
  readonly tone = model.required<CategoryTone>();
  /** The id of the label that names this group, such as "Colour". */
  readonly labelId = input.required<string>();

  protected readonly tones = CATEGORY_TONES;
  protected readonly toneNames = TONE_NAMES;
  protected readonly toneClassOf = toneClassOf;
}
