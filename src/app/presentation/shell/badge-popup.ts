import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { BadgeNoticeStore } from '../state/badge-notice-store';

/** BR-29: "Badge earned" pop-up, shown over any screen right after a badge is earned. */
@Component({
  selector: 'app-badge-popup',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (store.notice(); as notice) {
      <div class="backdrop">
        <section class="popup" role="alertdialog" aria-labelledby="badge-title" aria-modal="true">
          <span class="medal" aria-hidden="true">{{ notice.milestone }}</span>
          <h2 id="badge-title">Badge earned!</h2>
          <p>
            {{ notice.milestone }} days done in {{ notice.challengeName }}.
            {{ notice.milestone === 30 ? 'You did all 30 days!' : 'Keep it up!' }}
          </p>
          <button type="button" class="button-primary" (click)="store.dismiss()">Nice!</button>
        </section>
      </div>
    }
  `,
  styles: `
    .backdrop {
      position: fixed;
      inset: 0;
      z-index: 90;
      display: grid;
      place-items: center;
      padding: 16px;
      background: rgb(0 0 0 / 45%);
    }
    .popup {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 8px;
      width: min(100%, 320px);
      padding: 24px 20px 20px;
      border-radius: 24px;
      background: var(--color-surface);
      color: var(--color-text-primary);
      text-align: center;
      animation: badge-pop 450ms ease-out;
    }
    h2 {
      margin: 8px 0 0;
      font-size: 22px;
    }
    p {
      margin: 0 0 8px;
      color: var(--color-text-secondary);
    }
    .medal {
      display: grid;
      place-items: center;
      width: 88px;
      height: 88px;
      border: 4px solid var(--color-award);
      border-radius: 50%;
      background: var(--color-award-dim);
      color: var(--color-award-ink);
      font-size: 32px;
      font-weight: 800;
    }
    button {
      width: 100%;
    }
    @keyframes badge-pop {
      from {
        transform: scale(0.7);
        opacity: 0;
      }
      to {
        transform: scale(1);
        opacity: 1;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .popup {
        animation: none;
      }
    }
  `,
})
export class BadgePopup {
  protected readonly store = inject(BadgeNoticeStore);
}
