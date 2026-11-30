import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { SWIPE_ACTION_WIDTH, SwipeReveal } from './swipe-reveal';

@Component({
  imports: [SwipeReveal],
  template: `
    <app-swipe-reveal [open]="open()" (openChange)="open.set($event)">
      <button type="button" class="card-button" (click)="cardTaps = cardTaps + 1">Card</button>
      <button swipe-action type="button" (click)="actionTaps = actionTaps + 1">Share</button>
    </app-swipe-reveal>
  `,
})
class SwipeHost {
  readonly open = signal(false);
  cardTaps = 0;
  actionTaps = 0;
}

/** Moves a finger across the content, from (fromX, fromY) to (toX, toY), then lifts it. */
async function swipe(
  fixture: ReturnType<typeof render>,
  from: [number, number],
  to: [number, number],
  onRelease: () => void = () => undefined,
) {
  const content = fixture.nativeElement.querySelector('.content') as HTMLElement;
  const at = (type: string, [clientX, clientY]: [number, number]) =>
    content.dispatchEvent(new PointerEvent(type, { clientX, clientY, bubbles: true }));
  at('pointerdown', from);
  at('pointermove', [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2]);
  at('pointermove', to);
  at('pointerup', to);
  onRelease(); // what the browser does in the same moment as the lift, such as its click
  await fixture.whenStable();
}

/** Lets the browser move on to its next task, as a person's next tap would. */
const nextTask = () => new Promise((resolve) => setTimeout(resolve));

function render() {
  const fixture = TestBed.createComponent(SwipeHost);
  fixture.detectChanges();
  return fixture;
}

function contentShift(fixture: ReturnType<typeof render>): string {
  return (fixture.nativeElement.querySelector('.content') as HTMLElement).style.transform;
}

function actionButton(fixture: ReturnType<typeof render>): HTMLButtonElement | null {
  return fixture.nativeElement.querySelector('[swipe-action]');
}

/** BR-31: swiping a Today card left uncovers Share, like Mail on the iPhone. */
describe('SwipeReveal', () => {
  it('hides the action until the content is swiped', () => {
    const fixture = render();

    expect(actionButton(fixture)).toBeNull();
    expect(contentShift(fixture)).toBe('translateX(0px)');
  });

  it('opens when swiped left past half the action width', async () => {
    const fixture = render();

    await swipe(fixture, [300, 100], [300 - SWIPE_ACTION_WIDTH, 104]);

    expect(fixture.componentInstance.open()).toBe(true);
    expect(contentShift(fixture)).toBe(`translateX(-${SWIPE_ACTION_WIDTH}px)`);
    expect(actionButton(fixture)).not.toBeNull();
  });

  it('springs back when the swipe is too short', async () => {
    const fixture = render();

    await swipe(fixture, [300, 100], [280, 100]);

    expect(fixture.componentInstance.open()).toBe(false);
    expect(contentShift(fixture)).toBe('translateX(0px)');
  });

  it('closes again when swiped right', async () => {
    const fixture = render();
    fixture.componentInstance.open.set(true);
    fixture.detectChanges();

    await swipe(fixture, [100, 100], [100 + SWIPE_ACTION_WIDTH, 100]);

    expect(fixture.componentInstance.open()).toBe(false);
  });

  it('leaves an up or down movement to the page, so scrolling still works', async () => {
    const fixture = render();

    await swipe(fixture, [300, 100], [250, 300]);

    expect(fixture.componentInstance.open()).toBe(false);
    expect(contentShift(fixture)).toBe('translateX(0px)');
  });

  it('never presses a button on the content with the tap that ends a swipe', async () => {
    const fixture = render();

    await swipe(fixture, [300, 100], [150, 100], () =>
      (fixture.nativeElement.querySelector('.card-button') as HTMLElement).click(),
    );

    expect(fixture.componentInstance.cardTaps).toBe(0);
  });

  it('lets the next tap through, and the uncovered action works', async () => {
    const fixture = render();
    await swipe(fixture, [300, 100], [150, 100]); // like an iPhone: no click after a drag
    await nextTask();

    (fixture.nativeElement.querySelector('.card-button') as HTMLElement).click();
    actionButton(fixture)!.click();

    expect(fixture.componentInstance.cardTaps).toBe(1);
    expect(fixture.componentInstance.actionTaps).toBe(1);
  });
});
