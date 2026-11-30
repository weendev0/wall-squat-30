import { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  DeleteAttemptUseCase,
  ExportHistoryCsvUseCase,
  GetSessionHistoryUseCase,
  GetTimedOverviewsUseCase,
  MarkCelebrationShownUseCase,
  RecordAttemptUseCase,
  ResetHistoryUseCase,
  RestartChallengeUseCase,
  StartChallengeUseCase,
} from '../application';
import { BrowserFileSharer } from '../infrastructure/device/browser-file-sharer';
import { BrowserResultSharer } from '../infrastructure/device/browser-result-sharer';
import { CanvasShareImageRenderer } from '../infrastructure/device/canvas-share-image-renderer';
import { BrowserScreenWakeLock } from '../infrastructure/device/browser-screen-wake-lock';
import { WebAudioSoundPlayer } from '../infrastructure/device/web-audio-sound-player';
import {
  FILE_SHARER,
  RESULT_SHARER,
  SHARE_IMAGE_RENDERER,
  provideWallSquat,
  SCREEN_WAKE_LOCK,
  SOUND_PLAYER,
  WALL_SQUAT_DATABASE,
} from './provide-wall-squat';

describe('provideWallSquat', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideWallSquat()] });
  });

  afterEach(async () => {
    await TestBed.inject(WALL_SQUAT_DATABASE).delete();
  });

  const useCases: Type<unknown>[] = [
    StartChallengeUseCase,
    GetTimedOverviewsUseCase,
    GetSessionHistoryUseCase,
    RecordAttemptUseCase,
    DeleteAttemptUseCase,
    MarkCelebrationShownUseCase,
    ResetHistoryUseCase,
    RestartChallengeUseCase,
    ExportHistoryCsvUseCase,
  ];

  it.each(useCases)('provides %o', (useCase) => {
    expect(TestBed.inject(useCase)).toBeInstanceOf(useCase);
  });

  it('provides the sound and screen-awake services of the browser', () => {
    expect(TestBed.inject(SOUND_PLAYER)).toBeInstanceOf(WebAudioSoundPlayer);
    expect(TestBed.inject(SCREEN_WAKE_LOCK)).toBeInstanceOf(BrowserScreenWakeLock);
    expect(TestBed.inject(FILE_SHARER)).toBeInstanceOf(BrowserFileSharer);
  });

  it('provides the result sharing of the browser', () => {
    expect(TestBed.inject(RESULT_SHARER)).toBeInstanceOf(BrowserResultSharer);
    expect(TestBed.inject(SHARE_IMAGE_RENDERER)).toBeInstanceOf(CanvasShareImageRenderer);
  });

  it('wires the use cases to real storage end to end', async () => {
    const challenge = await TestBed.inject(StartChallengeUseCase).execute();
    await TestBed.inject(RecordAttemptUseCase).execute({
      challengeId: challenge.id,
      durationSeconds: 61,
      source: 'timer',
    });

    const [overview] = await TestBed.inject(GetTimedOverviewsUseCase).execute();

    expect(overview.todayDayNumber).toBe(1);
    expect(overview.days[0].status).toBe('complete');
  });
});
