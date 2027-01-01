/**
 * Where the Google Sheet sync sends to (BR-37 to BR-50).
 *
 * `url` is the Web app URL from the Apps Script editor (Deploy > Manage deployments),
 * ending in /exec. While it is empty the feature stays hidden and nothing is sent.
 * It is not a secret: anyone can see it in the app's files.
 */
export interface SheetSyncConfig {
  readonly url: string;
  /** Written to the Users tab, to see which app version each phone runs. */
  readonly appVersion: string;
}

export const SHEET_SYNC_CONFIG_VALUE: SheetSyncConfig = {
  url: 'https://script.google.com/macros/s/AKfycbyjlcMynzjRYbrMgbtrpSm7Xm0n2oX1wYwPjpICDugwrf5sws0Cm7HH_pPjl0EZs5gPRQ/exec',
  appVersion: '2027.1',
};
