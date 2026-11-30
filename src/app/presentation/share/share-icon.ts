import { ChangeDetectionStrategy, Component } from '@angular/core';

/** The iOS-style share icon (a box with an arrow going up), in the text colour. */
@Component({
  selector: 'app-share-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg
      aria-hidden="true"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2.4"
      stroke-linecap="round"
      stroke-linejoin="round"
    >
      <path d="M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"></path>
    </svg>
  `,
  styles: `
    :host {
      display: inline-flex;
    }
  `,
})
export class ShareIcon {}
