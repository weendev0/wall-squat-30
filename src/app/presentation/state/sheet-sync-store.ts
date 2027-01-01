import {
  computed,
  DestroyRef,
  DOCUMENT,
  inject,
  Injectable,
  InjectionToken,
  signal,
} from '@angular/core';
import {
  retryDelayMs,
  SendPendingChangesUseCase,
  StartSheetSyncResult,
  StartSheetSyncUseCase,
  StopSheetSyncUseCase,
  SyncAccount,
  SyncError,
} from '../../application';
import {
  SHEET_SYNC_CONFIG,
  SYNC_ACCOUNT_STORE,
  SYNC_OUTBOX_READER,
} from '../../composition/provide-wall-squat';
import { DomainError } from '../../domain';

/** How often the app checks the "to send" list while it is open (BR-39). */
export const SYNC_CHECK_INTERVAL_MS = 5_000;

/** The key that remembers the "Keep your progress safe" screen was shown once (BR-47). */
export const SHEET_SYNC_PROMPT_KEY = '30dc-sheet-sync-prompt-shown';

/**
 * Where that is remembered: localStorage on the phone. With no storage (private mode,
 * or screen tests) the screen is never offered on its own; Settings still has it.
 */
export const SHEET_SYNC_PROMPT_STORAGE = new InjectionToken<Storage | null>(
  'SheetSyncPromptStorage',
  {
    providedIn: 'root',
    factory: () => {
      try {
        return globalThis.localStorage ?? null;
      } catch {
        return null;
      }
    },
  },
);

export type SheetSyncStatus = 'idle' | 'sending' | 'error';

/**
 * The Google Sheet sync as the screens see it: who is signed in, how many changes wait,
 * and whether the last try failed. It also sends in the background while the app is open:
 * every few seconds when something waits, when the phone comes back online, and when the
 * app comes to the front (BR-39). Failures wait 30 s, 2 min, then 10 min before the next try.
 */
@Injectable({ providedIn: 'root' })
export class SheetSyncStore {
  private readonly config = inject(SHEET_SYNC_CONFIG);
  private readonly accounts = inject(SYNC_ACCOUNT_STORE);
  private readonly outbox = inject(SYNC_OUTBOX_READER);
  private readonly startSync = inject(StartSheetSyncUseCase);
  private readonly sendChanges = inject(SendPendingChangesUseCase);
  private readonly stopSync = inject(StopSheetSyncUseCase);
  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);
  private readonly promptStorage = inject(SHEET_SYNC_PROMPT_STORAGE);

  /** False until the Web app URL is filled in; then every sync screen stays hidden. */
  readonly isEnabled = this.config.url !== '';

  private readonly accountState = signal<SyncAccount | null>(this.accounts.load());
  private readonly waitingState = signal(0);
  private readonly statusState = signal<SheetSyncStatus>('idle');

  readonly account = this.accountState.asReadonly();
  readonly waiting = this.waitingState.asReadonly();
  readonly status = this.statusState.asReadonly();
  readonly isSignedIn = computed(() => this.accountState() !== null);

  private failuresInARow = 0;
  private nextTryAt = 0;
  private isRunning = false;

  /** Starts the background sending. Called once when the app opens. */
  startAutoSync(): void {
    if (!this.isEnabled || this.isRunning) {
      return;
    }
    this.isRunning = true;
    const window = this.document.defaultView;
    const sendNowIfSignedIn = () => void this.sendIfDue(true);
    const timer = window?.setInterval(() => void this.sendIfDue(false), SYNC_CHECK_INTERVAL_MS);
    window?.addEventListener('online', sendNowIfSignedIn);
    this.document.addEventListener('visibilitychange', sendNowIfSignedIn);
    this.destroyRef.onDestroy(() => {
      window?.clearInterval(timer);
      window?.removeEventListener('online', sendNowIfSignedIn);
      this.document.removeEventListener('visibilitychange', sendNowIfSignedIn);
    });
    void this.sendIfDue(true);
  }

  /**
   * The user confirmed their email (BR-40, BR-43). Throws a DomainError with a message to
   * show when the email is wrong or the sheet can't be reached.
   */
  async start(email: string): Promise<StartSheetSyncResult> {
    try {
      const result = await this.startSync.execute(email);
      this.accountState.set(this.accounts.load());
      await this.refreshWaiting();
      void this.sendNow();
      return result;
    } catch (error) {
      if (error instanceof SyncError) {
        throw new DomainError(messageFor(error));
      }
      throw error;
    }
  }

  /** "Save now" in Settings, and every background try. Never throws. */
  async sendNow(): Promise<void> {
    if (this.statusState() === 'sending' || !this.isSignedIn()) {
      return;
    }
    this.statusState.set('sending');
    try {
      const { waiting } = await this.sendChanges.execute(() => this.refreshWaiting());
      this.waitingState.set(waiting);
      this.accountState.set(this.accounts.load());
      this.failuresInARow = 0;
      this.statusState.set('idle');
    } catch {
      this.failuresInARow++;
      this.nextTryAt = Date.now() + retryDelayMs(this.failuresInARow);
      await this.refreshWaiting();
      this.statusState.set('error');
    }
  }

  /** BR-44: stops sending on this phone and forgets the email. Records stay on the phone. */
  signOut(): void {
    this.stopSync.execute();
    this.accountState.set(null);
    this.statusState.set('idle');
  }

  async refreshWaiting(): Promise<void> {
    this.waitingState.set(await this.outbox.count());
  }

  /** BR-47: the welcome screen shows once, only to someone not signed in. */
  shouldOfferOnce(): boolean {
    if (!this.isEnabled || this.isSignedIn()) {
      return false;
    }
    const storage = this.promptStorage;
    try {
      if (storage === null || storage.getItem(SHEET_SYNC_PROMPT_KEY)) {
        return false;
      }
      storage.setItem(SHEET_SYNC_PROMPT_KEY, 'yes');
      return true;
    } catch {
      return false;
    }
  }

  /** `force` skips the wait after a failure (the phone came online, or the app came back). */
  private async sendIfDue(force: boolean): Promise<void> {
    if (!this.isSignedIn()) {
      return;
    }
    if (!force && Date.now() < this.nextTryAt) {
      return;
    }
    await this.refreshWaiting();
    if (this.waitingState() > 0) {
      await this.sendNow();
    }
  }
}

function messageFor(error: SyncError): string {
  switch (error.code) {
    case 'BAD_EMAIL':
      return 'Check the email address.';
    case 'NETWORK':
      return "Couldn't reach the sheet. Check your signal and try again.";
    default:
      return `The sheet didn't accept it (${error.code}). Try again later.`;
  }
}
