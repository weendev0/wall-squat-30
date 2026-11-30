import {
  CheckOffOverview,
  checkInShareCard,
  checkOffCompletionShareCard,
  ShareCard,
  TimedOverview,
  timedCompletionShareCard,
} from '../../application';
import { CategoryLook, challengeLook } from '../shared/challenge-category';

/** A card to share and the category class its colours come from. Opens the share sheet. */
export interface ShareTarget {
  readonly card: ShareCard;
  readonly toneClass: string;
}

/** BR-28: card B, for one done day of a check-off challenge (Today and Check-in). */
export function checkInShareTarget(overview: CheckOffOverview, dayNumber: number): ShareTarget {
  const look = challengeLook(overview.challenge, overview.customCategory);
  return {
    card: checkInShareCard(overview, dayNumber, categoryOf(look)),
    toneClass: look.toneClass,
  };
}

/** BR-28: card E, for a finished timed challenge (Celebration). */
export function timedCompletionShareTarget(overview: TimedOverview): ShareTarget {
  const look = challengeLook(overview.challenge);
  return { card: timedCompletionShareCard(overview, categoryOf(look)), toneClass: look.toneClass };
}

/** BR-28: card E, for a finished check-off challenge (Celebration). */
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
