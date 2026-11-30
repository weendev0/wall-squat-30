import { aChallenge } from '../../domain/testing/domain-builders';
import { nextRaiseLabel } from './target-label';

describe('nextRaiseLabel', () => {
  it('BR-28: says when the target rises next', () => {
    const rising = aChallenge({
      targetSeconds: 60,
      targetIncrease: { stepSeconds: 5, everyDays: 7, maxSeconds: null },
    });
    expect(nextRaiseLabel(rising, 9)).toBe('rises to 1:10 on day 15');
    expect(nextRaiseLabel(rising, 30)).toBe('');
  });

  it('is empty for a fixed target', () => {
    expect(nextRaiseLabel(aChallenge(), 1)).toBe('');
  });
});
