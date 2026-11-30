import { TestBed } from '@angular/core/testing';
import { BadgeNoticeStore } from '../state/badge-notice-store';
import { BadgePopup } from './badge-popup';

describe('BadgePopup', () => {
  function render() {
    const fixture = TestBed.createComponent(BadgePopup);
    fixture.detectChanges();
    return fixture;
  }

  it('shows nothing until a badge is earned', () => {
    expect(render().nativeElement.textContent.trim()).toBe('');
  });

  it('BR-29: shows the badge and closes on Nice!', () => {
    const store = TestBed.inject(BadgeNoticeStore);
    store.announce('Wall Squat', 13, 14);
    const fixture = render();
    const element: HTMLElement = fixture.nativeElement;

    expect(element.textContent).toContain('Badge earned!');
    expect(element.textContent).toContain('14 days done in Wall Squat. Keep it up!');

    element.querySelector('button')!.click();
    fixture.detectChanges();
    expect(store.notice()).toBeNull();
    expect(element.textContent?.trim()).toBe('');
  });

  it('cheers the 30 day badge differently', () => {
    TestBed.inject(BadgeNoticeStore).announce('Plank', 29, 30);
    expect(render().nativeElement.textContent).toContain('You did all 30 days!');
  });
});
