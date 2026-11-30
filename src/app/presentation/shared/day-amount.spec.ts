import {
  aCheckIn,
  aCheckOffChallenge,
  aWaterChallenge,
} from '../../domain/testing/domain-builders';
import { dayAmountOf } from './day-amount';

/** BR-27: the amount of a counted day against its daily goal. */
describe('dayAmountOf', () => {
  const water = aWaterChallenge(); // 8 glasses a day

  it('shows how much was counted against the goal', () => {
    const amount = dayAmountOf(water, aCheckIn(water, 1, { count: 3 }));

    expect(amount).toEqual({
      label: '3 of 8 glasses',
      shortLabel: '3/8',
      share: 0.375,
      isDone: false,
    });
  });

  it('is done and full once the goal is reached', () => {
    const amount = dayAmountOf(water, aCheckIn(water, 1, { count: 8 }));

    expect(amount?.isDone).toBe(true);
    expect(amount?.share).toBe(1);
  });

  it('keeps the scale full when more than the goal was counted', () => {
    const amount = dayAmountOf(water, aCheckIn(water, 1, { count: 10 }));

    expect(amount?.label).toBe('10 of 8 glasses');
    expect(amount?.share).toBe(1);
  });

  it('is an empty scale on a day with nothing counted', () => {
    expect(dayAmountOf(water, undefined)).toEqual({
      label: '0 of 8 glasses',
      shortLabel: '0/8',
      share: 0,
      isDone: false,
    });
  });

  it('is null for a Just Done challenge, which has no scale', () => {
    const reading = aCheckOffChallenge();

    expect(dayAmountOf(reading, aCheckIn(reading, 1))).toBeNull();
  });
});
