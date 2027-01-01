import {
  EnvironmentProviders,
  inject,
  InjectionToken,
  makeEnvironmentProviders,
  provideAppInitializer,
} from '@angular/core';
import {
  AddCheckOffCategoryUseCase,
  AddTimedCategoryUseCase,
  AttemptRepository,
  ChallengeRepository,
  CheckInRepository,
  CheckInUseCase,
  CheckOffCategoryRepository,
  Clock,
  DeleteAttemptUseCase,
  DeleteCheckOffCategoryUseCase,
  DeleteTimedCategoryUseCase,
  EditCheckOffCategoryUseCase,
  EditTimedCategoryUseCase,
  ExportHistoryCsvUseCase,
  FileSharer,
  GetCalendarUseCase,
  GetCheckOffCategoriesUseCase,
  GetCheckOffOverviewsUseCase,
  GetOwnTimedCategoriesUseCase,
  GetSessionHistoryUseCase,
  GetTimedCategoriesUseCase,
  GetTimedOverviewsUseCase,
  IdGenerator,
  MarkCelebrationShownUseCase,
  RecordAttemptUseCase,
  ResultSharer,
  DeleteChallengeUseCase,
  ResetHistoryUseCase,
  RestartChallengeUseCase,
  ScreenWakeLock,
  ShareImageRenderer,
  SoundPlayer,
  StartChallengeUseCase,
  StartCheckOffChallengeUseCase,
  TimedCategoryRepository,
  UndoCheckInUseCase,
  SendPendingChangesUseCase,
  StartSheetSyncUseCase,
  StopSheetSyncUseCase,
  SyncAccountStore,
  SyncGateway,
  SyncOutbox,
  SyncRecordStore,
} from '../application';
import { BrowserFileSharer } from '../infrastructure/device/browser-file-sharer';
import { BrowserResultSharer } from '../infrastructure/device/browser-result-sharer';
import { BrowserScreenWakeLock } from '../infrastructure/device/browser-screen-wake-lock';
import { CanvasShareImageRenderer } from '../infrastructure/device/canvas-share-image-renderer';
import { RandomIdGenerator } from '../infrastructure/device/random-id-generator';
import { SystemClock } from '../infrastructure/device/system-clock';
import { WebAudioSoundPlayer } from '../infrastructure/device/web-audio-sound-player';
import { DexieAttemptRepository } from '../infrastructure/persistence/dexie-attempt-repository';
import { DexieChallengeRepository } from '../infrastructure/persistence/dexie-challenge-repository';
import { DexieCheckInRepository } from '../infrastructure/persistence/dexie-check-in-repository';
import { DexieCheckOffCategoryRepository } from '../infrastructure/persistence/dexie-check-off-category-repository';
import { DexieSyncOutbox } from '../infrastructure/persistence/dexie-sync-outbox';
import { DexieSyncRecordStore } from '../infrastructure/persistence/dexie-sync-record-store';
import { AppsScriptSyncGateway } from '../infrastructure/sheet-sync/apps-script-sync-gateway';
import { LocalSyncAccountStore } from '../infrastructure/sheet-sync/local-sync-account-store';
import { SHEET_SYNC_CONFIG_VALUE, SheetSyncConfig } from './sheet-sync-config';
import { DexieTimedCategoryRepository } from '../infrastructure/persistence/dexie-timed-category-repository';
import { WallSquatDatabase } from '../infrastructure/persistence/wall-squat-database';

/**
 * The composition root: the one place that decides which real class fills each port.
 * Screens ask Angular for a use case, for example `inject(RecordAttemptUseCase)`,
 * and never see IndexedDB or the system clock.
 */

export const WALL_SQUAT_DATABASE = new InjectionToken<WallSquatDatabase>('WallSquatDatabase');
export const CHALLENGE_REPOSITORY = new InjectionToken<ChallengeRepository>('ChallengeRepository');
export const ATTEMPT_REPOSITORY = new InjectionToken<AttemptRepository>('AttemptRepository');
export const CHECK_IN_REPOSITORY = new InjectionToken<CheckInRepository>('CheckInRepository');
export const TIMED_CATEGORY_REPOSITORY = new InjectionToken<TimedCategoryRepository>(
  'TimedCategoryRepository',
);
export const CHECK_OFF_CATEGORY_REPOSITORY = new InjectionToken<CheckOffCategoryRepository>(
  'CheckOffCategoryRepository',
);
/** The "to send" list for the Google Sheet (BR-38). One shared instance for every repository. */
export const SYNC_OUTBOX = new InjectionToken<DexieSyncOutbox>('SyncOutbox');
export const SHEET_SYNC_CONFIG = new InjectionToken<SheetSyncConfig>('SheetSyncConfig');
export const SYNC_GATEWAY = new InjectionToken<SyncGateway>('SyncGateway');
export const SYNC_ACCOUNT_STORE = new InjectionToken<SyncAccountStore>('SyncAccountStore');
export const SYNC_RECORD_STORE = new InjectionToken<SyncRecordStore>('SyncRecordStore');
/** The outbox as the sync use cases see it: read and empty only. */
export const SYNC_OUTBOX_READER = new InjectionToken<SyncOutbox>('SyncOutboxReader');
export const CLOCK = new InjectionToken<Clock>('Clock');
export const ID_GENERATOR = new InjectionToken<IdGenerator>('IdGenerator');
export const SOUND_PLAYER = new InjectionToken<SoundPlayer>('SoundPlayer');
export const SCREEN_WAKE_LOCK = new InjectionToken<ScreenWakeLock>('ScreenWakeLock');
export const FILE_SHARER = new InjectionToken<FileSharer>('FileSharer');
export const RESULT_SHARER = new InjectionToken<ResultSharer>('ResultSharer');
export const SHARE_IMAGE_RENDERER = new InjectionToken<ShareImageRenderer>('ShareImageRenderer');

export function provideWallSquat(): EnvironmentProviders {
  return makeEnvironmentProviders([
    // Ports filled with real infrastructure
    { provide: WALL_SQUAT_DATABASE, useFactory: () => new WallSquatDatabase() },
    { provide: SYNC_OUTBOX, useFactory: () => new DexieSyncOutbox(inject(WALL_SQUAT_DATABASE)) },
    {
      provide: CHALLENGE_REPOSITORY,
      useFactory: () =>
        new DexieChallengeRepository(inject(WALL_SQUAT_DATABASE), inject(SYNC_OUTBOX)),
    },
    {
      provide: ATTEMPT_REPOSITORY,
      useFactory: () =>
        new DexieAttemptRepository(inject(WALL_SQUAT_DATABASE), inject(SYNC_OUTBOX)),
    },
    {
      provide: CHECK_IN_REPOSITORY,
      useFactory: () =>
        new DexieCheckInRepository(inject(WALL_SQUAT_DATABASE), inject(SYNC_OUTBOX)),
    },
    {
      provide: TIMED_CATEGORY_REPOSITORY,
      useFactory: () =>
        new DexieTimedCategoryRepository(inject(WALL_SQUAT_DATABASE), inject(SYNC_OUTBOX)),
    },
    {
      provide: CHECK_OFF_CATEGORY_REPOSITORY,
      useFactory: () =>
        new DexieCheckOffCategoryRepository(inject(WALL_SQUAT_DATABASE), inject(SYNC_OUTBOX)),
    },
    { provide: SYNC_OUTBOX_READER, useFactory: () => inject(SYNC_OUTBOX) },
    { provide: SHEET_SYNC_CONFIG, useValue: SHEET_SYNC_CONFIG_VALUE },
    {
      provide: SYNC_GATEWAY,
      useFactory: () => {
        const config = inject(SHEET_SYNC_CONFIG);
        return new AppsScriptSyncGateway(config.url, config.appVersion);
      },
    },
    { provide: SYNC_ACCOUNT_STORE, useFactory: () => new LocalSyncAccountStore(browserStorage()) },
    {
      provide: SYNC_RECORD_STORE,
      useFactory: () => new DexieSyncRecordStore(inject(WALL_SQUAT_DATABASE)),
    },
    { provide: CLOCK, useFactory: () => new SystemClock() },
    { provide: ID_GENERATOR, useFactory: () => new RandomIdGenerator() },
    { provide: SOUND_PLAYER, useFactory: () => new WebAudioSoundPlayer() },
    { provide: SCREEN_WAKE_LOCK, useFactory: () => new BrowserScreenWakeLock() },
    { provide: FILE_SHARER, useFactory: () => new BrowserFileSharer() },
    { provide: RESULT_SHARER, useFactory: () => new BrowserResultSharer() },
    { provide: SHARE_IMAGE_RENDERER, useFactory: () => new CanvasShareImageRenderer() },

    // Use cases
    {
      provide: StartChallengeUseCase,
      useFactory: () =>
        new StartChallengeUseCase(
          inject(CHALLENGE_REPOSITORY),
          inject(CLOCK),
          inject(ID_GENERATOR),
        ),
    },
    {
      provide: GetTimedOverviewsUseCase,
      useFactory: () =>
        new GetTimedOverviewsUseCase(
          inject(CHALLENGE_REPOSITORY),
          inject(ATTEMPT_REPOSITORY),
          inject(TIMED_CATEGORY_REPOSITORY),
          inject(CLOCK),
        ),
    },
    {
      provide: GetCalendarUseCase,
      useFactory: () =>
        new GetCalendarUseCase(
          inject(CHALLENGE_REPOSITORY),
          inject(ATTEMPT_REPOSITORY),
          inject(CHECK_IN_REPOSITORY),
          inject(TIMED_CATEGORY_REPOSITORY),
          inject(CHECK_OFF_CATEGORY_REPOSITORY),
          inject(CLOCK),
        ),
    },
    {
      provide: GetSessionHistoryUseCase,
      useFactory: () =>
        new GetSessionHistoryUseCase(
          inject(CHALLENGE_REPOSITORY),
          inject(ATTEMPT_REPOSITORY),
          inject(CLOCK),
        ),
    },
    {
      provide: RecordAttemptUseCase,
      useFactory: () =>
        new RecordAttemptUseCase(
          inject(CHALLENGE_REPOSITORY),
          inject(ATTEMPT_REPOSITORY),
          inject(CLOCK),
          inject(ID_GENERATOR),
        ),
    },
    {
      provide: DeleteAttemptUseCase,
      useFactory: () => new DeleteAttemptUseCase(inject(ATTEMPT_REPOSITORY)),
    },
    {
      provide: MarkCelebrationShownUseCase,
      useFactory: () => new MarkCelebrationShownUseCase(inject(CHALLENGE_REPOSITORY)),
    },
    {
      provide: ResetHistoryUseCase,
      useFactory: () =>
        new ResetHistoryUseCase(
          inject(CHALLENGE_REPOSITORY),
          inject(ATTEMPT_REPOSITORY),
          inject(CHECK_IN_REPOSITORY),
          inject(TIMED_CATEGORY_REPOSITORY),
          inject(CHECK_OFF_CATEGORY_REPOSITORY),
        ),
    },
    {
      provide: RestartChallengeUseCase,
      useFactory: () =>
        new RestartChallengeUseCase(
          inject(CHALLENGE_REPOSITORY),
          inject(CLOCK),
          inject(ID_GENERATOR),
        ),
    },
    {
      provide: DeleteChallengeUseCase,
      useFactory: () =>
        new DeleteChallengeUseCase(
          inject(CHALLENGE_REPOSITORY),
          inject(ATTEMPT_REPOSITORY),
          inject(CHECK_IN_REPOSITORY),
        ),
    },
    {
      provide: GetTimedCategoriesUseCase,
      useFactory: () => new GetTimedCategoriesUseCase(inject(TIMED_CATEGORY_REPOSITORY)),
    },
    {
      provide: AddTimedCategoryUseCase,
      useFactory: () =>
        new AddTimedCategoryUseCase(inject(TIMED_CATEGORY_REPOSITORY), inject(ID_GENERATOR)),
    },
    {
      provide: GetOwnTimedCategoriesUseCase,
      useFactory: () =>
        new GetOwnTimedCategoriesUseCase(
          inject(TIMED_CATEGORY_REPOSITORY),
          inject(CHALLENGE_REPOSITORY),
        ),
    },
    {
      provide: EditTimedCategoryUseCase,
      useFactory: () =>
        new EditTimedCategoryUseCase(
          inject(TIMED_CATEGORY_REPOSITORY),
          inject(CHALLENGE_REPOSITORY),
        ),
    },
    {
      provide: DeleteTimedCategoryUseCase,
      useFactory: () =>
        new DeleteTimedCategoryUseCase(
          inject(TIMED_CATEGORY_REPOSITORY),
          inject(CHALLENGE_REPOSITORY),
        ),
    },
    {
      provide: StartCheckOffChallengeUseCase,
      useFactory: () =>
        new StartCheckOffChallengeUseCase(
          inject(CHALLENGE_REPOSITORY),
          inject(CHECK_OFF_CATEGORY_REPOSITORY),
          inject(CLOCK),
          inject(ID_GENERATOR),
        ),
    },
    {
      provide: GetCheckOffOverviewsUseCase,
      useFactory: () =>
        new GetCheckOffOverviewsUseCase(
          inject(CHALLENGE_REPOSITORY),
          inject(CHECK_IN_REPOSITORY),
          inject(CHECK_OFF_CATEGORY_REPOSITORY),
          inject(CLOCK),
        ),
    },
    {
      provide: CheckInUseCase,
      useFactory: () =>
        new CheckInUseCase(
          inject(CHALLENGE_REPOSITORY),
          inject(CHECK_IN_REPOSITORY),
          inject(CLOCK),
          inject(ID_GENERATOR),
        ),
    },
    {
      provide: UndoCheckInUseCase,
      useFactory: () =>
        new UndoCheckInUseCase(inject(CHALLENGE_REPOSITORY), inject(CHECK_IN_REPOSITORY)),
    },
    {
      provide: ExportHistoryCsvUseCase,
      useFactory: () =>
        new ExportHistoryCsvUseCase(
          inject(CHALLENGE_REPOSITORY),
          inject(ATTEMPT_REPOSITORY),
          inject(CHECK_IN_REPOSITORY),
          inject(CHECK_OFF_CATEGORY_REPOSITORY),
        ),
    },
    {
      provide: GetCheckOffCategoriesUseCase,
      useFactory: () =>
        new GetCheckOffCategoriesUseCase(
          inject(CHECK_OFF_CATEGORY_REPOSITORY),
          inject(CHALLENGE_REPOSITORY),
        ),
    },
    {
      provide: AddCheckOffCategoryUseCase,
      useFactory: () =>
        new AddCheckOffCategoryUseCase(inject(CHECK_OFF_CATEGORY_REPOSITORY), inject(ID_GENERATOR)),
    },
    {
      provide: EditCheckOffCategoryUseCase,
      useFactory: () => new EditCheckOffCategoryUseCase(inject(CHECK_OFF_CATEGORY_REPOSITORY)),
    },
    {
      provide: DeleteCheckOffCategoryUseCase,
      useFactory: () =>
        new DeleteCheckOffCategoryUseCase(
          inject(CHECK_OFF_CATEGORY_REPOSITORY),
          inject(CHALLENGE_REPOSITORY),
        ),
    },

    // Ask Safari to keep our data even when the phone runs low on space (spec section 5).
    // Google Sheet sync (BR-37 to BR-50)
    {
      provide: StartSheetSyncUseCase,
      useFactory: () =>
        new StartSheetSyncUseCase(
          inject(SYNC_GATEWAY),
          inject(SYNC_ACCOUNT_STORE),
          inject(SYNC_OUTBOX_READER),
          inject(SYNC_RECORD_STORE),
        ),
    },
    {
      provide: SendPendingChangesUseCase,
      useFactory: () =>
        new SendPendingChangesUseCase(
          inject(SYNC_GATEWAY),
          inject(SYNC_ACCOUNT_STORE),
          inject(SYNC_OUTBOX_READER),
          inject(SYNC_RECORD_STORE),
        ),
    },
    {
      provide: StopSheetSyncUseCase,
      useFactory: () => new StopSheetSyncUseCase(inject(SYNC_ACCOUNT_STORE)),
    },

    provideAppInitializer(() => {
      void requestPersistentStorage();
    }),
  ]);
}

async function requestPersistentStorage(): Promise<void> {
  try {
    await navigator.storage?.persist?.();
  } catch {
    // Not supported in this browser: the data is still stored, just without the extra guarantee.
  }
}

/** The phone's localStorage, or null where the browser blocks it (private mode). */
function browserStorage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}
