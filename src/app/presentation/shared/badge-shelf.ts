import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { badgesFor } from '../../domain';

/**
 * BR-29: the 7, 14 and 30 day badges of one challenge, shown on Progress.
 * Earned badges are gold; the others are dashed with how many days are still to go.
 */
@Component({
  selector: 'app-badge-shelf',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="card shelf" aria-labelledby="badges-heading">
      <h2 id="badges-heading" class="field-label">Badges</h2>
      <ul class="badges">
        @for (badge of badges(); track badge.milestone) {
          <li
            class="badge"
            [class.earned]="badge.isEarned"
            [attr.aria-label]="
              badge.isEarned
                ? badge.milestone + ' day badge, earned'
                : badge.milestone + ' day badge, ' + badge.daysToGo + ' days to go'
            "
          >
            <span class="medal" aria-hidden="true">{{ badge.milestone }}</span>
            <span class="caption" aria-hidden="true">
              {{ badge.isEarned ? badge.milestone + ' days' : badge.daysToGo + ' to go' }}
            </span>
          </li>
        }
      </ul>
    </section>
  `,
  styles: `
    .shelf {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .badges {
      display: flex;
      justify-content: space-around;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .badge {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 6px;
    }
    .medal {
      display: grid;
      place-items: center;
      width: 52px;
      height: 52px;
      border: 2px dashed var(--color-border);
      border-radius: 50%;
      color: var(--color-text-secondary);
      font-size: 18px;
      font-weight: 800;
    }
    .earned .medal {
      border: 3px solid var(--color-award);
      background: var(--color-award-dim);
      color: var(--color-award-ink);
    }
    .caption {
      color: var(--color-text-secondary);
      font-size: 12px;
    }
    .earned .caption {
      color: var(--color-text-primary);
      font-weight: 600;
    }
  `,
})
export class BadgeShelf {
  /** Days done in the challenge, make-ups included. */
  readonly daysComplete = input.required<number>();

  protected readonly badges = computed(() => badgesFor(this.daysComplete()));
}
