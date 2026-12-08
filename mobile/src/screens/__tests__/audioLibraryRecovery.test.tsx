import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { Platform } from 'react-native';
import { createAudioPlayer, type AudioStatus } from 'expo-audio';
import { audioRemoteRequest } from '@assets/audio-library';
import { AudioPlayerProvider } from '@/contexts/AudioPlayerContext';
import { GitaLanguageProvider } from '@/data/gita/language';
import { cachedFileUri, cachedAssetUri } from '@/utils/assetCache';
import AudioLibraryScreen from '../audio/AudioLibraryScreen';
import NowPlayingScreen from '../audio/NowPlayingScreen';

jest.mock('@react-navigation/native', () => ({ useNavigation: () => ({}) }));
jest.mock('@/utils/assetCache', () => ({
  cachedFileUri: jest.fn(),
  cachedAssetUri: jest.fn(async () => { throw new Error('offline'); }),
}));

let tree: TestRenderer.ReactTestRenderer;
beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  jest.replaceProperty(Platform, 'OS', 'android');
  jest.mocked(cachedFileUri).mockReturnValue(null);
});

afterEach(() => {
  act(() => tree?.unmount());
  jest.restoreAllMocks();
  jest.useRealTimers();
});

test.each(['remote', 'cached'] as const)(
  'an interrupted Android load offers Retry and starts the %s recording once when ready',
  async (source) => {
    await act(async () => {
      tree = TestRenderer.create(
        <GitaLanguageProvider initialLang="en">
          <AudioPlayerProvider>
            <AudioLibraryScreen />
            <NowPlayingScreen />
          </AudioPlayerProvider>
        </GitaLanguageProvider>
      );
    });
    const buttons = () => tree.root.findAll(node => typeof node.props.onPress === 'function');
    const card = buttons().find(node => node.props.accessibilityLabel === 'Play Gayatri Mantra. Bhajan.')!;
    expect(buttons().map(node => node.props.accessibilityLabel)).toContain('Play Gayatri Mantra. Bhajan.');
    act(() => card.props.onPress());
    const player = jest.mocked(createAudioPlayer).mock.results[0].value;
    const emit = (status: Partial<AudioStatus>) => act(() => player.addListener.mock.calls[0][1]({
      currentTime: 0, duration: 0, playing: false, ...status,
    }));
    const request = audioRemoteRequest('gayatri-mantra')!;
    expect(player.replace).toHaveBeenCalledWith({ uri: request.remoteUrl });

    // expo-audio Android merges onIsLoadingChanged(false) into currentStatus:
    // isLoaded becomes true even if a failed preparation left ExoPlayer idle.
    emit({ playbackState: 'idle', isLoaded: true });
    emit({ playbackState: 'idle', isLoaded: false });
    act(() => jest.advanceTimersByTime(15000));
    const retry = buttons().find(node => node.props.testID === 'now-playing-retry');
    expect(retry).toBeDefined();
    expect(player.play).not.toHaveBeenCalled();

    const local = 'file:///documents/' + request.subdir + '/' + request.key + '.' + request.ext;
    if (source === 'cached') jest.mocked(cachedFileUri).mockReturnValue(local);
    act(() => retry!.props.onPress());
    expect(player.replace).toHaveBeenCalledTimes(2);
    expect(player.replace).toHaveBeenLastCalledWith({ uri: source === 'cached' ? local : request.remoteUrl });
    expect(cachedAssetUri).toHaveBeenCalledTimes(source === 'cached' ? 1 : 2);
    emit({ playbackState: 'ready', isLoaded: true });
    emit({ playbackState: 'ready', isLoaded: true, playing: true, currentTime: 1 });
    expect(player.play).toHaveBeenCalledTimes(1);
    expect(createAudioPlayer).toHaveBeenCalledTimes(1);
  }
);
