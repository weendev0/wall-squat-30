/**
 * The colours and font a share picture is drawn with. The screens read them from the
 * look that is on (cute or dark), so the picture always matches the app.
 */
export interface SharePalette {
  readonly background: string;
  /** Small boxes on the card, such as the stats under the ring. */
  readonly surface: string;
  /** Lines and empty dots. */
  readonly border: string;
  readonly text: string;
  readonly textMuted: string;
  /** The category's colour: done dots, the ring and the band at the top. */
  readonly tone: string;
  /** A light version of the tone, behind the category pill. */
  readonly toneDim: string;
  /** Text written in the tone, such as the category pill. */
  readonly toneInk: string;
  readonly fontFamily: string;
  /**
   * BR-36: one colour per challenge on the My day card, in the order of its rows.
   * Left out for a card about one challenge, which only uses `tone`.
   */
  readonly rowTones?: readonly string[];
}
