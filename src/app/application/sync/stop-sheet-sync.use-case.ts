import { SyncAccountStore } from '../ports';

/**
 * BR-44: "Sign out of this phone". Stops sending and forgets the email.
 * Every record stays on the phone, and the "to send" list is kept, so signing in again
 * later still sends what was waiting.
 */
export class StopSheetSyncUseCase {
  constructor(private readonly accounts: SyncAccountStore) {}

  execute(): void {
    this.accounts.clear();
  }
}
