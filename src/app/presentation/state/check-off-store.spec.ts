import { TestBed } from '@angular/core/testing';
import { provideWallSquatTesting } from '../../composition/testing/provide-wall-squat-testing';
import { addDays } from '../../domain';
import { BadgeNoticeStore } from './badge-notice-store';
import { CheckOffStore } from './check-off-store';

describe('CheckOffStore', () => {
  it('BR-29: announces the 7 day badge when the 7th day is checked off', async () => {
    const { providers, fakes } = provideWallSquatTesting('2026-11-16');
    TestBed.configureTestingModule({ providers });
    const store = TestBed.inject(CheckOffStore);
    const badges = TestBed.inject(BadgeNoticeStore);
    const reading = await store.start({ name: 'Atomic Habits', category: 'reading' });

    for (let day = 1; day <= 6; day++) {
      fakes.clock.currentDate = addDays('2026-11-16', day - 1);
      await store.checkIn({ challengeId: reading.id });
    }
    expect(badges.notice()).toBeNull();

    fakes.clock.currentDate = addDays('2026-11-16', 6);
    await store.checkIn({ challengeId: reading.id });

    expect(badges.notice()).toEqual({ challengeName: 'Atomic Habits', milestone: 7 });
  });
});
