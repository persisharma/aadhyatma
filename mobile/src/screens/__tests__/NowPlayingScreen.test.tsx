import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { BackHandler, ScrollView, StyleSheet, Text } from 'react-native';
import { GitaLanguageProvider } from '@/data/gita/language';
import type { AudioTrack } from '@/data/audio/tracks';

jest.mock('react-native-svg', () => {
  const ReactLib = require('react');
  const { View } = require('react-native');
  const mk = () => (props: Record<string, unknown>) =>
    ReactLib.createElement(View, props, props.children as React.ReactNode);
  const Svg = mk();
  return { __esModule: true, default: Svg, Svg, Path: mk(), Circle: mk(), Ellipse: mk(), Line: mk(), G: mk() };
});

jest.mock('@/contexts/AudioPlayerContext', () => ({
  SKIP_SECONDS: 15,
  useAudioPlayerContext: jest.fn(),
  useAudioPosition: () => 0,
}));

import { useAudioPlayerContext } from '@/contexts/AudioPlayerContext';
import NowPlayingScreen from '../audio/NowPlayingScreen';

const mockUse = useAudioPlayerContext as jest.Mock;

const gayatri: AudioTrack = {
  id: 'gayatri-mantra',
  titleHi: 'गायत्री मंत्र',
  titleEn: 'Gayatri Mantra',
  thumb: 'गा',
  artistEn: 'Mantra',
  deity: 'savitr',
  kind: 'standalone',
  durationSec: 193,
};

function state(overrides: Record<string, unknown> = {}) {
  return {
    currentTrack: gayatri,
    nowPlayingOpen: true,
    isPlaying: false,
    positionSec: 0,
    durationSec: gayatri.durationSec ?? 0,
    isLooping: false,
    togglePlay: jest.fn(),
    seekTo: jest.fn(),
    skipBy: jest.fn(),
    skipToNext: jest.fn(),
    skipToPrevious: jest.fn(),
    toggleLoop: jest.fn(),
    closeNowPlaying: jest.fn(),
    rate: 1,
    setRate: jest.fn(),
    sleepTimerEndsAt: null,
    setSleepTimer: jest.fn(),
    ...overrides,
  };
}

function render(lang: 'hi' | 'en' | 'gu' | 'kn' = 'en'): TestRenderer.ReactTestRenderer {
  let tree!: TestRenderer.ReactTestRenderer;
  act(() => {
    tree = TestRenderer.create(
      <GitaLanguageProvider initialLang={lang}>
        <NowPlayingScreen />
      </GitaLanguageProvider>
    );
  });
  return tree;
}

function labels(tree: TestRenderer.ReactTestRenderer): string[] {
  return tree.root
    .findAll((n) => typeof n.props?.accessibilityLabel === 'string')
    .map((n) => n.props.accessibilityLabel as string);
}

function textOf(tree: TestRenderer.ReactTestRenderer): string {
  return tree.root
    .findAllByType(Text)
    .map((n) => n.props.children)
    .flat(Number.POSITIVE_INFINITY)
    .join(' ');
}

describe('NowPlayingScreen', () => {
  test('shows the −15/+15 skip buttons alongside prev/next on a short mantra', () => {
    mockUse.mockReturnValue(state({ durationSec: 193 }));
    const l = labels(render());
    expect(l).toContain('Previous track');
    expect(l).toContain('Next track');
    expect(l).toContain('Rewind 15 seconds');
    expect(l).toContain('Forward 15 seconds');
  });

  test('shows the −15/+15 skip buttons on a long recitation too', () => {
    mockUse.mockReturnValue(state({ durationSec: 1920 }));
    const l = labels(render());
    expect(l).toContain('Rewind 15 seconds');
    expect(l).toContain('Forward 15 seconds');
  });

  test('keeps the loop toggle but drops tempo and download controls', () => {
    mockUse.mockReturnValue(state());
    const l = labels(render());
    expect(l).toContain('Toggle loop');
    expect(l).not.toContain('Slower');
    expect(l).not.toContain('Faster');
    expect(l.some((x) => /offline|Save/i.test(x))).toBe(false);
  });

  test('subtitle reads "<label> · <deity>"', () => {
    mockUse.mockReturnValue(state());
    expect(textOf(render())).toContain('Mantra · Maa Gayatri');
  });

  test('keeps long titles and every transport control in a scrollable body, with minimize outside it', () => {
    const currentTrack = { ...gayatri, titleEn: 'Gayatri Mantra — complete recitation and extended chanting' };
    mockUse.mockReturnValue(state({ currentTrack }));
    const tree = render();
    const scroll = tree.root.findByType(ScrollView);
    expect(scroll.props.testID).toBe('now-playing-scroll');
    expect(scroll.findAllByType(Text).find(node => node.props.children === currentTrack.titleEn)!.props.numberOfLines).toBeUndefined();
    expect(scroll.findAll(node => typeof node.props.onPress === 'function').some(node => node.props.accessibilityLabel === 'Toggle loop')).toBe(true);
    expect(scroll.findAll(node => typeof node.props.onPress === 'function').some(node => node.props.accessibilityLabel === 'Minimize player')).toBe(false);
    act(() => tree.unmount());
  });

  test('playback, skip, repeat, seek and minimize callbacks survive the scroll wrapper', () => {
    const value = state({ durationSec: 200 });
    mockUse.mockReturnValue(value);
    const tree = render();
    const button = (label: string) => tree.root.findAll(node => typeof node.props.onPress === 'function').find(node => node.props.accessibilityLabel === label)!;
    for (const label of ['Play', 'Previous track', 'Next track', 'Toggle loop', 'Minimize player']) act(() => button(label).props.onPress());
    act(() => button('Rewind 15 seconds').props.onPress());
    act(() => button('Forward 15 seconds').props.onPress());
    expect(value.togglePlay).toHaveBeenCalledTimes(1);
    expect(value.skipToPrevious).toHaveBeenCalledTimes(1);
    expect(value.skipToNext).toHaveBeenCalledTimes(1);
    expect(value.toggleLoop).toHaveBeenCalledTimes(1);
    expect(value.closeNowPlaying).toHaveBeenCalledTimes(1);
    expect(value.skipBy.mock.calls).toEqual([[-15], [15]]);
    // The seek bar is draggable since W17: a tap is a grant followed by a release.
    const seek = () => tree.root.findAll(node => node.props.testID === 'now-playing-seek')[0];
    expect(seek().props.accessibilityLabel).toBe('Seek');
    act(() => seek().props.onLayout({ nativeEvent: { layout: { width: 240 } } }));
    expect(seek().props.onStartShouldSetResponder()).toBe(true);
    act(() => seek().props.onResponderGrant({ nativeEvent: { locationX: 60 } }));
    act(() => seek().props.onResponderRelease({ nativeEvent: { locationX: 60 } }));
    expect(value.seekTo).toHaveBeenCalledWith(50);
    act(() => tree.unmount());
  });

  test('UX-05: control labels follow the reading language; play/pause stays English for e2e', () => {
    mockUse.mockReturnValue(state());
    for (const lang of ['hi', 'gu', 'kn'] as const) {
      const l = labels(render(lang));
      for (const english of ['Previous track', 'Next track', 'Rewind 15 seconds', 'Forward 15 seconds', 'Toggle loop', 'Minimize player', 'Seek']) {
        expect(l).not.toContain(english);
      }
      expect(l).toContain('Play');
    }
    expect(labels(render('hi'))).toContain('पिछला ट्रैक');
  });

  test('UX-01: a stalled load shows the message and a Retry that reloads the track', () => {
    const retryPlayback = jest.fn();
    mockUse.mockReturnValue(state({ playbackNotice: 'loadFailed', retryPlayback }));
    const tree = render('en');
    expect(textOf(tree)).toContain('Couldn’t load this track');
    act(() => tree.root.findByProps({ testID: 'now-playing-retry' }).props.onPress());
    expect(retryPlayback).toHaveBeenCalledTimes(1);
  });

  test('UX-09: no-audio track says so, with no retry', () => {
    mockUse.mockReturnValue(state({ playbackNotice: 'noAudio' }));
    const tree = render('en');
    expect(textOf(tree)).toContain('isn’t available yet');
    expect(tree.root.findAllByProps({ testID: 'now-playing-retry' })).toHaveLength(0);
  });

  describe('W17 controls', () => {
    const byId = (tree: TestRenderer.ReactTestRenderer, id: string) => tree.root.findAll((n) => n.props.testID === id)[0];

    test('dragging the seek bar scrubs locally and seeks once, on release', () => {
      const value = state({ durationSec: 200 });
      mockUse.mockReturnValue(value);
      const tree = render();
      const seek = () => byId(tree, 'now-playing-seek');
      expect(StyleSheet.flatten(seek().props.style).height).toBe(44);
      act(() => seek().props.onLayout({ nativeEvent: { layout: { width: 200 } } }));
      act(() => seek().props.onResponderGrant({ nativeEvent: { locationX: 20 } }));
      act(() => seek().props.onResponderMove({ nativeEvent: { locationX: 90 } }));
      act(() => seek().props.onResponderMove({ nativeEvent: { locationX: 150 } }));
      expect(value.seekTo).not.toHaveBeenCalled();
      expect(textOf(tree)).toContain('2:30');
      expect(seek().props.accessibilityValue.now).toBe(150);
      // Past the right edge clamps to the end of the track.
      act(() => seek().props.onResponderRelease({ nativeEvent: { locationX: 900 } }));
      expect(value.seekTo.mock.calls).toEqual([[200]]);
      expect(seek().props.onResponderTerminationRequest()).toBe(false);
      // A cancelled gesture seeks nowhere.
      act(() => seek().props.onResponderGrant({ nativeEvent: { locationX: 20 } }));
      act(() => seek().props.onResponderTerminate());
      expect(value.seekTo).toHaveBeenCalledTimes(1);
      act(() => tree.unmount());
    });

    test('the seek bar ignores touches before it is measured or the duration is known', () => {
      const value = state({ durationSec: 0 });
      mockUse.mockReturnValue(value);
      const tree = render();
      expect(byId(tree, 'now-playing-seek').props.onStartShouldSetResponder()).toBe(false);
      act(() => tree.unmount());
    });

    test('screen-reader users step the position by the skip interval', () => {
      const value = state();
      mockUse.mockReturnValue(value);
      const tree = render();
      act(() => byId(tree, 'now-playing-seek').props.onAccessibilityAction({ nativeEvent: { actionName: 'increment' } }));
      act(() => byId(tree, 'now-playing-seek').props.onAccessibilityAction({ nativeEvent: { actionName: 'decrement' } }));
      expect(value.skipBy.mock.calls).toEqual([[15], [-15]]);
      act(() => tree.unmount());
    });

    test('the speed chip shows the saved rate and steps it through setRate', () => {
      const value = state({ rate: 1 });
      mockUse.mockReturnValue(value);
      const tree = render();
      expect(textOf(tree)).toContain('1×');
      expect(byId(tree, 'now-playing-speed').props.accessibilityLabel).toBe('Speed 1×, tap to change');
      act(() => byId(tree, 'now-playing-speed').props.onPress());
      expect(value.setRate).toHaveBeenCalledWith(1.25);
      act(() => tree.unmount());
      mockUse.mockReturnValue(state({ rate: 1.5, setRate: value.setRate }));
      const fast = render();
      act(() => byId(fast, 'now-playing-speed').props.onPress());
      expect(value.setRate).toHaveBeenLastCalledWith(0.75);
      act(() => fast.unmount());
    });

    test('the sleep chip cycles off → 15 → … → off and shows the minutes left', () => {
      jest.useFakeTimers().setSystemTime(new Date(2026, 11, 10, 22, 0, 0));
      try {
        const value = state();
        mockUse.mockReturnValue(value);
        const off = render();
        expect(byId(off, 'now-playing-sleep').props.accessibilityState).toEqual({ selected: false });
        act(() => byId(off, 'now-playing-sleep').props.onPress());
        expect(value.setSleepTimer).toHaveBeenLastCalledWith(15);
        act(() => off.unmount());

        mockUse.mockReturnValue(state({ sleepTimerEndsAt: Date.now() + 14.2 * 60_000, setSleepTimer: value.setSleepTimer }));
        const on = render('hi');
        expect(textOf(on)).toContain('15 मि');
        expect(byId(on, 'now-playing-sleep').props.accessibilityLabel).toContain('15 मिनट में रुकेगा');
        act(() => byId(on, 'now-playing-sleep').props.onPress());
        expect(value.setSleepTimer).toHaveBeenLastCalledWith(30);
        act(() => on.unmount());

        mockUse.mockReturnValue(state({ sleepTimerEndsAt: Date.now() + 60 * 60_000, setSleepTimer: value.setSleepTimer }));
        const last = render();
        act(() => byId(last, 'now-playing-sleep').props.onPress());
        expect(value.setSleepTimer).toHaveBeenLastCalledWith(null);
        act(() => last.unmount());
      } finally {
        jest.useRealTimers();
      }
    });
  });
});

// W3 — the surface is an absolute-fill view at the app root, not a route, so
// Android's hardware Back used to act on the hidden screen underneath.
describe('NowPlayingScreen — Android hardware Back', () => {
  type Handler = () => boolean | null | undefined;
  let handlers: Handler[] = [];
  let addSpy: jest.SpyInstance;

  beforeEach(() => {
    handlers = [];
    addSpy = jest.spyOn(BackHandler, 'addEventListener').mockImplementation(((_event: string, handler: Handler) => {
      handlers.push(handler);
      return {
        remove: () => {
          handlers = handlers.filter((h) => h !== handler);
        },
      };
    }) as never);
  });
  afterEach(() => addSpy.mockRestore());

  it('closes the surface and consumes the press while open', () => {
    const closeNowPlaying = jest.fn();
    mockUse.mockReturnValue(state({ closeNowPlaying }));
    const tree = render();
    expect(handlers).toHaveLength(1);
    expect(addSpy).toHaveBeenCalledWith('hardwareBackPress', expect.any(Function));
    // `true` stops the press reaching the navigator underneath.
    expect(handlers[0]()).toBe(true);
    expect(closeNowPlaying).toHaveBeenCalledTimes(1);
    act(() => tree.unmount());
  });

  it('does not listen while closed, so Back reaches the screen underneath', () => {
    mockUse.mockReturnValue(state({ nowPlayingOpen: false }));
    const tree = render();
    expect(handlers).toHaveLength(0);
    act(() => tree.unmount());
  });

  it('does not listen when there is no track to show', () => {
    mockUse.mockReturnValue(state({ currentTrack: null }));
    const tree = render();
    expect(handlers).toHaveLength(0);
    act(() => tree.unmount());
  });

  it('unsubscribes when the surface closes and when it unmounts', () => {
    mockUse.mockReturnValue(state());
    const tree = render();
    expect(handlers).toHaveLength(1);
    mockUse.mockReturnValue(state({ nowPlayingOpen: false }));
    act(() =>
      tree.update(
        <GitaLanguageProvider initialLang="en">
          <NowPlayingScreen />
        </GitaLanguageProvider>
      )
    );
    expect(handlers).toHaveLength(0);

    mockUse.mockReturnValue(state());
    act(() =>
      tree.update(
        <GitaLanguageProvider initialLang="en">
          <NowPlayingScreen />
        </GitaLanguageProvider>
      )
    );
    expect(handlers).toHaveLength(1);
    act(() => tree.unmount());
    expect(handlers).toHaveLength(0);
  });
});
