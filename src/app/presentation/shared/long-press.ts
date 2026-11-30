import { Directive, ElementRef, inject, OnDestroy, output } from '@angular/core';
import { ReleaseClickGuard } from './release-click-guard';

/** How long a finger must stay down, in milliseconds (BR-32: "more than one second"). */
export const LONG_PRESS_MS = 1000;
/** Moving further than this, in pixels, is a swipe or a scroll, not a press. */
const MOVE_TOLERANCE = 8;

/**
 * Fires `appLongPress` when a finger (or mouse button) stays down on the element for one second
 * without moving. Lifting early, moving or scrolling cancels it.
 * The tap that ends a long press is swallowed, so it never presses a button underneath.
 */
@Directive({
  selector: '[appLongPress]',
  host: {
    '(pointerdown)': 'onPointerDown($event)',
    '(pointermove)': 'onPointerMove($event)',
    '(pointerup)': 'onPointerUp()',
    '(pointercancel)': 'cancel()',
    '(pointerleave)': 'cancel()',
    // Android and desktop open their own menu on a long press; this one replaces it.
    '(contextmenu)': '$event.preventDefault()',
  },
})
export class LongPress implements OnDestroy {
  /** Named like the selector, so `(appLongPress)="…"` both adds the directive and listens. */
  readonly appLongPress = output<void>();

  private timer: ReturnType<typeof setTimeout> | null = null;
  private startX = 0;
  private startY = 0;
  private hasFired = false;
  /** Lifting the finger after the menu opened must not press START or Done. */
  private readonly releaseClick = new ReleaseClickGuard(inject(ElementRef).nativeElement);

  protected onPointerDown(event: PointerEvent): void {
    this.cancel();
    this.hasFired = false;
    this.startX = event.clientX;
    this.startY = event.clientY;
    this.timer = setTimeout(() => {
      this.timer = null;
      this.hasFired = true;
      this.appLongPress.emit();
    }, LONG_PRESS_MS);
  }

  protected onPointerMove(event: PointerEvent): void {
    const moved = Math.hypot(event.clientX - this.startX, event.clientY - this.startY);
    if (moved > MOVE_TOLERANCE) {
      this.cancel();
    }
  }

  protected onPointerUp(): void {
    if (this.hasFired) {
      this.hasFired = false;
      this.releaseClick.guardRelease();
    }
    this.cancel();
  }

  protected cancel(): void {
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  ngOnDestroy(): void {
    this.cancel();
  }
}
