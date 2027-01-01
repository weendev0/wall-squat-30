import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { StartSheetSyncResult } from '../../../application';
import { DomainError, isValidEmail, normaliseEmail } from '../../../domain';
import { SheetSyncStore } from '../../state/sheet-sync-store';

type Step = 'email' | 'confirm' | 'copying';

/**
 * "Keep your progress safe" (BR-37, BR-40, BR-43, BR-49): three steps on one screen.
 * 1. Type the email. 2. Check it is right. 3. Watch the history go to the sheet.
 */
@Component({
  selector: 'app-sheet-sync-page',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './sheet-sync-page.html',
  styleUrl: './sheet-sync-page.scss',
})
export class SheetSyncPage {
  protected readonly sync = inject(SheetSyncStore);

  protected readonly step = signal<Step>('email');
  protected readonly email = signal('');
  protected readonly isEmailValid = computed(() => isValidEmail(this.email()));
  protected readonly showEmailHint = signal(false);
  protected readonly isStarting = signal(false);
  protected readonly errorMessage = signal('');
  protected readonly result = signal<StartSheetSyncResult | null>(null);

  /** "44 of 65 sent": the first copy's progress, from how many still wait. */
  protected readonly sentCount = computed(() => {
    const queued = this.result()?.queued ?? 0;
    return Math.min(queued, Math.max(0, queued - this.sync.waiting()));
  });
  protected readonly progressPercent = computed(() => {
    const queued = this.result()?.queued ?? 0;
    return queued === 0 ? 100 : Math.round((this.sentCount() / queued) * 100);
  });

  protected typeEmail(event: Event): void {
    this.email.set((event.target as HTMLInputElement).value);
    this.showEmailHint.set(false);
  }

  protected next(): void {
    if (!this.isEmailValid()) {
      this.showEmailHint.set(true);
      return;
    }
    this.email.set(normaliseEmail(this.email()));
    this.errorMessage.set('');
    this.step.set('confirm');
  }

  protected changeEmail(): void {
    this.step.set('email');
  }

  protected async confirm(): Promise<void> {
    this.isStarting.set(true);
    this.errorMessage.set('');
    try {
      this.result.set(await this.sync.start(this.email()));
      this.step.set('copying');
    } catch (error) {
      this.errorMessage.set(
        error instanceof DomainError ? error.message : 'Something went wrong. Try again.',
      );
    } finally {
      this.isStarting.set(false);
    }
  }
}
