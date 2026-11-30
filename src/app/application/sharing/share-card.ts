import {
  CHALLENGE_LENGTH_DAYS,
  DayResult,
  formatDuration,
  isCountedGoal,
  LocalDate,
} from '../../domain';
import { CheckOffOverview } from '../use-cases/get-check-off-overviews.use-case';
import { TimedOverview } from '../use-cases/get-timed-overviews.use-case';

/**
 * BR-28: what goes on a share picture and in its WhatsApp caption.
 * The cards hold plain words and numbers only, so the same card can be drawn
 * in the cute or the dark look, and tested without a browser.
 */

/** The app's name, shown on every card and at the end of every message. */
export const SHARE_APP_NAME = '30 Days Challenges';

/** How a category is named on a card: its word and an optional emoji, like "💧 Water Drinking". */
export interface ShareCategory {
  readonly label: string;
  readonly icon: string;
}

/** One dot of the 30-day strip. */
export type ShareDayMark = 'done' | 'partly' | 'missed' | 'open';

/** A number with its name, such as "Best · 1:42", shown in a small box. */
export interface ShareStat {
  readonly label: string;
  readonly value: string;
}

interface ShareCardBase {
  readonly challengeName: string;
  readonly category: ShareCategory;
  /** The 30 days, in order. */
  readonly days: readonly ShareDayMark[];
}

/** Card B: one day of a check-off challenge is done. */
export interface CheckInShareCard extends ShareCardBase {
  readonly kind: 'check-in';
  readonly dayNumber: number;
  /** The big text: "Done", or the count such as "8". */
  readonly headline: string;
  /** Next to the big text: "✓", or "of 8 glasses". */
  readonly headlineSuffix: string;
  /** What a counted day reached, such as "8 of 8 glasses". Empty for Just Done. */
  readonly amount: string;
  /** The day's note. Only shown when the user switches it on, because notes can be personal. */
  readonly note: string;
  readonly currentStreak: number;
}

/** Card E: a whole 30-day challenge is finished. */
export interface CompletionShareCard extends ShareCardBase {
  readonly kind: 'completion';
  /** For example "1 Nov → 30 Nov". */
  readonly dateRange: string;
  readonly daysComplete: number;
  /** Three numbers under the ring. */
  readonly stats: readonly ShareStat[];
  /** Added to the caption, for example "Best hold 1:42." Empty when there is nothing to add. */
  readonly highlight: string;
}

export type ShareCard = CheckInShareCard | CompletionShareCard;

/** Card B for `dayNumber` of a check-off challenge (BR-28). */
export function checkInShareCard(
  overview: CheckOffOverview,
  dayNumber: number,
  category: ShareCategory,
): CheckInShareCard {
  const { challenge } = overview;
  const checkIn = overview.checkIns.find((each) => each.dayNumber === dayNumber);
  const count = checkIn?.count ?? 0;
  const isCounted = isCountedGoal(challenge.dailyGoal);

  return {
    kind: 'check-in',
    challengeName: challenge.name,
    category,
    days: overview.days.map(toDayMark),
    dayNumber,
    headline: isCounted ? String(count) : 'Done',
    headlineSuffix: isCounted ? `of ${challenge.dailyGoal} ${challenge.unit}` : '✓',
    amount: isCounted ? `${count} of ${challenge.dailyGoal} ${challenge.unit}` : '',
    note: checkIn?.note ?? '',
    currentStreak: overview.progress.currentStreak,
  };
}

/** Card E for a finished timed challenge, such as Wall Squat (BR-28). */
export function timedCompletionShareCard(
  overview: TimedOverview,
  category: ShareCategory,
): CompletionShareCard {
  const { challenge, progress } = overview;
  const best = progress.bestHoldSeconds;
  const average = progress.averageSeconds;

  return {
    ...completionBase(overview.challenge.startDate, overview.days, challenge.name, category),
    daysComplete: progress.daysComplete,
    stats: [
      { label: 'Best', value: best === null ? '–' : formatDuration(best) },
      { label: 'Average', value: average === null ? '–' : formatDuration(average) },
      { label: 'Longest streak', value: daysLabel(progress.longestStreak) },
    ],
    highlight: best === null ? '' : `Best hold ${formatDuration(best)}.`,
  };
}

/** Card E for a finished check-off challenge, such as Reading or Water Drinking (BR-28). */
export function checkOffCompletionShareCard(
  overview: CheckOffOverview,
  category: ShareCategory,
): CompletionShareCard {
  const { challenge, progress } = overview;
  const makeUps = overview.days.filter((day) => day.completedByMakeUp).length;
  const thirdStat = isCountedGoal(challenge.dailyGoal)
    ? { label: `Total ${challenge.unit}`, value: String(totalCount(overview)) }
    : { label: 'Notes', value: String(overview.checkIns.filter((each) => each.note).length) };

  return {
    ...completionBase(challenge.startDate, overview.days, challenge.name, category),
    daysComplete: progress.daysComplete,
    stats: [
      { label: 'Longest streak', value: daysLabel(progress.longestStreak) },
      { label: 'Make-ups', value: String(makeUps) },
      thirdStat,
    ],
    highlight: `Longest streak ${daysLabel(progress.longestStreak)}.`,
  };
}

/**
 * The caption sent with the picture, for example
 * "Day 8 of my 30-day Atomic Habits challenge: done ✅ 🔥 5-day streak".
 * The note is added only when `includeNote` is on.
 */
export function shareCaption(card: ShareCard, includeNote = false): string {
  if (card.kind === 'completion') {
    const days = `${card.daysComplete}/${CHALLENGE_LENGTH_DAYS} days.`;
    return [`I finished my ${challengeTitle(card)}! 🏆`, days, card.highlight]
      .filter((part) => part !== '')
      .join(' ');
  }

  const result = card.amount ? `${card.amount} ✅` : 'done ✅';
  const streak = card.currentStreak >= 2 ? ` 🔥 ${card.currentStreak}-day streak` : '';
  const caption = `Day ${card.dayNumber} of my ${challengeTitle(card)}: ${result}${streak}`;
  return includeNote && card.note ? `${caption}\n“${card.note}”` : caption;
}

/**
 * The whole message, used when a picture cannot be shared and for "Copy as text":
 * the caption, a row of ✅ and ⬜ for the days so far, and the app's name.
 */
export function shareText(card: ShareCard, includeNote = false): string {
  const daysSoFar = card.kind === 'check-in' ? card.days.slice(0, card.dayNumber) : card.days;
  const strip = daysSoFar.map((mark) => (mark === 'done' ? '✅' : '⬜')).join('');
  return `${shareCaption(card, includeNote)}\n${strip}\n\n${SHARE_APP_NAME}`;
}

/** For example "30-days-water-drinking-day-8.png" or "30-days-wall-squat-completed.png". */
export function shareFileName(card: ShareCard): string {
  const slug = card.challengeName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  const ending = card.kind === 'check-in' ? `day-${card.dayNumber}` : 'completed';
  return ['30-days', slug, ending].filter((part) => part !== '').join('-') + '.png';
}

/** "30-day Wall Squat challenge", without doubling a name that already ends in "challenge". */
function challengeTitle(card: ShareCard): string {
  const name = card.challengeName;
  return /challenge$/i.test(name) ? `30-day ${name}` : `30-day ${name} challenge`;
}

function completionBase(
  startDate: LocalDate,
  days: readonly DayResult[],
  challengeName: string,
  category: ShareCategory,
) {
  const lastDay = days[days.length - 1]?.date ?? startDate;
  return {
    kind: 'completion' as const,
    challengeName,
    category,
    days: days.map(toDayMark),
    dateRange: `${dayMonthLabel(startDate)} → ${dayMonthLabel(lastDay)}`,
  };
}

function toDayMark(day: DayResult): ShareDayMark {
  switch (day.status) {
    case 'complete':
      return 'done';
    case 'under-target':
      return 'partly';
    case 'missed':
      return 'missed';
    default:
      return 'open'; // today with nothing yet, or a day still to come
  }
}

/** Every counted item over the 30 days, such as 236 glasses. */
function totalCount(overview: CheckOffOverview): number {
  return overview.checkIns.reduce((sum, checkIn) => sum + checkIn.count, 0);
}

function daysLabel(days: number): string {
  return `${days} ${days === 1 ? 'day' : 'days'}`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** '2026-11-01' → '1 Nov'. The app is English only. */
function dayMonthLabel(date: LocalDate): string {
  const [, month, day] = date.split('-').map(Number);
  return `${day} ${MONTHS[month - 1]}`;
}
