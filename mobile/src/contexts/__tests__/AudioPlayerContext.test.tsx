import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import type { AudioStatus } from 'expo-audio';

// Fake expo-audio player: capture the status listener so the test can drive
// load/playback state, and record play()/replace() calls.
jest.mock('expo-audio', () => {
  const listeners: Record<string, (s: unknown) => void> = {};
  const player = {
    play: jest.fn(),
    pause: jest.fn(),
    replace: jest.fn(),
    seekTo: jest.fn(() => Promise.resolve()),
    setPlaybackRate: jest.fn(),
    setActiveForLockScreen: jest.fn(),
    clearLockScreenControls: jest.fn(),
    remove: jest.fn(),
    shouldCorrectPitch: false,
    loop: false,
    addListener: jest.fn((evt: string, cb: (s: unknown) => void) => {
      listeners[evt] = cb;
      return { remove: jest.fn() };
    }),
    _emit: (evt: string, s: unknown) => listeners[evt] && listeners[evt](s),
  };
  return { __esModule: true, createAudioPlayer: jest.fn(() => player), __player: player };
});

jest.mock('@/audio/audioSession', () => ({ ensureBackgroundAudioMode: jest.fn() }));
// The library resolves a track to its CDN request (key + remote url).
jest.mock('@assets/audio-library', () => ({
  audioRemoteRequest: jest.fn(() => ({
    key: 'hash', ext: 'mp3', subdir: 'audio-library',
    remoteUrl: 'https://cdn.vedansh.app/audio-library/hash.mp3',
  })),
  hasRealAudio: jest.fn(() => true),
}));
// Plain cache: by default nothing is cached yet, so playTrack streams the
// remote url and kicks a fire-and-forget background download.
jest.mock('@/utils/assetCache', () => ({
  cachedFileUri: jest.fn(() => null),
  cachedAssetUri: jest.fn(async () => 'file:///doc/audio-library/hash.mp3'),
}));

import * as ExpoAudio from 'expo-audio';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { GitaLanguageProvider } from '@/data/gita/language';
import { audioRemoteRequest } from '@assets/audio-library';
import { AudioPlayerProvider, useAudioPlayerContext, useAudioPosition } from '@/contexts/AudioPlayerContext';
import { registerStopper, __resetPlaybackArbiter } from '@/audio/playbackArbiter';
import { AUDIO_TRACKS, type AudioTrack } from '@/data/audio/tracks';
import { cachedFileUri } from '@/utils/assetCache';

const mockCachedFileUri = cachedFileUri as jest.Mock;

const mockPlayer = (ExpoAudio as unknown as { __player: {
  play: jest.Mock;
  pause: jest.Mock;
  replace: jest.Mock;
  seekTo: jest.Mock;
  setPlaybackRate: jest.Mock;
  setActiveForLockScreen: jest.Mock;
  loop: boolean;
  _emit: (evt: string, s: Partial<AudioStatus>) => void;
} }).__player;

const track: AudioTrack = {
  id: 'hare-rama',
  titleHi: 'हरे राम',
  titleEn: 'Hare Rama',
  thumb: 'ह',
  artistEn: 'Mahamantra',
  deity: 'rama',
  kind: 'standalone',
  durationSec: 480,
};

let ctx: ReturnType<typeof useAudioPlayerContext>;
function Capture() {
  ctx = useAudioPlayerContext();
  return null;
}

// Flush pending promises (the async source resolve) inside act().
const tick = () => new Promise<void>((r) => setImmediate(r));

/** Select a track and let its async source resolve run to completion. */
async function playTrack(t: AudioTrack) {
  await act(async () => {
    ctx.playTrack(t);
    await tick();
  });
}

async function emitStatus(partial: Partial<AudioStatus>) {
  await act(async () => {
    mockPlayer._emit('playbackStatusUpdate', {
      isLoaded: false,
      playing: false,
      currentTime: 0,
      duration: 0,
      loop: false,
      didJustFinish: false,
      ...partial,
    } as AudioStatus);
    await tick(); // a status-driven auto-advance resolves its source here
  });
}

/** Load `t` and drive it to the "playing" state the auto-advance gate expects. */
async function startPlaying(t: AudioTrack) {
  await playTrack(t);
  await emitStatus({ isLoaded: true, playing: true, currentTime: 1, duration: t.durationSec ?? 100 });
}

/** Emit the end-of-track status for `t`. */
async function emitFinished(t: AudioTrack, extra: Partial<AudioStatus> = {}) {
  const duration = t.durationSec ?? 100;
  await emitStatus({ isLoaded: true, playing: false, currentTime: duration, duration, didJustFinish: true, ...extra });
}

beforeEach(async () => {
  await AsyncStorage.clear();
  mockPlayer.seekTo.mockClear();
  mockPlayer.setPlaybackRate.mockClear();
  mockPlayer.setActiveForLockScreen.mockClear();
  mockPlayer.play.mockClear();
  mockPlayer.pause.mockClear();
  mockPlayer.replace.mockClear();
  mockPlayer.loop = false;
});

// Every provider is unmounted after its test so its load-stall timer is cleared.
const mounted: TestRenderer.ReactTestRenderer[] = [];
afterEach(() => {
  act(() => { mounted.splice(0).forEach((tree) => tree.unmount()); });
});

function mount(lang: 'hi' | 'en' | 'gu' | 'kn' = 'hi', children: React.ReactNode = <Capture />) {
  act(() => {
    mounted.push(TestRenderer.create(
      <GitaLanguageProvider initialLang={lang}>
        <AudioPlayerProvider>{children}</AudioPlayerProvider>
      </GitaLanguageProvider>
    ));
  });
}

describe('AudioPlayerContext.playTrack', () => {
  test('defers play() until the new source reports loaded', async () => {
    mount();

    await playTrack(track);
    await playTrack(track); // a second tap while loading must share the pending request
    expect(mockPlayer.replace).toHaveBeenCalledTimes(1);
    // play() before the source loads is a no-op in expo-audio, so we must NOT
    // fire it yet — doing so is what left long tracks paused.
    expect(mockPlayer.play).not.toHaveBeenCalled();

    // Source finishes loading → now it's safe to start.
    await emitStatus({ isLoaded: true });
    expect(mockPlayer.play).toHaveBeenCalledTimes(1);

    // Subsequent status ticks must not re-trigger play (idempotent).
    await emitStatus({ isLoaded: true, playing: true, currentTime: 1 });
    expect(mockPlayer.play).toHaveBeenCalledTimes(1);
  });

  test('re-tapping the current track resumes immediately (already loaded)', async () => {
    mount();

    await playTrack(track);
    await emitStatus({ isLoaded: true });
    expect(mockPlayer.play).toHaveBeenCalledTimes(1);

    // Same track again → resume without waiting for a load event.
    await playTrack(track);
    expect(mockPlayer.play).toHaveBeenCalledTimes(2);
    expect(mockPlayer.replace).toHaveBeenCalledTimes(1); // not reloaded
  });

  test('claims playback so read-aloud and japam are silenced first', async () => {
    // On iOS the audio session mixes rather than interrupts, so without this a
    // spoken verse and a recorded bhajan would play simultaneously.
    __resetPlaybackArbiter();
    const stopTts = jest.fn();
    const stopJapam = jest.fn();
    registerStopper('tts', stopTts);
    registerStopper('japam', stopJapam);

    mount();
    await playTrack(track);

    expect(stopTts).toHaveBeenCalledTimes(1);
    expect(stopJapam).toHaveBeenCalledTimes(1);
  });

  test('pauses the outgoing track the moment a new one is selected', async () => {
    // Without an immediate pause the old track keeps playing while the new one
    // buffers.
    mount();
    await startPlaying(AUDIO_TRACKS[0]);
    mockPlayer.pause.mockClear();
    await playTrack(AUDIO_TRACKS[1]);
    expect(mockPlayer.pause).toHaveBeenCalled();
  });

  test('streams the CDN url when the track is not cached yet', async () => {
    mockCachedFileUri.mockReturnValueOnce(null);
    mount();
    await playTrack(track);
    // Hands the player the remote url so it starts buffering without waiting for
    // a full download.
    expect(mockPlayer.replace).toHaveBeenCalledWith({
      uri: 'https://cdn.vedansh.app/audio-library/hash.mp3',
    });
  });

  test('plays the local file when the track is already cached (offline, no stream)', async () => {
    mockCachedFileUri.mockReturnValueOnce('file:///doc/audio-library/hash.mp3');
    mount();
    await playTrack(track);
    expect(mockPlayer.replace).toHaveBeenCalledWith({
      uri: 'file:///doc/audio-library/hash.mp3',
    });
  });

  test('stop() before the source finishes buffering disarms the pending play', async () => {
    mount();
    await playTrack(track); // streaming; play deferred to the loaded-gate
    act(() => ctx.stop());
    mockPlayer.play.mockClear();
    // Buffering completes after stop — play must NOT fire.
    await emitStatus({ isLoaded: true });
    expect(mockPlayer.play).not.toHaveBeenCalled();
  });
});

describe('AudioPlayerContext end-of-track auto-advance', () => {
  // `hasRealAudio` is mocked true, so the playable set is the whole catalog.
  const first = AUDIO_TRACKS[0];
  const second = AUDIO_TRACKS[1];
  const last = AUDIO_TRACKS[AUDIO_TRACKS.length - 1];

  test('plays the next track when the current one finishes', async () => {
    mount();
    await startPlaying(first);
    expect(ctx.currentTrack?.id).toBe(first.id);

    await emitFinished(first);

    expect(ctx.currentTrack?.id).toBe(second.id);
    // The new source is loaded but not started until it reports ready.
    expect(mockPlayer.replace).toHaveBeenCalledTimes(2);
    await emitStatus({ isLoaded: true, currentTime: 0, duration: second.durationSec ?? 100 });
    expect(mockPlayer.play).toHaveBeenCalledTimes(2); // first track + auto-advanced one
  });

  test('advances only once per ending, even as end-position ticks repeat', async () => {
    mount();
    await startPlaying(first);

    await emitFinished(first);
    expect(ctx.currentTrack?.id).toBe(second.id);

    // Trailing ticks from the finished source must not skip a second track.
    await emitFinished(first);
    await emitFinished(first);
    expect(ctx.currentTrack?.id).toBe(second.id);
  });

  test('stays on the track when repeat is enabled', async () => {
    mount();
    await startPlaying(first);
    act(() => ctx.toggleLoop());
    expect(mockPlayer.loop).toBe(true);

    await emitFinished(first);

    // Native looping restarts the same track — no advance.
    expect(ctx.currentTrack?.id).toBe(first.id);
    expect(mockPlayer.replace).toHaveBeenCalledTimes(1);
  });

  test('detects the ending by position when didJustFinish is never emitted', async () => {
    mount();
    await startPlaying(first);

    // Some platforms stop reporting `didJustFinish`; position at duration with
    // playback stopped is the fallback signal.
    await emitFinished(first, { didJustFinish: false });

    expect(ctx.currentTrack?.id).toBe(second.id);
  });

  test('stops at the end of the library instead of wrapping to the top', async () => {
    mount();
    await startPlaying(last);

    await emitFinished(last);

    expect(ctx.currentTrack?.id).toBe(last.id);
    expect(mockPlayer.replace).toHaveBeenCalledTimes(1);
  });

  test('re-arms after the ending so the next track also auto-advances', async () => {
    mount();
    await startPlaying(first);

    await emitFinished(first);
    expect(ctx.currentTrack?.id).toBe(second.id);

    // Second track loads, plays through, and ends in turn.
    await emitStatus({ isLoaded: true, playing: true, currentTime: 1, duration: second.durationSec ?? 100 });
    await emitFinished(second);

    expect(ctx.currentTrack?.id).toBe(AUDIO_TRACKS[2].id);
  });
});

// Android ANR audit §6: the native constructor builds ExoPlayer on the main
// thread and emits from main, so launch must not create the player.
describe('AudioPlayerContext lazy native player', () => {
  const create = ExpoAudio.createAudioPlayer as jest.Mock;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { ensureBackgroundAudioMode } = require('@/audio/audioSession') as { ensureBackgroundAudioMode: jest.Mock };

  beforeEach(() => {
    create.mockClear();
    ensureBackgroundAudioMode.mockClear();
    __resetPlaybackArbiter();
  });

  test('mounting the provider creates no player and configures no audio session', () => {
    mount();
    expect(create).not.toHaveBeenCalled();
    expect(ensureBackgroundAudioMode).not.toHaveBeenCalled();
  });

  test('stop() from the arbiter never creates a player', () => {
    mount();
    act(() => ctx.stop());
    act(() => ctx.setRate(1.25));
    act(() => ctx.seekTo(10));
    expect(create).not.toHaveBeenCalled();
  });

  test('the first play creates exactly one player, configured and subscribed before replace', async () => {
    mount();
    const addListener = (mockPlayer as unknown as { addListener: jest.Mock }).addListener;
    addListener.mockClear();
    // A cached source can report loaded during replace(); it must not be lost.
    mockPlayer.replace.mockImplementationOnce(() => {
      expect(addListener).toHaveBeenCalledWith('playbackStatusUpdate', expect.any(Function));
    });
    await playTrack(track);
    expect(create).toHaveBeenCalledTimes(1);
    expect(ensureBackgroundAudioMode).toHaveBeenCalledTimes(1);
    expect(mockPlayer.replace).toHaveBeenCalledTimes(1);
    await playTrack(AUDIO_TRACKS.find((t) => t.id !== track.id) ?? track);
    expect(create).toHaveBeenCalledTimes(1);
  });
});

describe('AudioPlayerContext load failure (UX-01) and notices (UX-09)', () => {
  afterEach(() => { jest.useRealTimers(); });

  test('a track that never loads stops spinning, says so, and Retry reloads it', () => {
    jest.useFakeTimers();
    mount();
    act(() => ctx.playTrack(track));
    expect(ctx.isBuffering).toBe(true);
    expect(ctx.playbackNotice).toBeNull();

    act(() => { jest.advanceTimersByTime(15000); });
    expect(ctx.isBuffering).toBe(false);
    expect(ctx.playbackNotice).toBe('loadFailed');
    expect(mockPlayer.play).not.toHaveBeenCalled();

    mockPlayer.replace.mockClear();
    act(() => ctx.retryPlayback());
    expect(mockPlayer.replace).toHaveBeenCalledTimes(1); // reloaded, not a silent resume
    expect(ctx.playbackNotice).toBeNull();
    expect(ctx.isBuffering).toBe(true);
  });

  test('a source that loads late still starts and clears the message', () => {
    jest.useFakeTimers();
    mount();
    act(() => ctx.playTrack(track));
    act(() => { jest.advanceTimersByTime(15000); });
    expect(ctx.playbackNotice).toBe('loadFailed');
    act(() => mockPlayer._emit('playbackStatusUpdate', { isLoaded: true, playing: false, currentTime: 0, duration: 100, loop: false } as AudioStatus));
    expect(mockPlayer.play).toHaveBeenCalledTimes(1);
    expect(ctx.playbackNotice).toBeNull();
  });

  test('a prompt load never raises the message, and Stop cancels the timer', () => {
    jest.useFakeTimers();
    mount();
    act(() => ctx.playTrack(track));
    act(() => mockPlayer._emit('playbackStatusUpdate', { isLoaded: true, playing: true, currentTime: 0, duration: 100, loop: false } as AudioStatus));
    act(() => { jest.advanceTimersByTime(60000); });
    expect(ctx.playbackNotice).toBeNull();

    act(() => ctx.playTrack(AUDIO_TRACKS[1]));
    act(() => ctx.stop());
    act(() => { jest.advanceTimersByTime(60000); });
    expect(ctx.playbackNotice).toBeNull();
  });

  test('a track with no audio shows the no-audio notice instead of doing nothing', async () => {
    (audioRemoteRequest as jest.Mock).mockReturnValueOnce(null);
    mount();
    await playTrack(track);
    expect(ctx.currentTrack?.id).toBe(track.id);
    expect(ctx.playbackNotice).toBe('noAudio');
    expect(ctx.isBuffering).toBe(false);
    expect(mockPlayer.replace).not.toHaveBeenCalled();
  });
});

describe('AudioPlayerContext finished-track replay (BEH-12)', () => {
  test('re-tapping a finished track restarts from 0 instead of playing from the end', async () => {
    // The last track: nothing follows it, so playback simply stops at the end.
    const last = AUDIO_TRACKS[AUDIO_TRACKS.length - 1];
    mount();
    await startPlaying(last);
    await emitFinished(last, { didJustFinish: false });
    mockPlayer.seekTo.mockClear();
    mockPlayer.play.mockClear();
    await playTrack(last);
    expect(mockPlayer.seekTo).toHaveBeenCalledWith(0);
    expect(mockPlayer.play).toHaveBeenCalledTimes(1);
  });

  test('the play button on a finished track restarts it too, and mid-track resume does not seek', async () => {
    mount();
    await startPlaying(AUDIO_TRACKS[AUDIO_TRACKS.length - 1]);
    await emitFinished(AUDIO_TRACKS[AUDIO_TRACKS.length - 1]);
    mockPlayer.seekTo.mockClear();
    act(() => ctx.togglePlay());
    expect(mockPlayer.seekTo).toHaveBeenCalledWith(0);

    await emitStatus({ isLoaded: true, playing: false, currentTime: 30, duration: 100 });
    mockPlayer.seekTo.mockClear();
    act(() => ctx.togglePlay());
    expect(mockPlayer.seekTo).not.toHaveBeenCalled();
  });
});

describe('AudioPlayerContext persisted speed and repeat (BEH-12)', () => {
  const flushStorage = async () => { await act(async () => { await tick(); await tick(); }); };

  test('speed and repeat are saved when changed', async () => {
    mount();
    act(() => ctx.setRate(1.25));
    act(() => ctx.toggleLoop());
    await flushStorage();
    expect(JSON.parse((await AsyncStorage.getItem('@vedansh/audio-prefs')) as string)).toEqual({ rate: 1.25, loop: true });
  });

  test('a relaunch restores them and applies them to the first player', async () => {
    await AsyncStorage.setItem('@vedansh/audio-prefs', JSON.stringify({ rate: 1.5, loop: true }));
    mount();
    await flushStorage();
    expect(ctx.rate).toBe(1.5);
    expect(ctx.isLooping).toBe(true);
    mockPlayer.loop = false;
    await playTrack(track);
    expect(mockPlayer.loop).toBe(true);
    expect(mockPlayer.setPlaybackRate).toHaveBeenCalledWith(1.5, 'high');
  });

  test('corrupt or out-of-range saved prefs are ignored or clamped', async () => {
    await AsyncStorage.setItem('@vedansh/audio-prefs', JSON.stringify({ rate: 9, loop: 'yes' }));
    mount();
    await flushStorage();
    expect(ctx.rate).toBe(1.5);
    expect(ctx.isLooping).toBe(false);
    await AsyncStorage.setItem('@vedansh/audio-prefs', '{not json');
    mount();
    await flushStorage();
    expect(ctx.rate).toBeGreaterThan(0);
  });
});

describe('AudioPlayerContext lock-screen title (UX-10)', () => {
  test.each([
    ['hi', 'हरे राम'],
    ['en', 'Hare Rama'],
  ] as const)('uses the reading language (%s)', async (lang, expected) => {
    mount(lang);
    await playTrack(track);
    expect(mockPlayer.setActiveForLockScreen).toHaveBeenCalledWith(true, expect.objectContaining({ title: expected }));
  });

  test('gu/kn re-script the Devanagari title like the track list does', async () => {
    mount('gu');
    await playTrack(track);
    const title = mockPlayer.setActiveForLockScreen.mock.calls[0][1].title as string;
    expect(title).not.toBe('Hare Rama');
    expect(title).toMatch(/[઀-૿]/);
  });
});

describe('AudioPlayerContext position isolation (PERF-02)', () => {
  test('a position tick re-renders only position consumers, not action/track consumers', async () => {
    let actionRenders = 0;
    let positionRenders = 0;
    let lastPosition = -1;
    function ActionsOnly() { useAudioPlayerContext(); actionRenders++; return null; }
    function Progress() { lastPosition = useAudioPosition(); positionRenders++; return null; }
    mount('hi', <><Capture /><ActionsOnly /><Progress /></>);
    await startPlaying(track);
    const actionBefore = actionRenders;
    const positionBefore = positionRenders;
    const valueBefore = ctx;

    await emitStatus({ isLoaded: true, playing: true, currentTime: 2, duration: 480 });
    await emitStatus({ isLoaded: true, playing: true, currentTime: 2.5, duration: 480 });
    await emitStatus({ isLoaded: true, playing: true, currentTime: 3, duration: 480 });

    expect(lastPosition).toBe(3);
    expect(positionRenders).toBeGreaterThan(positionBefore);
    expect(actionRenders).toBe(actionBefore);
    expect(ctx).toBe(valueBefore); // the memoized value kept its identity
    expect('positionSec' in ctx).toBe(false);
  });
});

describe('W17: deity queue', () => {
  const krishna = AUDIO_TRACKS.filter((t) => t.deity === 'krishna');
  const lastKrishna = krishna[krishna.length - 1];

  test('next and previous stay within the deity the track was started from, wrapping inside it', async () => {
    mount();
    expect(krishna.length).toBeGreaterThan(2);
    await act(async () => { ctx.playTrack(krishna[0], { deity: 'krishna' }); await tick(); });
    await emitStatus({ isLoaded: true, playing: true, currentTime: 1, duration: 100 });
    for (let i = 1; i <= krishna.length; i++) {
      await act(async () => { ctx.skipToNext(); await tick(); });
      expect(ctx.currentTrack?.id).toBe(krishna[i % krishna.length].id);
      expect(ctx.currentTrack?.deity).toBe('krishna');
    }
    await act(async () => { ctx.skipToPrevious(); await tick(); });
    expect(ctx.currentTrack?.id).toBe(lastKrishna.id);
  });

  test('auto-advance stops at the end of the deity instead of rolling into another one', async () => {
    mount();
    await act(async () => { ctx.playTrack(lastKrishna, { deity: 'krishna' }); await tick(); });
    await emitStatus({ isLoaded: true, playing: true, currentTime: 1, duration: lastKrishna.durationSec ?? 100 });
    await emitFinished(lastKrishna);
    expect(ctx.currentTrack?.id).toBe(lastKrishna.id);
    // The same track without a filter rolls on through the whole library.
    const index = AUDIO_TRACKS.findIndex((t) => t.id === lastKrishna.id);
    if (index < AUDIO_TRACKS.length - 1) {
      await act(async () => { ctx.stop(); });
      await startPlaying(lastKrishna);
      await emitFinished(lastKrishna);
      expect(ctx.currentTrack?.id).toBe(AUDIO_TRACKS[index + 1].id);
    }
  });

  test('a track started without a filter, or after Stop, uses the whole library', async () => {
    mount();
    await act(async () => { ctx.playTrack(krishna[0], { deity: 'krishna' }); await tick(); });
    await act(async () => { ctx.stop(); });
    await startPlaying(AUDIO_TRACKS[0]);
    await act(async () => { ctx.skipToNext(); await tick(); });
    expect(ctx.currentTrack?.id).toBe(AUDIO_TRACKS[1].id);
  });
});

describe('W17: sleep timer', () => {
  beforeEach(() => { jest.useFakeTimers({ doNotFake: ['setImmediate', 'nextTick'] }).setSystemTime(new Date(2026, 11, 10, 22, 0, 0)); });
  afterEach(() => { jest.useRealTimers(); });
  const playing = (t: AudioTrack, currentTime: number) =>
    emitStatus({ isLoaded: true, playing: true, currentTime, duration: t.durationSec ?? 100 });

  test('pauses on the first status tick at or after the wall-clock deadline, with no timer of its own', async () => {
    mount();
    await startPlaying(track);
    // No long JS timer backs the sleep timer: nothing is scheduled for minutes ahead.
    const scheduled = jest.spyOn(global, 'setTimeout');
    await act(async () => { ctx.setSleepTimer(15); });
    expect(scheduled.mock.calls.filter(([, ms]) => typeof ms === 'number' && ms >= 60_000)).toEqual([]);
    scheduled.mockRestore();
    expect(ctx.sleepTimerEndsAt).toBe(Date.now() + 15 * 60_000);
    mockPlayer.pause.mockClear();

    jest.setSystemTime(Date.now() + 14 * 60_000 + 59_000);
    await playing(track, 30);
    expect(mockPlayer.pause).not.toHaveBeenCalled();

    // The clock jumps past the deadline (a suspended app): the next tick still pauses.
    jest.setSystemTime(Date.now() + 10 * 60_000);
    await playing(track, 31);
    expect(mockPlayer.pause).toHaveBeenCalledTimes(1);
    expect(ctx.sleepTimerEndsAt).toBeNull();
    expect(ctx.currentTrack?.id).toBe(track.id); // paused, not stopped

    await playing(track, 32);
    expect(mockPlayer.pause).toHaveBeenCalledTimes(1);
  });

  test('cancelling, and Stop, clear the deadline', async () => {
    mount();
    await startPlaying(track);
    await act(async () => { ctx.setSleepTimer(30); });
    await act(async () => { ctx.setSleepTimer(null); });
    expect(ctx.sleepTimerEndsAt).toBeNull();
    await act(async () => { ctx.setSleepTimer(30); });
    await act(async () => { ctx.stop(); });
    expect(ctx.sleepTimerEndsAt).toBeNull();
    mockPlayer.pause.mockClear();
    jest.setSystemTime(Date.now() + 60 * 60_000);
    await startPlaying(track);
    await playing(track, 5);
    expect(mockPlayer.pause).toHaveBeenCalledTimes(1); // only the outgoing-track pause in playTrack
  });

  test('the timer spans tracks, and an expired one does not cut off a later resume', async () => {
    mount();
    await startPlaying(track);
    await act(async () => { ctx.setSleepTimer(15); });
    const endsAt = ctx.sleepTimerEndsAt;
    await act(async () => { ctx.skipToNext(); await tick(); });
    expect(ctx.sleepTimerEndsAt).toBe(endsAt);
    // Paused by hand; the deadline passes while nothing ticks; then the user resumes.
    await emitStatus({ isLoaded: true, playing: false, currentTime: 5, duration: 100 });
    jest.setSystemTime(Date.now() + 20 * 60_000);
    mockPlayer.pause.mockClear();
    await act(async () => { ctx.togglePlay(); });
    expect(ctx.sleepTimerEndsAt).toBeNull();
    await emitStatus({ isLoaded: true, playing: true, currentTime: 6, duration: 100 });
    expect(mockPlayer.pause).not.toHaveBeenCalled();
  });

  test('nonsense durations are ignored or capped', async () => {
    mount();
    await act(async () => { ctx.setSleepTimer(Number.NaN); });
    expect(ctx.sleepTimerEndsAt).toBeNull();
    await act(async () => { ctx.setSleepTimer(-5); });
    expect(ctx.sleepTimerEndsAt).toBeNull();
    await act(async () => { ctx.setSleepTimer(1e9); });
    expect(ctx.sleepTimerEndsAt).toBe(Date.now() + 24 * 60 * 60_000);
  });
});
