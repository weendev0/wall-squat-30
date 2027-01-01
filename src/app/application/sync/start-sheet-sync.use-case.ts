import { DomainError, isValidEmail, normaliseEmail } from '../../domain';
import {
  pendingChangeKey,
  SyncAccountStore,
  SyncCounts,
  SyncGateway,
  SyncOutbox,
  SyncRecordStore,
} from '../ports';

export interface StartSheetSyncResult {
  /** True when the sheet already held records for this email and they came back (BR-43). */
  readonly restored: boolean;
  /** What is on the phone now, for the "Copying your history" screen. */
  readonly counts: SyncCounts;
  /** How many records wait to be sent for the first copy (BR-40). */
  readonly queued: number;
}

/**
 * BR-37, BR-40, BR-43: the user confirmed their email.
 * 1. Tell the sheet who this is. 2. If it already has their records, bring them back.
 * 3. Put everything on the phone in the "to send" list. 4. Remember the email.
 */
export class StartSheetSyncUseCase {
  constructor(
    private readonly gateway: SyncGateway,
    private readonly accounts: SyncAccountStore,
    private readonly outbox: SyncOutbox,
    private readonly records: SyncRecordStore,
  ) {}

  async execute(typedEmail: string): Promise<StartSheetSyncResult> {
    if (!isValidEmail(typedEmail)) {
      throw new DomainError('Check the email address.');
    }
    const email = normaliseEmail(typedEmail);

    const { hasRows } = await this.gateway.hello(email);
    if (hasRows) {
      await this.restoreFromSheet(email);
    }
    const queued = await this.outbox.addEverything();
    this.accounts.save({ email, lastSavedAt: null });

    return { restored: hasRows, counts: await this.records.count(), queued };
  }

  /**
   * Saves the sheet's records on the phone. A record changed on this phone and not sent
   * yet is newer than the sheet's copy, so it is kept as it is.
   */
  private async restoreFromSheet(email: string): Promise<void> {
    const remote = await this.gateway.pull(email);
    const waiting = new Set((await this.outbox.findAll()).map((change) => change.key));
    const toApply = remote.filter(
      (record) => !waiting.has(pendingChangeKey(record.kind, record.id)),
    );
    await this.records.applyFromSheet(toApply);
  }
}
