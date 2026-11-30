/**
 * The fixed numbers of the challenge, in one place (no magic numbers in the code).
 * Each constant names the business rule (BR-xx in the functional spec) it belongs to.
 */

/** BR-01: a challenge always lasts this many calendar days. */
export const CHALLENGE_LENGTH_DAYS = 30;

/** BR-02: the daily target when the user does not choose another one. */
export const DEFAULT_TARGET_SECONDS = 60;

/** BR-02: the shortest and longest daily target the user can pick. */
export const MIN_TARGET_SECONDS = 5;
export const MAX_TARGET_SECONDS = 600;

/** BR-05: attempts shorter than this are thrown away without asking. */
export const MIN_ATTEMPT_SECONDS = 5;

/** BR-08: a manual attempt cannot be longer than this (a sanity limit for typos). */
export const MAX_ATTEMPT_SECONDS = 3600;

/**
 * BR-15: the timed category that is always offered. Also the name of challenges saved before
 * names existed. Names are compared ignoring case, so an older "Wall squat" is the same category.
 */
export const WALL_SQUAT_NAME = 'Wall Squat';

/** BR-13: long enough for a book title, short enough to fit on a Today card. */
export const MAX_CHALLENGE_NAME_LENGTH = 40;

/** BR-15: a daily note is for a few thoughts, not a whole essay. */
export const MAX_NOTE_LENGTH = 1000;

/** BR-22: the biggest daily goal of a counted category, such as 8 glasses of water. */
export const MAX_DAILY_GOAL = 50;

/** BR-22: the unit of a counted category, such as "glasses", fits on a Today card. */
export const MAX_UNIT_LENGTH = 20;

/** BR-23: counting past the goal is fine, up to this sanity limit for a single day. */
export const MAX_DAY_COUNT = 99;

/** BR-28: the biggest single rise of a progressive target. */
export const MAX_TARGET_INCREASE_STEP_SECONDS = 60;

/** BR-28: the target can rise at most every 15 days, so it rises at least once in 30 days. */
export const MAX_TARGET_INCREASE_EVERY_DAYS = 15;

/** BR-29: the days done that earn a badge in every challenge. */
export const BADGE_MILESTONE_DAYS = [7, 14, 30] as const;
