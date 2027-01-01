import { SheetCell, StoredRecord, SyncRecordKind } from '../ports';

/**
 * The readable columns of each sheet tab (see apps-script/Code.gs, TABS_BY_KIND).
 * They are only for people reading the sheet; a restore uses the Data column instead.
 */
export function sheetColumns(
  kind: SyncRecordKind,
  record: StoredRecord,
): Record<string, SheetCell> {
  switch (kind) {
    case 'challenge':
      return {
        Name: text(record['name']),
        Type: record['kind'] === 'timed' ? 'Timed' : 'Check-off',
        Category: text(record['category']),
        'Start date': text(record['startDate']),
        'Target (s)': numberOrBlank(record['targetSeconds']),
        'Daily goal': numberOrBlank(record['dailyGoal']),
        Unit: text(record['unit']),
        Status: text(record['status']),
        'Completed on': text(record['completedOn']),
      };
    case 'attempt':
      return {
        'Challenge id': text(record['challengeId']),
        Day: numberOrBlank(record['dayNumber']),
        Date: text(record['recordedOn']),
        Seconds: numberOrBlank(record['durationSeconds']),
        Source: text(record['source']),
        'Make-up': record['isMakeUp'] === true,
        Feeling: text(record['feeling']),
        Note: text(record['note']),
      };
    case 'checkIn':
      return {
        'Challenge id': text(record['challengeId']),
        Day: numberOrBlank(record['dayNumber']),
        Date: text(record['recordedOn']),
        Count: numberOrBlank(record['count']),
        'Make-up': record['isMakeUp'] === true,
        Note: text(record['note']),
      };
    case 'timedCategory':
      return { Type: 'Timed', Name: text(record['name']), Colour: text(record['tone']) };
    case 'checkOffCategory':
      return {
        Type: 'Check-off',
        Name: text(record['name']),
        Icon: text(record['icon']),
        Colour: text(record['tone']),
        Unit: text(record['unit']),
        Goal: numberOrBlank(record['dailyGoal']),
      };
  }
}

function text(value: unknown): string {
  return value === null || value === undefined ? '' : String(value);
}

function numberOrBlank(value: unknown): number | string {
  return typeof value === 'number' ? value : '';
}
