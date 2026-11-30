import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { LONG_PRESS_MS, LongPress } from './long-press';

@Component({
  imports: [LongPress],
  template: `
    <div class="card" (appLongPress)="presses = presses + 1">
      <button type="button" (click)="taps = taps + 1">Start</button>
    </div>
  `,
})
class PressHost {
  presses = 0;
  taps = 0;
}

/** BR-32: pressing a Today card for more than a second opens its menu. */
describe('LongPress', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  function render() {
    const fixture = TestBed.createComponent(PressHost);
    fixture.detectChanges();
    const button = fixture.nativeElement.querySelector('button') as HTMLElement;
    const at = (type: string, clientX = 100, clientY = 100) =>
      button.dispatchEvent(new PointerEvent(type, { clientX, clientY, bubbles: true }));
    return { host: fixture.componentInstance, button, at };
  }

  it('fires after one second held still', () => {
    const { host, at } = render();

    at('pointerdown');
    vi.advanceTimersByTime(LONG_PRESS_MS - 1);
    expect(host.presses).toBe(0);
    vi.advanceTimersByTime(1);

    expect(host.presses).toBe(1);
  });

  it('does not fire when the finger is lifted early, so a tap stays a tap', () => {
    const { host, at, button } = render();

    at('pointerdown');
    vi.advanceTimersByTime(500);
    at('pointerup');
    button.click();
    vi.advanceTimersByTime(LONG_PRESS_MS);

    expect(host.presses).toBe(0);
    expect(host.taps).toBe(1);
  });

  it('does not fire when the finger moves, such as for a swipe or a scroll', () => {
    const { host, at } = render();

    at('pointerdown');
    at('pointermove', 120, 100);
    vi.advanceTimersByTime(LONG_PRESS_MS);

    expect(host.presses).toBe(0);
  });

  it('allows a small wobble of the finger', () => {
    const { host, at } = render();

    at('pointerdown');
    at('pointermove', 104, 103);
    vi.advanceTimersByTime(LONG_PRESS_MS);

    expect(host.presses).toBe(1);
  });

  it('never presses the button under the finger when it is lifted', () => {
    const { host, at, button } = render();

    at('pointerdown');
    vi.advanceTimersByTime(LONG_PRESS_MS);
    at('pointerup');
    button.click(); // the click a browser sends with the lift

    expect(host.taps).toBe(0);
  });

  it('lets the next tap through', () => {
    const { host, at, button } = render();
    at('pointerdown');
    vi.advanceTimersByTime(LONG_PRESS_MS);
    at('pointerup');
    vi.advanceTimersByTime(0); // like an iPhone: no click after a long press

    button.click();

    expect(host.taps).toBe(1);
  });
});
