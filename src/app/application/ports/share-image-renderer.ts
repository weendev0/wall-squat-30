import { ShareCard } from '../sharing/share-card';
import { SharePalette } from '../sharing/share-palette';

/** A drawn share picture: the PNG file to send and a picture the screen can preview. */
export interface ShareImage {
  readonly png: Blob;
  /** A data: address for an <img> on the share sheet. */
  readonly previewUrl: string;
}

export interface ShareImageOptions {
  /** BR-31: the day's note is only drawn when the user switches it on. */
  readonly includeNote: boolean;
}

/** Draws a share card as a 1080 × 1350 PNG, the portrait shape WhatsApp shows uncropped. */
export interface ShareImageRenderer {
  render(card: ShareCard, palette: SharePalette, options: ShareImageOptions): Promise<ShareImage>;
}
