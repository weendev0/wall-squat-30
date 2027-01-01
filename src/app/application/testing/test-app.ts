import { AddCheckOffCategoryUseCase } from '../use-cases/add-check-off-category.use-case';
import { AddTimedCategoryUseCase } from '../use-cases/add-timed-category.use-case';
import { CheckInUseCase } from '../use-cases/check-in.use-case';
import { DeleteAttemptUseCase } from '../use-cases/delete-attempt.use-case';
import { DeleteCheckOffCategoryUseCase } from '../use-cases/delete-check-off-category.use-case';
import { DeleteTimedCategoryUseCase } from '../use-cases/delete-timed-category.use-case';
import { EditCheckOffCategoryUseCase } from '../use-cases/edit-check-off-category.use-case';
import { EditTimedCategoryUseCase } from '../use-cases/edit-timed-category.use-case';
import { ExportHistoryCsvUseCase } from '../use-cases/export-history-csv.use-case';
import { GetCalendarUseCase } from '../use-cases/get-calendar.use-case';
import { GetCheckOffCategoriesUseCase } from '../use-cases/get-check-off-categories.use-case';
import { GetCheckOffOverviewsUseCase } from '../use-cases/get-check-off-overviews.use-case';
import { GetOwnTimedCategoriesUseCase } from '../use-cases/get-own-timed-categories.use-case';
import { GetSessionHistoryUseCase } from '../use-cases/get-session-history.use-case';
import { GetTimedCategoriesUseCase } from '../use-cases/get-timed-categories.use-case';
import { GetTimedOverviewsUseCase } from '../use-cases/get-timed-overviews.use-case';
import { MarkCelebrationShownUseCase } from '../use-cases/mark-celebration-shown.use-case';
import { RecordAttemptUseCase } from '../use-cases/record-attempt.use-case';
import { ResetHistoryUseCase } from '../use-cases/reset-history.use-case';
import { RestartChallengeUseCase } from '../use-cases/restart-challenge.use-case';
import { DeleteChallengeUseCase } from '../use-cases/delete-challenge.use-case';
import { StartChallengeUseCase } from '../use-cases/start-challenge.use-case';
import { StartCheckOffChallengeUseCase } from '../use-cases/start-check-off-challenge.use-case';
import { UndoCheckInUseCase } from '../use-cases/undo-check-in.use-case';
import {
  FakeClock,
  InMemoryAttemptRepository,
  InMemoryChallengeRepository,
  InMemoryCheckInRepository,
  InMemoryCheckOffCategoryRepository,
  InMemoryTimedCategoryRepository,
  SequentialIdGenerator,
} from './fakes';

/** Wires every use case to in-memory fakes, starting on 16 Nov 2026 unless told otherwise. */
export function createTestApp(startDate = '2026-11-16') {
  const challenges = new InMemoryChallengeRepository();
  const attempts = new InMemoryAttemptRepository();
  const checkIns = new InMemoryCheckInRepository();
  const categories = new InMemoryTimedCategoryRepository();
  const checkOffCategories = new InMemoryCheckOffCategoryRepository();
  const clock = new FakeClock(startDate);
  const ids = new SequentialIdGenerator();

  return {
    challenges,
    attempts,
    checkIns,
    categories,
    checkOffCategories,
    clock,
    startChallenge: new StartChallengeUseCase(challenges, clock, ids),
    startCheckOffChallenge: new StartCheckOffChallengeUseCase(
      challenges,
      checkOffCategories,
      clock,
      ids,
    ),
    checkIn: new CheckInUseCase(challenges, checkIns, clock, ids),
    undoCheckIn: new UndoCheckInUseCase(challenges, checkIns),
    getTimedOverviews: new GetTimedOverviewsUseCase(challenges, attempts, categories, clock),
    getTimedCategories: new GetTimedCategoriesUseCase(categories),
    addTimedCategory: new AddTimedCategoryUseCase(categories, ids),
    getOwnTimedCategories: new GetOwnTimedCategoriesUseCase(categories, challenges),
    editTimedCategory: new EditTimedCategoryUseCase(categories, challenges),
    deleteTimedCategory: new DeleteTimedCategoryUseCase(categories, challenges),
    getCheckOffOverviews: new GetCheckOffOverviewsUseCase(
      challenges,
      checkIns,
      checkOffCategories,
      clock,
    ),
    getCalendar: new GetCalendarUseCase(
      challenges,
      attempts,
      checkIns,
      categories,
      checkOffCategories,
      clock,
    ),
    getSessionHistory: new GetSessionHistoryUseCase(challenges, attempts, clock),
    recordAttempt: new RecordAttemptUseCase(challenges, attempts, clock, ids),
    deleteAttempt: new DeleteAttemptUseCase(attempts),
    markCelebrationShown: new MarkCelebrationShownUseCase(challenges),
    restartChallenge: new RestartChallengeUseCase(challenges, clock, ids),
    deleteChallenge: new DeleteChallengeUseCase(challenges, attempts, checkIns),
    resetHistory: new ResetHistoryUseCase(
      challenges,
      attempts,
      checkIns,
      categories,
      checkOffCategories,
    ),
    exportCsv: new ExportHistoryCsvUseCase(challenges, attempts, checkIns, checkOffCategories),
    getCheckOffCategories: new GetCheckOffCategoriesUseCase(checkOffCategories, challenges),
    addCheckOffCategory: new AddCheckOffCategoryUseCase(checkOffCategories, ids),
    editCheckOffCategory: new EditCheckOffCategoryUseCase(checkOffCategories),
    deleteCheckOffCategory: new DeleteCheckOffCategoryUseCase(checkOffCategories, challenges),
  };
}
