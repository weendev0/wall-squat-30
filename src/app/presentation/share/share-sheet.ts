import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DOCUMENT,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import {
  ResultShareOutcome,
  shareCaption,
  ShareImage,
  shareFileName,
  shareMessage,
  shareText,
} from '../../application';
import { RESULT_SHARER, SHARE_IMAGE_RENDERER } from '../../composition/provide-wall-squat';
import { readSharePalette } from './read-share-palette';
import { ShareTarget } from './share-target';

/** What the sheet says after Share, so the user knows what happened. */
const OUTCOME_MESSAGES: Record<ResultShareOutcome, string> = {
  shared: 'Shared.',
  cancelled: '',
  'opened-whatsapp': 'Your phone cannot share pictures here, so WhatsApp opened with the text.',
};

/**
 * BR-31: the bottom sheet that previews a share picture and sends it.
 * - The picture is drawn as soon as the sheet opens, so Share can open the iPhone share
 *   sheet straight from the tap (iOS refuses a share that waits too long after a tap).
 * - The day's note is left off unless the user switches it on, because notes can be personal.
 * - "Copy as text" puts the message on the clipboard, for pasting anywhere.
 */
@Component({
  selector: 'app-share-sheet',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './share-sheet.html',
  styleUrl: './share-sheet.scss',
})
export class ShareSheet {
  private readonly renderer = inject(SHARE_IMAGE_RENDERER);
  private readonly sharer = inject(RESULT_SHARER);
  private readonly document = inject(DOCUMENT);

  readonly target = input.required<ShareTarget>();
  readonly closed = output<void>();

  protected readonly includeNote = signal(false);
  protected readonly image = signal<ShareImage | null>(null);
  protected readonly message = signal('');

  protected readonly card = computed(() => this.target().card);
  protected readonly title = computed(() =>
    this.card().kind === 'my-day' ? 'Share my day' : 'Share your result',
  );
  /** Only a check-in with a note offers the switch. */
  protected readonly hasNote = computed(() => {
    const card = this.card();
    return card.kind === 'day' && card.note !== '';
  });
  protected readonly caption = computed(() => shareCaption(this.card(), this.includeNote()));

  constructor() {
    // Draws the picture again whenever the card or the note switch changes.
    effect((onCleanup) => {
      let isCurrent = true;
      onCleanup(() => (isCurrent = false));
      void this.draw(() => isCurrent);
    });
  }

  protected toggleNote(): void {
    this.includeNote.update((include) => !include);
  }

  protected async share(): Promise<void> {
    const image = this.image();
    if (image === null) {
      return;
    }
    const card = this.card();
    const outcome = await this.sharer.share({
      fileName: shareFileName(card),
      png: image.png,
      caption: shareMessage(card, this.includeNote()),
      text: shareText(card, this.includeNote()),
    });
    this.message.set(OUTCOME_MESSAGES[outcome]);
  }

  protected async copyText(): Promise<void> {
    const copied = await this.sharer.copyText(shareText(this.card(), this.includeNote()));
    this.message.set(
      copied ? 'Copied. Paste it into WhatsApp.' : 'Your phone did not allow copying.',
    );
  }

  private async draw(isCurrent: () => boolean): Promise<void> {
    const target = this.target();
    const includeNote = this.includeNote();
    this.image.set(null);
    try {
      const palette = {
        ...readSharePalette(this.document, target.toneClass),
        rowTones: target.rowToneClasses?.map(
          (toneClass) => readSharePalette(this.document, toneClass).tone,
        ),
      };
      const image = await this.renderer.render(target.card, palette, { includeNote });
      if (isCurrent()) {
        this.image.set(image);
      }
    } catch {
      if (isCurrent()) {
        this.message.set('Could not draw the picture. You can still copy the text.');
      }
    }
  }
}
