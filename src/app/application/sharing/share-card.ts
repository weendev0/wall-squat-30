import {
  Challenge,
  CHALLENGE_LENGTH_DAYS,
  DayResult,
  formatDuration,
  isCountedGoal,
  LocalDate,
} from '../../domain';
import { CheckOffOverview } from '../use-cases/get-check-off-overviews.use-case';
import { TimedOverview } from '../use-cases/get-timed-overviews.use-case';
import { myDayCaption, MyDayShareCard } from './my-day-share-card';

/** What any challenge overview has, timed or check-off: enough for a progress card. */
interface OverviewOfDays {
  readonly challenge: Challenge;
  readonly days: readonly DayResult[];
  readonly progress: { readonly daysComplete: number; readonly currentStreak: number };
}

/**
 * BR-31: what goes on a share picture and in its WhatsApp caption.
 * The cards hold plain words and numbers only, so the same card can be drawn
 * in the cute or the dark look, and tested without a browser.
 */

/** The app's name, shown on every card and at the end of every message. */
export const SHARE_APP_NAME = '30 Days Challenges';

/** Where a friend opens the app, in the invite at the end of every message (BR-33). */
export const SHARE_APP_URL = 'https://weendev0.github.io/wall-squat-30/';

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
  /** What a friend would aim for, such as "target 1:00" or "8 glasses a day". Empty for Just Done. */
  readonly goal: string;
}

/**
 * A card about one day, shareable at any time:
 * - a done check-off day: "Done ✓" or "8 of 8 glasses" (card B)
 * - a done timed day: today's best time, such as "1:24"
 * - a day not done yet: the progress so far, such as "7 of 30 days"
 */
export interface DayShareCard extends ShareCardBase {
  readonly kind: 'day';
  readonly dayNumber: number;
  /** The big text: "Done", a count such as "8", a time such as "1:24", or days done. */
  readonly headline: string;
  /** Next to the big text: "✓", "of 8 glasses", "target 1:00" or "of 30 days". */
  readonly headlineSuffix: string;
  /** The result in words for the caption, such as "done ✅" or "7 of 30 days done so far". */
  readonly summary: string;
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

/** A card about one challenge: one day of it, or the whole finished challenge. */
export type ChallengeShareCard = DayShareCard | CompletionShareCard;

/** Every card the share sheet can send. MyDayShareCard (BR-36) shows all challenges at once. */
export type ShareCard = ChallengeShareCard | MyDayShareCard;

/** Card B for a done day of a check-off challenge (BR-31). */
export function checkInShareCard(
  overview: CheckOffOverview,
  dayNumber: number,
  category: ShareCategory,
): DayShareCard {
  const { challenge } = overview;
  const checkIn = overview.checkIns.find((each) => each.dayNumber === dayNumber);
  const count = checkIn?.count ?? 0;
  const isCounted = isCountedGoal(challenge.dailyGoal);
  const amount = `${count} of ${challenge.dailyGoal} ${challenge.unit}`;

  return {
    ...dayBase(overview, dayNumber, category),
    headline: isCounted ? String(count) : 'Done',
    headlineSuffix: isCounted ? `of ${challenge.dailyGoal} ${challenge.unit}` : '✓',
    summary: isCounted ? `${amount} ✅` : 'done ✅',
    note: checkIn?.note ?? '',
  };
}

/** A done day of a timed challenge: the best time of the day against its target (BR-31). */
export function timedDayShareCard(
  overview: TimedOverview,
  dayNumber: number,
  category: ShareCategory,
): DayShareCard {
  const day = overview.days[dayNumber - 1];
  const best = formatDuration(day.bestSeconds ?? 0);
  const target = formatDuration(day.targetSeconds ?? overview.challenge.targetSeconds);

  return {
    ...dayBase(overview, dayNumber, category),
    headline: best,
    headlineSuffix: `target ${target}`,
    summary: `${best} (target ${target}) ✅`,
    note: '',
  };
}

/**
 * BR-31: a day not done yet can still be shared: it shows the days done so far,
 * the streak and the 30 dots. Works for every kind of challenge.
 */
export function progressShareCard(
  overview: OverviewOfDays,
  dayNumber: number,
  category: ShareCategory,
): DayShareCard {
  const done = overview.progress.daysComplete;
  return {
    ...dayBase(overview, dayNumber, category),
    headline: String(done),
    headlineSuffix: `of ${CHALLENGE_LENGTH_DAYS} days`,
    summary: `${done} of ${CHALLENGE_LENGTH_DAYS} days done so far`,
    note: '',
  };
}

function dayBase(overview: OverviewOfDays, dayNumber: number, category: ShareCategory) {
  return {
    kind: 'day' as const,
    challengeName: overview.challenge.name,
    category,
    days: overview.days.map(toDayMark),
    goal: goalOf(overview.challenge),
    dayNumber,
    currentStreak: overview.progress.currentStreak,
  };
}

/** Card E for a finished timed challenge, such as Wall Squat (BR-31). */
export function timedCompletionShareCard(
  overview: TimedOverview,
  category: ShareCategory,
): CompletionShareCard {
  const { challenge, progress } = overview;
  const best = progress.bestHoldSeconds;
  const average = progress.averageSeconds;

  return {
    ...completionBase(challenge, overview.days, category),
    daysComplete: progress.daysComplete,
    stats: [
      { label: 'Best', value: best === null ? '–' : formatDuration(best) },
      { label: 'Average', value: average === null ? '–' : formatDuration(average) },
      { label: 'Longest streak', value: daysLabel(progress.longestStreak) },
    ],
    highlight: best === null ? '' : `Best hold ${formatDuration(best)}.`,
  };
}

/** Card E for a finished check-off challenge, such as Reading or Water Drinking (BR-31). */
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
    ...completionBase(challenge, overview.days, category),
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
  if (card.kind === 'my-day') {
    return myDayCaption(card);
  }
  if (card.kind === 'completion') {
    const days = `${card.daysComplete}/${CHALLENGE_LENGTH_DAYS} days.`;
    return [`I finished my ${challengeTitle(card)}! 🏆`, days, card.highlight]
      .filter((part) => part !== '')
      .join(' ');
  }

  const streak = card.currentStreak >= 2 ? ` 🔥 ${card.currentStreak}-day streak` : '';
  const caption = `Day ${card.dayNumber} of my ${challengeTitle(card)}: ${card.summary}${streak}`;
  return includeNote && card.note ? `${caption}\n“${card.note}”` : caption;
}

/**
 * BR-33: the invite at the end of every message, so a friend can start the same challenge.
 * A link always opens in Safari, never in the Home Screen app, so it also says how to install.
 */
export function shareInvite(card: ShareCard): string {
  return [
    `Join me! Start your own ${inviteTitle(card)} on ${SHARE_APP_NAME}:`,
    SHARE_APP_URL,
    'On iPhone: open the link in Safari, then Share › Add to Home Screen.',
  ].join('\n');
}

/** The words sent with the picture: the caption, then the invite (BR-33). */
export function shareMessage(card: ShareCard, includeNote = false): string {
  return `${shareCaption(card, includeNote)}\n\n${shareInvite(card)}`;
}

/**
 * The whole message, used when a picture cannot be shared and for "Copy as text":
 * the caption, a row of ✅ and ⬜ for the days so far, and the invite.
 */
export function shareText(card: ShareCard, includeNote = false): string {
  if (card.kind === 'my-day') {
    return shareMessage(card); // the caption already lists every challenge
  }
  const daysSoFar = card.kind === 'day' ? card.days.slice(0, card.dayNumber) : card.days;
  const strip = daysSoFar.map((mark) => (mark === 'done' ? '✅' : '⬜')).join('');
  return `${shareCaption(card, includeNote)}\n${strip}\n\n${shareInvite(card)}`;
}

/** For example "30-days-water-drinking-day-8.png" or "30-days-wall-squat-completed.png". */
export function shareFileName(card: ShareCard): string {
  if (card.kind === 'my-day') {
    return `30-days-my-day-${card.date}.png`;
  }
  const slug = card.challengeName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  const ending = card.kind === 'day' ? `day-${card.dayNumber}` : 'completed';
  return ['30-days', slug, ending].filter((part) => part !== '').join('-') + '.png';
}

/** "30-day Wall Squat challenge (target 1:00)", or just "30-day challenge" for My day. */
function inviteTitle(card: ShareCard): string {
  if (card.kind === 'my-day') {
    return '30-day challenge';
  }
  const goal = card.goal ? ` (${card.goal})` : '';
  return `${challengeTitle(card)}${goal}`;
}

/** "30-day Wall Squat challenge", without doubling a name that already ends in "challenge". */
function challengeTitle(card: ChallengeShareCard): string {
  const name = card.challengeName;
  return /challenge$/i.test(name) ? `30-day ${name}` : `30-day ${name} challenge`;
}

function completionBase(challenge: Challenge, days: readonly DayResult[], category: ShareCategory) {
  const { startDate } = challenge;
  const lastDay = days[days.length - 1]?.date ?? startDate;
  return {
    kind: 'completion' as const,
    challengeName: challenge.name,
    category,
    days: days.map(toDayMark),
    goal: goalOf(challenge),
    dateRange: `${dayMonthLabel(startDate)} → ${dayMonthLabel(lastDay)}`,
  };
}

/** "target 1:00" for a timed challenge, "8 glasses a day" for a counted one, else empty. */
function goalOf(challenge: Challenge): string {
  if (challenge.kind === 'timed') {
    return `target ${formatDuration(challenge.targetSeconds)}`;
  }
  return isCountedGoal(challenge.dailyGoal) ? `${challenge.dailyGoal} ${challenge.unit} a day` : '';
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
