import { SharePalette } from '../../application';

/** Used for any colour the page does not give, such as in tests without styles. */
export const FALLBACK_SHARE_PALETTE: SharePalette = {
  background: '#fff6f0',
  surface: '#ffffff',
  border: '#f3dcd3',
  text: '#3b2f3a',
  textMuted: '#6e5f68',
  tone: '#ff8a7a',
  toneDim: '#ffe1d9',
  toneInk: '#b4432f',
  fontFamily: 'system-ui, sans-serif',
};

/** The colours read from one category class. Row colours (BR-36) come from several classes. */
type SingleTonePalette = Omit<SharePalette, 'rowTones'>;

/** Which CSS variable of styles.scss fills each part of the palette. */
const CSS_VARIABLES: Record<keyof SingleTonePalette, string> = {
  background: '--color-background',
  surface: '--color-surface',
  border: '--color-border',
  text: '--color-text-primary',
  textMuted: '--color-text-secondary',
  tone: '--tone',
  toneDim: '--tone-dim',
  toneInk: '--tone-ink',
  fontFamily: '--font-family',
};

/**
 * BR-31: the colours of the look that is on (cute or dark) for one category,
 * read from styles.scss, so a share picture always matches the app.
 * `toneClass` is the category's class, such as "tone-reading".
 */
export function readSharePalette(page: Document, toneClass: string): SingleTonePalette {
  const probe = page.createElement('span');
  probe.className = toneClass;
  probe.hidden = true;
  page.body.appendChild(probe);
  try {
    const styles = page.defaultView?.getComputedStyle(probe);
    const entries = Object.entries(CSS_VARIABLES).map(([part, variable]) => {
      const value = styles?.getPropertyValue(variable).trim() ?? '';
      return [part, value || FALLBACK_SHARE_PALETTE[part as keyof SingleTonePalette]];
    });
    return Object.fromEntries(entries) as unknown as SingleTonePalette;
  } finally {
    probe.remove();
  }
}
