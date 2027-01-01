import { sheetColumns } from './sheet-columns';

describe('sheetColumns', () => {
  it('shows a timed challenge with its target', () => {
    const columns = sheetColumns('challenge', {
      id: 'c1',
      name: 'Wall Squat',
      kind: 'timed',
      category: 'exercise',
      startDate: '2026-11-27',
      targetSeconds: 60,
      status: 'active',
      completedOn: null,
    });

    expect(columns).toEqual({
      Name: 'Wall Squat',
      Type: 'Timed',
      Category: 'exercise',
      'Start date': '2026-11-27',
      'Target (s)': 60,
      'Daily goal': '',
      Unit: '',
      Status: 'active',
      'Completed on': '',
    });
  });

  it('shows an attempt with its seconds, make-up and note', () => {
    expect(
      sheetColumns('attempt', {
        id: 'a1',
        challengeId: 'c1',
        dayNumber: 8,
        recordedOn: '2026-12-04',
        durationSeconds: 74,
        source: 'timer',
        isMakeUp: false,
        feeling: 'strong',
        note: 'Legs shaking',
      }),
    ).toEqual({
      'Challenge id': 'c1',
      Day: 8,
      Date: '2026-12-04',
      Seconds: 74,
      Source: 'timer',
      'Make-up': false,
      Feeling: 'strong',
      Note: 'Legs shaking',
    });
  });

  it('shows both kinds of category with their type', () => {
    expect(sheetColumns('timedCategory', { id: 't1', name: 'Plank', tone: 'lilac' })).toEqual({
      Type: 'Timed',
      Name: 'Plank',
      Colour: 'lilac',
    });
    expect(
      sheetColumns('checkOffCategory', {
        id: 'o1',
        name: 'Water',
        icon: '💧',
        tone: 'sky',
        unit: 'glasses',
        dailyGoal: 8,
      }),
    ).toEqual(
      expect.objectContaining({ Type: 'Check-off', Name: 'Water', Unit: 'glasses', Goal: 8 }),
    );
  });
});
