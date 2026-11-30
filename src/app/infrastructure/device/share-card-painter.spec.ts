import { DayShareCard, CompletionShareCard, ShareDayMark, SharePalette } from '../../application';
import {
  paintShareCard,
  ShareCanvas,
  SHARE_IMAGE_HEIGHT,
  SHARE_IMAGE_WIDTH,
} from './share-card-painter';

const PALETTE: SharePalette = {
  background: '#fff6f0',
  surface: '#ffffff',
  border: '#f3dcd3',
  text: '#3b2f3a',
  textMuted: '#6e5f68',
  tone: '#6cb8f0',
  toneDim: '#ddeefc',
  toneInk: '#1d4f78',
  fontFamily: 'Nunito',
};

const DAYS: ShareDayMark[] = Array.from({ length: 30 }, (_, index) =>
  index < 8 ? 'done' : 'open',
);

const WATER_DAY: DayShareCard = {
  kind: 'day',
  challengeName: 'Drink more water',
  category: { label: 'Water Drinking', icon: '💧' },
  days: DAYS,
  dayNumber: 8,
  headline: '8',
  headlineSuffix: 'of 8 glasses',
  summary: '8 of 8 glasses ✅',
  note: 'Kept a bottle on my desk',
  currentStreak: 5,
  goal: '8 glasses a day',
};

const SQUAT_DONE: CompletionShareCard = {
  kind: 'completion',
  challengeName: 'Wall Squat',
  category: { label: 'Exercise', icon: '' },
  days: DAYS,
  dateRange: '1 Nov → 30 Nov',
  goal: 'target 1:00',
  daysComplete: 28,
  stats: [
    { label: 'Best', value: '1:42' },
    { label: 'Average', value: '1:11' },
    { label: 'Longest streak', value: '12 days' },
  ],
  highlight: 'Best hold 1:42.',
};

/** A stand-in canvas that remembers the text written and the colours used. */
class RecordingCanvas implements ShareCanvas {
  fillStyle: string | CanvasGradient | CanvasPattern = '';
  strokeStyle: string | CanvasGradient | CanvasPattern = '';
  lineWidth = 1;
  lineCap: CanvasLineCap = 'butt';
  font = '10px sans-serif';
  textAlign: CanvasTextAlign = 'left';
  textBaseline: CanvasTextBaseline = 'alphabetic';
  readonly texts: { text: string; color: string; font: string }[] = [];
  readonly fills: string[] = [];
  readonly rects: number[][] = [];
  dotCount = 0;

  fillText(text: string): void {
    this.texts.push({ text, color: String(this.fillStyle), font: this.font });
  }
  /** Every character is half as wide as the font size. */
  measureText(text: string): TextMetrics {
    const size = Number(/(\d+)px/.exec(this.font)?.[1] ?? 10);
    return { width: text.length * size * 0.5 } as TextMetrics;
  }
  fillRect(...rect: number[]): void {
    this.rects.push(rect);
    this.fills.push(String(this.fillStyle));
  }
  fill(): void {
    this.fills.push(String(this.fillStyle));
  }
  arc(): void {
    this.dotCount++;
  }
  beginPath(): void {}
  closePath(): void {}
  moveTo(): void {}
  lineTo(): void {}
  arcTo(): void {}
  stroke(): void {}

  textOf(text: string) {
    return this.texts.find((each) => each.text === text);
  }
}

/** BR-31: the share picture. */
describe('paintShareCard', () => {
  it('fills the whole 1080 × 1350 picture with the look’s background first', () => {
    const canvas = new RecordingCanvas();

    paintShareCard(canvas, WATER_DAY, PALETTE, { includeNote: false });

    expect(canvas.rects[0]).toEqual([0, 0, SHARE_IMAGE_WIDTH, SHARE_IMAGE_HEIGHT]);
    expect(canvas.fills[0]).toBe('#fff6f0');
  });

  it('writes the category, day, name, result, streak and app name of a check-in', () => {
    const canvas = new RecordingCanvas();

    paintShareCard(canvas, WATER_DAY, PALETTE, { includeNote: false });

    const texts = canvas.texts.map((each) => each.text);
    expect(texts).toEqual([
      '💧 WATER DRINKING',
      'Day 8 / 30',
      'Drink more water',
      '8',
      'of 8 glasses',
      '30 Days Challenges',
      '🔥 5-day streak',
    ]);
    expect(canvas.textOf('💧 WATER DRINKING')?.color).toBe(PALETTE.toneInk);
    expect(canvas.textOf('8')?.font).toBe('800 280px Nunito');
  });

  it('draws one dot per challenge day', () => {
    const canvas = new RecordingCanvas();

    paintShareCard(canvas, WATER_DAY, PALETTE, { includeNote: false });

    // 30 dots, plus the ring around today's dot
    expect(canvas.dotCount).toBe(31);
  });

  it('adds the note only when the user switched it on', () => {
    const withoutNote = new RecordingCanvas();
    const withNote = new RecordingCanvas();

    paintShareCard(withoutNote, WATER_DAY, PALETTE, { includeNote: false });
    paintShareCard(withNote, WATER_DAY, PALETTE, { includeNote: true });

    expect(withoutNote.textOf('“Kept a bottle on my desk”')).toBeUndefined();
    expect(withNote.textOf('“Kept a bottle on my desk”')?.color).toBe(PALETTE.textMuted);
  });

  it('cuts a long note to two lines', () => {
    const canvas = new RecordingCanvas();
    const longNote = 'word '.repeat(80).trim();

    paintShareCard(canvas, { ...WATER_DAY, note: longNote }, PALETTE, { includeNote: true });

    const noteLines = canvas.texts.filter((each) => each.text.includes('word'));
    expect(noteLines).toHaveLength(2);
    expect(noteLines[1].text.endsWith('…')).toBe(true);
  });

  it('makes a big time smaller so it fits beside its target', () => {
    const canvas = new RecordingCanvas();
    const timed = { ...WATER_DAY, headline: '12:34', headlineSuffix: 'target 10:00' };

    paintShareCard(canvas, timed, PALETTE, { includeNote: false });

    const headlineSize = Number(/(\d+)px/.exec(canvas.textOf('12:34')!.font)![1]);
    const suffixWidth = 'target 10:00'.length * 64 * 0.5;
    expect(headlineSize).toBeLessThan(280);
    expect(5 * headlineSize * 0.5 + 20 + suffixWidth).toBeLessThanOrEqual(912);
  });

  it('makes a long challenge name smaller so it fits', () => {
    const canvas = new RecordingCanvas();
    const name = 'A very long challenge name here';

    paintShareCard(canvas, { ...WATER_DAY, challengeName: name }, PALETTE, { includeNote: false });

    const size = Number(/(\d+)px/.exec(canvas.textOf(name)!.font)![1]);
    expect(size).toBeLessThan(84);
    expect(name.length * size * 0.5).toBeLessThanOrEqual(800);
  });

  it('writes the ring total and the three numbers of a completed challenge', () => {
    const canvas = new RecordingCanvas();

    paintShareCard(canvas, SQUAT_DONE, PALETTE, { includeNote: false });

    const texts = canvas.texts.map((each) => each.text);
    expect(texts).toEqual([
      'EXERCISE',
      '1 Nov → 30 Nov',
      'Wall Squat',
      '28/30',
      'DAYS',
      '1:42',
      'BEST',
      '1:11',
      'AVERAGE',
      '12 days',
      'LONGEST STREAK',
      '30 Days Challenges',
      'Completed 🏆',
    ]);
  });
});
