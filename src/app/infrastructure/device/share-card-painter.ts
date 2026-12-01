import {
  ChallengeShareCard,
  DayShareCard,
  CompletionShareCard,
  myDayPictureRows,
  MyDayShareCard,
  MyDayShareRow,
  SHARE_APP_NAME,
  ShareCard,
  ShareDayMark,
  ShareImageOptions,
  SharePalette,
} from '../../application';
import { CHALLENGE_LENGTH_DAYS } from '../../domain';

/** The picture size: 4:5 portrait, which WhatsApp shows without cropping. */
export const SHARE_IMAGE_WIDTH = 1080;
export const SHARE_IMAGE_HEIGHT = 1350;

/** The space between the picture's edge and its content. */
const MARGIN = 84;
const CONTENT_WIDTH = SHARE_IMAGE_WIDTH - 2 * MARGIN;
const DOTS_PER_ROW = 15;
const DOT_GAP = 16;
const BAND_HEIGHT = 18;
const FOOTER_TOP = 1220;

/** BR-36: the rows of the My day card. Six fit between the title and the footer. */
const ROWS_TOP = 340;
const ROW_HEIGHT = 120;
const ROW_GAP = 16;

/** The drawing calls the painter uses. A real canvas has them all; tests pass a recorder. */
export type ShareCanvas = Pick<
  CanvasRenderingContext2D,
  | 'fillStyle'
  | 'strokeStyle'
  | 'lineWidth'
  | 'lineCap'
  | 'font'
  | 'textAlign'
  | 'textBaseline'
  | 'fillRect'
  | 'fillText'
  | 'measureText'
  | 'beginPath'
  | 'closePath'
  | 'moveTo'
  | 'lineTo'
  | 'arc'
  | 'arcTo'
  | 'fill'
  | 'stroke'
>;

/**
 * BR-31: draws a share card (see the share design) onto a 1080 × 1350 canvas.
 * Layout from top to bottom: colour band, category pill and day, challenge name,
 * the result (big "Done" or the 30-day ring), the 30-day dots, then the app's name.
 */
export function paintShareCard(
  canvas: ShareCanvas,
  card: ShareCard,
  palette: SharePalette,
  options: ShareImageOptions,
): void {
  const painter = new Painter(canvas, palette);
  painter.background();
  if (card.kind === 'my-day') {
    painter.myDay(card);
    return;
  }
  painter.header(card, card.kind === 'day' ? dayLabel(card) : card.dateRange);
  if (card.kind === 'day') {
    painter.dayResult(card, options.includeNote);
    painter.dayDots(card.days, card.dayNumber, 1000);
    painter.footer(card.currentStreak >= 1 ? `🔥 ${card.currentStreak}-day streak` : '');
  } else {
    painter.completionResult(card);
    painter.footer('Completed 🏆');
  }
}

function dayLabel(card: DayShareCard): string {
  return `Day ${card.dayNumber} / ${CHALLENGE_LENGTH_DAYS}`;
}

/** Keeps the canvas and palette together, so each part of the card is one small method. */
class Painter {
  constructor(
    private readonly canvas: ShareCanvas,
    private readonly palette: SharePalette,
  ) {}

  background(): void {
    this.canvas.fillStyle = this.palette.background;
    this.canvas.fillRect(0, 0, SHARE_IMAGE_WIDTH, SHARE_IMAGE_HEIGHT);
    this.canvas.fillStyle = this.palette.tone;
    this.canvas.fillRect(0, 0, SHARE_IMAGE_WIDTH, BAND_HEIGHT);
  }

  /** The category pill on the left, `rightText` on the right, the challenge name below. */
  header(card: ChallengeShareCard, rightText: string): void {
    const pillText = [card.category.icon, card.category.label.toUpperCase()]
      .filter((part) => part !== '')
      .join(' ');
    this.pillAndRightText(pillText, rightText);
    this.setFont(800, this.fittingSize(card.challengeName, 800, 84, 48));
    this.text(card.challengeName, MARGIN, 250);
  }

  private pillAndRightText(pillText: string, rightText: string): void {
    this.setFont(800, 34);
    const pillWidth = this.canvas.measureText(pillText).width + 56;
    this.canvas.fillStyle = this.palette.toneDim;
    this.roundedRect(MARGIN, 96, pillWidth, 64, 32);
    this.canvas.fill();
    this.text(pillText, MARGIN + 28, 128, { color: this.palette.toneInk });

    this.setFont(600, 36);
    this.text(rightText, SHARE_IMAGE_WIDTH - MARGIN, 128, {
      color: this.palette.textMuted,
      align: 'right',
    });
  }

  /**
   * BR-36: the My day card. A band made of every challenge's colour, "MY DAY" and the date,
   * "3 of 4 done today", one row per challenge (at most six, then "+2 more"), the footer.
   */
  myDay(card: MyDayShareCard): void {
    const { shown, moreCount } = myDayPictureRows(card);
    this.mixedBand(shown.length);

    this.pillAndRightText('MY DAY', card.dateLabel);
    this.setFont(800, 76);
    this.text(card.title, MARGIN, 240);

    shown.forEach((row, index) =>
      this.myDayRow(row, ROWS_TOP + index * (ROW_HEIGHT + ROW_GAP), this.rowTone(index)),
    );
    if (moreCount > 0) {
      const top = ROWS_TOP + shown.length * (ROW_HEIGHT + ROW_GAP) + 24;
      this.setFont(700, 34);
      this.text(`+${moreCount} more`, MARGIN, top, { color: this.palette.textMuted });
    }
    this.footer(card.bestStreak > 0 ? `🔥 ${card.bestStreak}-day streak` : '');
  }

  /** The band at the top split into equal parts, one in each challenge's colour. */
  private mixedBand(rowCount: number): void {
    const parts = Math.max(1, rowCount);
    const width = SHARE_IMAGE_WIDTH / parts;
    for (let index = 0; index < parts; index++) {
      this.canvas.fillStyle = this.rowTone(index);
      this.canvas.fillRect(index * width, 0, width, BAND_HEIGHT);
    }
  }

  /** A box with a bar in the challenge's colour, its category and name, and today's result. */
  private myDayRow(row: MyDayShareRow, top: number, tone: string): void {
    this.canvas.fillStyle = this.palette.surface;
    this.roundedRect(MARGIN, top, CONTENT_WIDTH, ROW_HEIGHT, 32);
    this.canvas.fill();
    this.canvas.fillStyle = tone;
    this.roundedRect(MARGIN + 24, top + 24, 12, ROW_HEIGHT - 48, 6);
    this.canvas.fill();

    // A day not done yet is written in the muted colour, so the done ones stand out.
    const color = row.isDone ? this.palette.text : this.palette.textMuted;
    const right = SHARE_IMAGE_WIDTH - MARGIN - 32;
    const hasDetail = row.resultDetail !== '';
    this.setFont(800, 48);
    this.text(row.result, right, hasDetail ? top + 48 : top + ROW_HEIGHT / 2, {
      color,
      align: 'right',
    });
    const resultWidth = this.canvas.measureText(row.result).width;
    if (hasDetail) {
      this.setFont(600, 26);
      this.text(row.resultDetail, right, top + 90, {
        color: this.palette.textMuted,
        align: 'right',
      });
    }

    const left = MARGIN + 64;
    const nameWidth = right - left - Math.max(resultWidth, 160) - 32;
    const label = [row.category.icon, row.category.label.toUpperCase(), '·', `DAY ${row.dayNumber}`]
      .filter((part) => part !== '')
      .join(' ');
    this.setFont(700, 26);
    this.text(this.cut(label, nameWidth), left, top + 40, { color: this.palette.textMuted });
    this.setFont(800, 42);
    this.text(this.cut(row.challengeName, nameWidth), left, top + 82, { color });
  }

  private rowTone(index: number): string {
    return this.palette.rowTones?.[index] ?? this.palette.tone;
  }

  /** "Done ✓" or "8 of 8 glasses" in big type, with the note below when switched on. */
  dayResult(card: DayShareCard, includeNote: boolean): void {
    const baseline = includeNote && card.note ? 700 : 800;

    // A tick next to "Done" is drawn big in the tone; words like "of 8 glasses" stay small.
    const isMark = card.headlineSuffix.length <= 2;
    const suffixSize = isMark ? 160 : 64;
    this.setFont(800, suffixSize);
    const suffixWidth = this.canvas.measureText(card.headlineSuffix).width;

    // The big text shrinks when it and its suffix would not fit side by side, like "1:24".
    const gap = 20;
    this.setFont(800, 280);
    this.setFont(800, this.fittingSize(card.headline, CONTENT_WIDTH - suffixWidth - gap, 280, 160));
    this.text(card.headline, MARGIN - 8, baseline, { baseline: 'alphabetic' });
    const headlineWidth = this.canvas.measureText(card.headline).width;

    this.setFont(800, suffixSize);
    this.text(card.headlineSuffix, MARGIN + headlineWidth + gap, baseline, {
      color: isMark ? this.palette.tone : this.palette.textMuted,
      baseline: 'alphabetic',
    });

    if (includeNote && card.note) {
      this.note(card.note, baseline + 90);
    }
  }

  /** The note in two lines at most, beside a short bar in the tone. */
  private note(note: string, top: number): void {
    this.setFont(500, 40);
    const lines = this.wrap(`“${note}”`, CONTENT_WIDTH - 36, 2);
    this.canvas.fillStyle = this.palette.tone;
    this.canvas.fillRect(MARGIN, top - 24, 8, lines.length * 56);
    lines.forEach((line, index) =>
      this.text(line, MARGIN + 36, top + index * 56, { color: this.palette.textMuted }),
    );
  }

  /** The ring of days done, then three numbers in boxes. */
  completionResult(card: CompletionShareCard): void {
    const centerX = SHARE_IMAGE_WIDTH / 2;
    const centerY = 590;
    const radius = 200;
    const share = card.daysComplete / CHALLENGE_LENGTH_DAYS;

    this.canvas.lineWidth = 36;
    this.canvas.lineCap = 'round';
    this.canvas.strokeStyle = this.palette.border;
    this.canvas.beginPath();
    this.canvas.arc(centerX, centerY, radius, 0, Math.PI * 2);
    this.canvas.stroke();
    if (share > 0) {
      const start = -Math.PI / 2;
      this.canvas.strokeStyle = this.palette.tone;
      this.canvas.beginPath();
      this.canvas.arc(centerX, centerY, radius, start, start + Math.PI * 2 * share);
      this.canvas.stroke();
    }

    this.setFont(800, 108);
    this.text(`${card.daysComplete}/${CHALLENGE_LENGTH_DAYS}`, centerX, centerY - 10, {
      align: 'center',
    });
    this.setFont(700, 34);
    this.text('DAYS', centerX, centerY + 70, { color: this.palette.textMuted, align: 'center' });

    this.stats(card, 900);
  }

  private stats(card: CompletionShareCard, top: number): void {
    const gap = 24;
    const width = (CONTENT_WIDTH - gap * (card.stats.length - 1)) / card.stats.length;
    card.stats.forEach((stat, index) => {
      const left = MARGIN + index * (width + gap);
      this.canvas.fillStyle = this.palette.surface;
      this.roundedRect(left, top, width, 170, 32);
      this.canvas.fill();
      this.setFont(800, this.fittingSize(stat.value, width - 56, 64, 36));
      this.text(stat.value, left + 28, top + 62);
      this.setFont(700, 26);
      this.text(stat.label.toUpperCase(), left + 28, top + 128, { color: this.palette.textMuted });
    });
  }

  /** Two rows of 15 dots: done in the tone, today ringed, the rest empty. */
  dayDots(days: readonly ShareDayMark[], today: number, top: number): void {
    const size = (CONTENT_WIDTH - DOT_GAP * (DOTS_PER_ROW - 1)) / DOTS_PER_ROW;
    days.forEach((mark, index) => {
      const column = index % DOTS_PER_ROW;
      const row = Math.floor(index / DOTS_PER_ROW);
      const centerX = MARGIN + column * (size + DOT_GAP) + size / 2;
      const centerY = top + row * (size + DOT_GAP) + size / 2;
      this.dot(mark, centerX, centerY, size / 2, index + 1 === today);
    });
  }

  private dot(mark: ShareDayMark, x: number, y: number, radius: number, isToday: boolean): void {
    const fills: Record<ShareDayMark, string> = {
      done: this.palette.tone,
      partly: this.palette.toneDim,
      missed: this.palette.border,
      open: this.palette.border,
    };
    this.canvas.fillStyle = fills[mark];
    this.canvas.beginPath();
    this.canvas.arc(x, y, radius, 0, Math.PI * 2);
    this.canvas.fill();
    if (isToday) {
      this.canvas.lineWidth = 5;
      this.canvas.strokeStyle = this.palette.text;
      this.canvas.beginPath();
      this.canvas.arc(x, y, radius + 6, 0, Math.PI * 2);
      this.canvas.stroke();
    }
  }

  /** A line, the app's name with a small square in the tone, and `rightText`. */
  footer(rightText: string): void {
    const top = FOOTER_TOP;
    this.canvas.fillStyle = this.palette.border;
    this.canvas.fillRect(MARGIN, top, CONTENT_WIDTH, 3);

    this.canvas.fillStyle = this.palette.tone;
    this.roundedRect(MARGIN, top + 40, 40, 40, 10);
    this.canvas.fill();
    this.setFont(700, 36);
    this.text(SHARE_APP_NAME, MARGIN + 60, top + 60);

    this.setFont(600, 34);
    this.text(rightText, SHARE_IMAGE_WIDTH - MARGIN, top + 60, {
      color: this.palette.textMuted,
      align: 'right',
    });
  }

  private text(
    value: string,
    x: number,
    y: number,
    style: { color?: string; align?: CanvasTextAlign; baseline?: CanvasTextBaseline } = {},
  ): void {
    this.canvas.fillStyle = style.color ?? this.palette.text;
    this.canvas.textAlign = style.align ?? 'left';
    this.canvas.textBaseline = style.baseline ?? 'middle';
    this.canvas.fillText(value, x, y);
  }

  private setFont(weight: number, size: number): void {
    this.canvas.font = `${weight} ${size}px ${this.palette.fontFamily}`;
  }

  /** The largest size from `largest` down to `smallest` at which `value` fits `maxWidth`. */
  private fittingSize(value: string, maxWidth: number, largest: number, smallest: number): number {
    const fontWithoutSize = this.canvas.font;
    for (let size = largest; size > smallest; size -= 4) {
      this.canvas.font = fontWithoutSize.replace(/\d+px/, `${size}px`);
      if (this.canvas.measureText(value).width <= maxWidth) {
        return size;
      }
    }
    return smallest;
  }

  /** `value` as it is when it fits `maxWidth`, otherwise shortened and ending in …. */
  private cut(value: string, maxWidth: number): string {
    if (this.canvas.measureText(value).width <= maxWidth) {
      return value;
    }
    let shorter = value;
    while (shorter.length > 1 && this.canvas.measureText(`${shorter}…`).width > maxWidth) {
      shorter = shorter.slice(0, -1);
    }
    return `${shorter.trimEnd()}…`;
  }

  /** Splits `value` into lines that fit `maxWidth`; the last line ends in … if cut short. */
  private wrap(value: string, maxWidth: number, maxLines: number): string[] {
    const lines: string[] = [];
    let line = '';
    for (const word of value.split(/\s+/)) {
      const candidate = line ? `${line} ${word}` : word;
      if (this.canvas.measureText(candidate).width <= maxWidth || line === '') {
        line = candidate;
        continue;
      }
      lines.push(line);
      line = word;
      if (lines.length === maxLines) {
        break;
      }
    }
    if (lines.length < maxLines && line) {
      lines.push(line);
    } else if (lines.length === maxLines) {
      lines[maxLines - 1] = `${lines[maxLines - 1]}…`;
    }
    return lines;
  }

  private roundedRect(x: number, y: number, width: number, height: number, radius: number): void {
    const canvas = this.canvas;
    canvas.beginPath();
    canvas.moveTo(x + radius, y);
    canvas.arcTo(x + width, y, x + width, y + height, radius);
    canvas.arcTo(x + width, y + height, x, y + height, radius);
    canvas.arcTo(x, y + height, x, y, radius);
    canvas.arcTo(x, y, x + width, y, radius);
    canvas.closePath();
  }
}
