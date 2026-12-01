import { formatDuration, isCountedGoal, LocalDate } from '../../domain';
import { CheckOffOverview } from '../use-cases/get-check-off-overviews.use-case';
import { TimedOverview } from '../use-cases/get-timed-overviews.use-case';
import type { ShareCategory } from './share-card';

/**
 * BR-36: the "My day" card: every running challenge on one picture, with today's result
 * for each. Like the other cards it holds plain words and numbers only, so it can be
 * drawn in the cute or the dark look and tested without a browser.
 */

/** The most rows the picture has room for. Any more are counted as "+2 more" (BR-36). */
export const MY_DAY_MAX_ROWS = 6;

/** A streak is only worth showing from this many days. */
const MIN_STREAK_TO_SHOW = 2;

/** One challenge on the My day card. */
export interface MyDayShareRow {
  readonly challengeName: string;
  readonly category: ShareCategory;
  readonly dayNumber: number;
  /** True when today's goal is reached. A row that is not done is drawn faded. */
  readonly isDone: boolean;
  /** The big text on the right: "1:24 ✓", "Done ✓", "6 / 8" or "Not yet". */
  readonly result: string;
  /** Small words under the result, such as "target 1:00" or "glasses". Can be empty. */
  readonly resultDetail: string;
  /** For the caption, such as "1:24", "done", "8/8 glasses" or "not yet". */
  readonly summary: string;
  readonly currentStreak: number;
}

export interface MyDayShareCard {
  readonly kind: 'my-day';
  /** For example "Tue 1 Dec". */
  readonly dateLabel: string;
  /** Today, for the file name. */
  readonly date: LocalDate;
  /** For example "3 of 4 done today" or "All 4 done today". */
  readonly title: string;
  readonly doneCount: number;
  /** Every running challenge, in the order of the Today screen. */
  readonly rows: readonly MyDayShareRow[];
  /** The longest current streak of all the challenges, or 0 when it is under 2 days. */
  readonly bestStreak: number;
}

/** BR-36: today's row for a timed challenge, such as Wall Squat. */
export function timedMyDayRow(
  overview: TimedOverview,
  dayNumber: number,
  category: ShareCategory,
): MyDayShareRow {
  const day = overview.days[dayNumber - 1];
  const target = `target ${formatDuration(day.targetSeconds ?? overview.challenge.targetSeconds)}`;
  const isDone = day.status === 'complete';
  const base = rowBase(overview, dayNumber, category, isDone);

  if (day.bestSeconds === null) {
    return { ...base, ...notYet(), resultDetail: target };
  }
  const best = formatDuration(day.bestSeconds);
  return {
    ...base,
    result: isDone ? `${best} ✓` : best,
    resultDetail: target,
    summary: best,
  };
}

/** BR-36: today's row for a check-off challenge: "Done ✓" or a count such as "6 / 8". */
export function checkOffMyDayRow(
  overview: CheckOffOverview,
  dayNumber: number,
  category: ShareCategory,
): MyDayShareRow {
  const { dailyGoal, unit } = overview.challenge;
  const isDone = overview.days[dayNumber - 1]?.status === 'complete';
  const count = overview.checkIns.find((each) => each.dayNumber === dayNumber)?.count ?? 0;
  const base = rowBase(overview, dayNumber, category, isDone);

  if (!isCountedGoal(dailyGoal)) {
    return isDone
      ? { ...base, result: 'Done ✓', resultDetail: '', summary: 'done' }
      : { ...base, ...notYet(), resultDetail: '' };
  }
  if (count === 0) {
    return { ...base, ...notYet(), resultDetail: unit };
  }
  return {
    ...base,
    result: isDone ? `${count} / ${dailyGoal} ✓` : `${count} / ${dailyGoal}`,
    resultDetail: unit,
    summary: `${count}/${dailyGoal} ${unit}`,
  };
}

/** BR-36: the whole day on one card. `rows` come in the order of the Today screen. */
export function myDayShareCard(date: LocalDate, rows: readonly MyDayShareRow[]): MyDayShareCard {
  const doneCount = rows.filter((row) => row.isDone).length;
  const bestStreak = Math.max(0, ...rows.map((row) => row.currentStreak));

  return {
    kind: 'my-day',
    dateLabel: weekdayDateLabel(date),
    date,
    title: myDayTitle(doneCount, rows.length),
    doneCount,
    rows,
    bestStreak: bestStreak >= MIN_STREAK_TO_SHOW ? bestStreak : 0,
  };
}

/** The rows that fit on the picture, and how many are left off it ("+2 more"). */
export function myDayPictureRows(card: MyDayShareCard) {
  const shown = card.rows.slice(0, MY_DAY_MAX_ROWS);
  return { shown, moreCount: card.rows.length - shown.length };
}

/**
 * The caption sent with the picture, one line per challenge, for example:
 * "My day, Tue 1 Dec: 3 of 4 done today 🔥 12-day streak
 *  ✅ Wall Squat: 1:24
 *  ⬜ Angular course: not yet"
 * Every challenge is listed here, also the ones left off the picture.
 */
export function myDayCaption(card: MyDayShareCard): string {
  const streak = card.bestStreak > 0 ? ` 🔥 ${card.bestStreak}-day streak` : '';
  const lines = card.rows.map(
    (row) => `${row.isDone ? '✅' : '⬜'} ${row.challengeName}: ${row.summary}`,
  );
  return [`My day, ${card.dateLabel}: ${card.title.toLowerCase()}${streak}`, ...lines].join('\n');
}

function rowBase(
  overview: TimedOverview | CheckOffOverview,
  dayNumber: number,
  category: ShareCategory,
  isDone: boolean,
) {
  return {
    challengeName: overview.challenge.name,
    category,
    dayNumber,
    isDone,
    currentStreak: overview.progress.currentStreak,
  };
}

function notYet() {
  return { result: 'Not yet', summary: 'not yet' };
}

function myDayTitle(doneCount: number, total: number): string {
  return total > 1 && doneCount === total
    ? `All ${total} done today`
    : `${doneCount} of ${total} done today`;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** '2026-12-01' → 'Tue 1 Dec'. The app is English only. */
function weekdayDateLabel(date: LocalDate): string {
  const [year, month, day] = date.split('-').map(Number);
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return `${WEEKDAYS[weekday]} ${day} ${MONTHS[month - 1]}`;
}
