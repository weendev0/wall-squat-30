import {
  Attempt,
  buildCheckOffDayResults,
  buildDayResults,
  Challenge,
  CheckIn,
  CheckOffChallenge,
  CustomCheckOffCategory,
  DayResult,
  findTimedCategoryByName,
  isTimedChallenge,
  LocalDate,
  TimedCategory,
  TimedChallenge,
} from '../../domain';
import {
  AttemptRepository,
  ChallengeRepository,
  CheckInRepository,
  CheckOffCategoryRepository,
  Clock,
  TimedCategoryRepository,
} from '../ports';

/** What every calendar entry has, whatever the kind of challenge. */
interface CalendarEntryBase {
  readonly day: DayResult;
  /** BR-07, BR-17: the date a make-up finished this day, or null when it was not made up. */
  readonly madeUpOn: LocalDate | null;
}

/** One day of a timed challenge, such as Wall Squat. */
export interface TimedCalendarEntry extends CalendarEntryBase {
  readonly kind: 'timed';
  readonly challenge: TimedChallenge;
  readonly category: TimedCategory | null;
  /** Every attempt for this day, in no particular order. */
  readonly attempts: readonly Attempt[];
}

/** One day of a check-off challenge, such as Reading. */
export interface CheckOffCalendarEntry extends CalendarEntryBase {
  readonly kind: 'checkoff';
  readonly challenge: CheckOffChallenge;
  readonly category: CustomCheckOffCategory | null;
  readonly checkIn: CheckIn | undefined;
}

/** One challenge on one calendar day. Check `kind` before using kind-specific fields. */
export type CalendarEntry = TimedCalendarEntry | CheckOffCalendarEntry;

export interface CalendarOverview {
  readonly today: LocalDate;
  /** The challenges of each date, oldest challenge first. A date without any is left out. */
  readonly entriesByDate: ReadonlyMap<LocalDate, readonly CalendarEntry[]>;
}

/**
 * BR-51: what happened on every calendar day, across all challenges: timed and check-off,
 * running, finished and restarted. A make-up counts on the day it was for.
 */
export class GetCalendarUseCase {
  constructor(
    private readonly challenges: ChallengeRepository,
    private readonly attempts: AttemptRepository,
    private readonly checkIns: CheckInRepository,
    private readonly timedCategories: TimedCategoryRepository,
    private readonly checkOffCategories: CheckOffCategoryRepository,
    private readonly clock: Clock,
  ) {}

  async execute(): Promise<CalendarOverview> {
    const today = this.clock.today();
    const [challenges, attempts, checkIns, timedCategories, checkOffCategories] = await Promise.all(
      [
        this.challenges.findAll(),
        this.attempts.findAll(),
        this.checkIns.findAll(),
        this.timedCategories.findAll(),
        this.checkOffCategories.findAll(),
      ],
    );

    const entries = challenges.sort(oldestFirst).flatMap((challenge): CalendarEntry[] =>
      isTimedChallenge(challenge)
        ? timedEntries(
            challenge,
            findTimedCategoryByName(timedCategories, challenge.name),
            attempts.filter((attempt) => attempt.challengeId === challenge.id),
            today,
          )
        : checkOffEntries(
            challenge,
            checkOffCategories.find(({ id }) => id === challenge.customCategoryId) ?? null,
            checkIns.filter((checkIn) => checkIn.challengeId === challenge.id),
            today,
          ),
    );
    return { today, entriesByDate: groupByDate(entries.filter(belongsOnCalendar)) };
  }
}

function timedEntries(
  challenge: TimedChallenge,
  category: TimedCategory | null,
  attempts: readonly Attempt[],
  today: LocalDate,
): TimedCalendarEntry[] {
  return buildDayResults(challenge, attempts, today).map((day) => {
    const attemptsOfDay = attempts.filter((attempt) => attempt.dayNumber === day.dayNumber);
    const madeUpOn = day.completedByMakeUp ? firstDateReachingTarget(attemptsOfDay, day) : null;
    return { kind: 'timed', challenge, category, day, attempts: attemptsOfDay, madeUpOn };
  });
}

function checkOffEntries(
  challenge: CheckOffChallenge,
  category: CustomCheckOffCategory | null,
  checkIns: readonly CheckIn[],
  today: LocalDate,
): CheckOffCalendarEntry[] {
  return buildCheckOffDayResults(challenge, checkIns, today).map((day) => {
    const checkIn = checkIns.find((item) => item.dayNumber === day.dayNumber);
    const madeUpOn = day.completedByMakeUp ? (checkIn?.recordedOn ?? null) : null;
    return { kind: 'checkoff', challenge, category, day, checkIn, madeUpOn };
  });
}

/** When a timed day was made up: the first date an attempt reached that day's target. */
function firstDateReachingTarget(attempts: readonly Attempt[], day: DayResult): LocalDate | null {
  const dates = attempts
    .filter((attempt) => attempt.durationSeconds >= (day.targetSeconds ?? 0))
    .map((attempt) => attempt.recordedOn)
    .sort();
  return dates[0] ?? null;
}

/**
 * Leaves out days still to come. A restarted challenge (BR-31) ended early, so its empty days
 * from the restart on were never missed: the new run covers them.
 */
function belongsOnCalendar({ challenge, day }: CalendarEntry): boolean {
  if (day.status === 'upcoming') {
    return false;
  }
  const hasRecord = day.status === 'complete' || day.status === 'under-target';
  const isAfterRestart =
    challenge.status === 'restarted' &&
    challenge.completedOn !== null &&
    day.date >= challenge.completedOn;
  return hasRecord || !isAfterRestart;
}

function groupByDate(entries: readonly CalendarEntry[]): Map<LocalDate, CalendarEntry[]> {
  const entriesByDate = new Map<LocalDate, CalendarEntry[]>();
  for (const entry of entries) {
    const sameDate = entriesByDate.get(entry.day.date) ?? [];
    entriesByDate.set(entry.day.date, [...sameDate, entry]);
  }
  return entriesByDate;
}

/** A fixed order, so each challenge keeps its place among the dots from day to day. */
function oldestFirst(a: Challenge, b: Challenge): number {
  return a.startDate.localeCompare(b.startDate) || a.id.localeCompare(b.id);
}
