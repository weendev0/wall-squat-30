import {
  CheckOffOverview,
  checkInShareCard,
  checkOffCompletionShareCard,
  progressShareCard,
  ShareCard,
  TimedOverview,
  timedCompletionShareCard,
  timedDayShareCard,
} from '../../application';
import { CategoryLook, challengeLook } from '../shared/challenge-category';

/** A card to share and the category class its colours come from. Opens the share sheet. */
export interface ShareTarget {
  readonly card: ShareCard;
  readonly toneClass: string;
}

/** BR-31: card B, for one done day of a check-off challenge (Today and Check-in). */
export function checkInShareTarget(overview: CheckOffOverview, dayNumber: number): ShareTarget {
  const look = challengeLook(overview.challenge, overview.customCategory);
  return {
    card: checkInShareCard(overview, dayNumber, categoryOf(look)),
    toneClass: look.toneClass,
  };
}

/**
 * BR-31: what Share on a timed Today card sends, at any time of day:
 * today's best time once the day is done, otherwise the progress so far.
 */
export function timedTodayShareTarget(overview: TimedOverview, dayNumber: number): ShareTarget {
  const look = challengeLook(overview.challenge, overview.timedCategory);
  const category = categoryOf(look);
  const card = isDayDone(overview, dayNumber)
    ? timedDayShareCard(overview, dayNumber, category)
    : progressShareCard(overview, dayNumber, category);
  return { card, toneClass: look.toneClass };
}

/**
 * BR-31: what Share on a check-off Today card sends, at any time of day:
 * today's Done once the day is done, otherwise the progress so far.
 */
export function checkOffTodayShareTarget(
  overview: CheckOffOverview,
  dayNumber: number,
): ShareTarget {
  if (isDayDone(overview, dayNumber)) {
    return checkInShareTarget(overview, dayNumber);
  }
  const look = challengeLook(overview.challenge, overview.customCategory);
  return {
    card: progressShareCard(overview, dayNumber, categoryOf(look)),
    toneClass: look.toneClass,
  };
}

function isDayDone(overview: TimedOverview | CheckOffOverview, dayNumber: number): boolean {
  return overview.days[dayNumber - 1]?.status === 'complete';
}

/** BR-31: card E, for a finished timed challenge (Celebration). */
export function timedCompletionShareTarget(overview: TimedOverview): ShareTarget {
  const look = challengeLook(overview.challenge, overview.timedCategory);
  return { card: timedCompletionShareCard(overview, categoryOf(look)), toneClass: look.toneClass };
}

/** BR-31: card E, for a finished check-off challenge (Celebration). */
export function checkOffCompletionShareTarget(overview: CheckOffOverview): ShareTarget {
  const look = challengeLook(overview.challenge, overview.customCategory);
  return {
    card: checkOffCompletionShareCard(overview, categoryOf(look)),
    toneClass: look.toneClass,
  };
}

function categoryOf(look: CategoryLook) {
  return { label: look.label, icon: look.icon };
}
