import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { ReleaseClickGuard } from './release-click-guard';

/** How far the content slides to uncover the action, in pixels. */
export const SWIPE_ACTION_WIDTH = 104;
/** A finger must move this far before the swipe direction is decided. */
const DIRECTION_THRESHOLD = 8;

type Gesture = 'none' | 'undecided' | 'horizontal' | 'vertical';

/**
 * Slides its content to the left to uncover an action behind it, like Mail on the iPhone.
 * - Swipe left past half the action's width to open; swipe right to close.
 * - An up or down movement is left to the page, so scrolling still works.
 * - The tap that ends a swipe is swallowed, so it never presses a button on the card.
 * Put the action in an element marked `swipe-action`; it is only on the page while it shows.
 * The parent owns `open`, so it can keep one row open at a time.
 */
@Component({
  selector: 'app-swipe-reveal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (showsAction()) {
      <div class="action" [style.width.px]="actionWidth">
        <ng-content select="[swipe-action]" />
      </div>
    }
    <div
      class="content"
      [class.is-dragging]="dragOffset() !== null"
      [style.transform]="'translateX(' + offset() + 'px)'"
      (dragstart)="$event.preventDefault()"
      (pointerdown)="onPointerDown($event)"
      (pointermove)="onPointerMove($event)"
      (pointerup)="onPointerUp()"
      (pointercancel)="onPointerCancel()"
    >
      <ng-content />
    </div>
  `,
  styles: `
    :host {
      position: relative;
      display: block;
      border-radius: var(--radius-card);
      overflow: hidden;
    }
    .action {
      position: absolute;
      top: 0;
      right: 0;
      bottom: 0;
      display: flex;
      /* A small gap, so the action reads as its own tile next to the card's rounded edge. */
      padding-left: 8px;
    }
    .content {
      position: relative;
      touch-action: pan-y; /* the page scrolls up and down; sideways moves come here */
      transition: transform 0.2s ease;
      /* No text selection, link drag or iOS callout: each would cancel the swipe. */
      user-select: none;
      -webkit-user-select: none;
      -webkit-touch-callout: none;
    }
    .content :is(a, img) {
      -webkit-user-drag: none;
    }
    .content.is-dragging {
      transition: none;
    }
    @media (prefers-reduced-motion: reduce) {
      .content {
        transition: none;
      }
    }
  `,
})
export class SwipeReveal {
  /** True while the action is uncovered. */
  readonly open = input(false);
  /** The user swiped the content open (true) or closed (false). */
  readonly openChange = output<boolean>();

  protected readonly actionWidth = SWIPE_ACTION_WIDTH;
  /** Where the content sits while a finger drags it, or null when no drag is going on. */
  protected readonly dragOffset = signal<number | null>(null);
  protected readonly offset = computed(
    () => this.dragOffset() ?? (this.open() ? -SWIPE_ACTION_WIDTH : 0),
  );
  protected readonly showsAction = computed(() => this.offset() < 0);

  private gesture: Gesture = 'none';
  private startX = 0;
  private startY = 0;
  /** The tap that ends a swipe must not press a button on the card. */
  private readonly releaseClick = new ReleaseClickGuard(inject(ElementRef).nativeElement);

  protected onPointerDown(event: PointerEvent): void {
    this.gesture = 'undecided';
    this.startX = event.clientX;
    this.startY = event.clientY;
  }

  protected onPointerMove(event: PointerEvent): void {
    const dx = event.clientX - this.startX;
    const dy = event.clientY - this.startY;
    if (this.gesture === 'undecided') {
      this.gesture = decideGesture(dx, dy);
      if (this.gesture === 'horizontal') {
        capturePointer(event);
      }
    }
    if (this.gesture !== 'horizontal') {
      return;
    }
    const start = this.open() ? -SWIPE_ACTION_WIDTH : 0;
    this.dragOffset.set(Math.min(0, Math.max(-SWIPE_ACTION_WIDTH, start + dx)));
  }

  protected onPointerUp(): void {
    const dragOffset = this.dragOffset();
    if (this.gesture === 'horizontal' && dragOffset !== null) {
      const opens = dragOffset < -SWIPE_ACTION_WIDTH / 2;
      this.releaseClick.guardRelease();
      if (opens !== this.open()) {
        this.openChange.emit(opens);
      }
    }
    this.reset();
  }

  protected onPointerCancel(): void {
    this.reset();
  }

  private reset(): void {
    this.gesture = 'none';
    this.dragOffset.set(null);
  }
}

/** Sideways once the finger moved mostly sideways; up or down once it moved mostly that way. */
function decideGesture(dx: number, dy: number): Gesture {
  if (Math.abs(dx) > DIRECTION_THRESHOLD && Math.abs(dx) > Math.abs(dy)) {
    return 'horizontal';
  }
  if (Math.abs(dy) > DIRECTION_THRESHOLD) {
    return 'vertical';
  }
  return 'undecided';
}

/** Keeps the moves coming to the card even when the finger leaves it. */
function capturePointer(event: PointerEvent): void {
  try {
    (event.currentTarget as Element | null)?.setPointerCapture(event.pointerId);
  } catch {
    // Some browsers (and tests) have no active pointer to capture; the swipe still works.
  }
}
