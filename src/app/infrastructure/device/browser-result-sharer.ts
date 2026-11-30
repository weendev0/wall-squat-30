import { ResultSharer, ResultShareOutcome, SharePost } from '../../application';
import { ShareCapableNavigator } from './browser-file-sharer';

/** The parts of the browser this class uses, so tests can pass fakes. */
export interface ResultSharerBrowser {
  readonly navigator: ShareCapableNavigator & { clipboard?: Pick<Clipboard, 'writeText'> };
  /** Opens an address in a new window, like window.open. */
  open(url: string): void;
}

const realBrowser: ResultSharerBrowser = {
  navigator,
  open: (url) => window.open(url, '_blank', 'noopener'),
};

/** WhatsApp's own link that opens a new message with the text filled in. */
export function whatsAppLink(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

/**
 * BR-28: shares the picture with the Web Share API (the iOS share sheet, where WhatsApp is).
 * When the phone cannot share a picture, it opens WhatsApp with the text message instead.
 */
export class BrowserResultSharer implements ResultSharer {
  constructor(private readonly browser: ResultSharerBrowser = realBrowser) {}

  async share(post: SharePost): Promise<ResultShareOutcome> {
    const { navigator } = this.browser;
    const file = new File([post.png], post.fileName, { type: 'image/png' });
    const shareData: ShareData = { files: [file], text: post.caption };

    if (navigator.share && navigator.canShare?.(shareData)) {
      try {
        await navigator.share(shareData);
        return 'shared';
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') {
          return 'cancelled'; // the user closed the share sheet
        }
        // Any other refusal: fall back to the text message below.
      }
    }

    this.browser.open(whatsAppLink(post.text));
    return 'opened-whatsapp';
  }

  async copyText(text: string): Promise<boolean> {
    try {
      await this.browser.navigator.clipboard?.writeText(text);
      return this.browser.navigator.clipboard !== undefined;
    } catch {
      return false;
    }
  }
}
