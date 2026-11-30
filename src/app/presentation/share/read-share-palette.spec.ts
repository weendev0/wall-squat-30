import { FALLBACK_SHARE_PALETTE, readSharePalette } from './read-share-palette';

/** BR-28: the share picture takes the colours of the look that is on. */
describe('readSharePalette', () => {
  afterEach(() => document.head.querySelector('#palette-test')?.remove());

  it('reads the colours of the category from the page styles', () => {
    const style = document.createElement('style');
    style.id = 'palette-test';
    // In the app these come partly from :root; the test page sets them on the class itself.
    style.textContent = `
      .tone-reading {
        --color-background: #121317;
        --font-family: system-ui;
        --tone: #f5b841;
        --tone-dim: #3a2f17;
      }
    `;
    document.head.appendChild(style);

    const palette = readSharePalette(document, 'tone-reading');

    expect(palette.background).toBe('#121317');
    expect(palette.tone).toBe('#f5b841');
    expect(palette.toneDim).toBe('#3a2f17');
    expect(palette.fontFamily).toBe('system-ui');
  });

  it('uses the cute colours for anything the page does not set', () => {
    expect(readSharePalette(document, 'tone-sky')).toEqual(FALLBACK_SHARE_PALETTE);
  });

  it('leaves nothing behind on the page', () => {
    readSharePalette(document, 'tone-sky');

    expect(document.body.querySelector('.tone-sky')).toBeNull();
  });
});
