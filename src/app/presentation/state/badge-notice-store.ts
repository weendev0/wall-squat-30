import { Injectable, signal } from '@angular/core';
import { badgeEarnedBetween, BadgeMilestone } from '../../domain';

/** BR-29: the "Badge earned" pop-up that shows right after a badge is earned. */
export interface BadgeNotice {
  readonly challengeName: string;
  readonly milestone: BadgeMilestone;
}

/**
 * Holds the badge pop-up. The challenge stores call announce() after every save,
 * with the days done before and after it; the pop-up shows only when a badge was just earned.
 */
@Injectable({ providedIn: 'root' })
export class BadgeNoticeStore {
  private readonly noticeState = signal<BadgeNotice | null>(null);

  readonly notice = this.noticeState.asReadonly();

  announce(challengeName: string, daysBefore: number, daysAfter: number): void {
    const milestone = badgeEarnedBetween(daysBefore, daysAfter);
    if (milestone !== null) {
      this.noticeState.set({ challengeName, milestone });
    }
  }

  dismiss(): void {
    this.noticeState.set(null);
  }
}
