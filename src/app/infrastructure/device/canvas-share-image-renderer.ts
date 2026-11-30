import {
  ShareCard,
  ShareImage,
  ShareImageOptions,
  ShareImageRenderer,
  SharePalette,
} from '../../application';
import { paintShareCard, SHARE_IMAGE_HEIGHT, SHARE_IMAGE_WIDTH } from './share-card-painter';

/**
 * BR-31: draws a share card on an off-screen canvas, right on the phone.
 * Nothing is uploaded: the picture only leaves the phone when the user shares it.
 */
export class CanvasShareImageRenderer implements ShareImageRenderer {
  constructor(private readonly page: Document = document) {}

  async render(
    card: ShareCard,
    palette: SharePalette,
    options: ShareImageOptions,
  ): Promise<ShareImage> {
    await this.page.fonts?.ready; // so the card is not drawn in a fallback font
    const canvas = this.page.createElement('canvas');
    canvas.width = SHARE_IMAGE_WIDTH;
    canvas.height = SHARE_IMAGE_HEIGHT;
    const context = canvas.getContext('2d');
    if (context === null) {
      throw new Error('This browser cannot draw pictures.');
    }

    paintShareCard(context, card, palette, options);
    return { png: await toPng(canvas), previewUrl: canvas.toDataURL('image/png') };
  }
}

function toPng(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Could not make the picture.'))),
      'image/png',
    ),
  );
}
