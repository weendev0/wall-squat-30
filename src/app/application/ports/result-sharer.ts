/** What happened when the user shared a result. */
export type ResultShareOutcome = 'shared' | 'cancelled' | 'opened-whatsapp';

/** A result ready to send: the picture, its caption, and the whole message as plain text. */
export interface SharePost {
  readonly fileName: string;
  readonly png: Blob;
  /** Sent with the picture. */
  readonly caption: string;
  /** Sent instead, when the phone cannot share a picture. */
  readonly text: string;
}

/**
 * BR-28: sends a result to WhatsApp or any other app.
 * On the iPhone it opens the share sheet with the picture; where pictures cannot be
 * shared it opens WhatsApp with the text message. Call share() straight from a tap:
 * iOS refuses to share otherwise.
 */
export interface ResultSharer {
  share(post: SharePost): Promise<ResultShareOutcome>;
  /** Puts the text on the clipboard. False when the phone refused. */
  copyText(text: string): Promise<boolean>;
}
