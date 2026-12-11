import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import { ThemeProvider } from '@/theme/ThemeContext';
import { GitaLanguageProvider } from '@/data/gita/language';
import { ReadingProgressProvider } from '@/contexts/ReadingProgressContext';
import ReaderPageCounter from '@/components/ReaderPageCounter';
import { ShareProvider } from '@/utils/shareVerse';
import HomeStackNavigator from '../HomeStackNavigator';
import type { HomeStackParamList } from '../types';

// Keep the real nested routers and route descriptors. Replace only the native
// stack view so the test can drive link, header Back and root Back under Jest.
jest.mock('@react-navigation/native-stack', () => {
  const React = require('react');
  const { createNavigatorFactory, useNavigationBuilder, StackRouter } = require('@react-navigation/native');
  function Stack(props: object) {
    const { state, descriptors, NavigationContent } = useNavigationBuilder(StackRouter, props);
    return React.createElement(NavigationContent, null, state.routes.map((route: { key: string }) =>
      React.createElement(React.Fragment, { key: route.key }, descriptors[route.key].render())));
  }
  return { createNativeStackNavigator: createNavigatorFactory(Stack) };
});

const mockReaderGate = React.createContext(false);
jest.mock('../lazyScreen', () => ({
  lazyScreen: (name: string) => name === 'ChalisaReader' ? (props: object) => {
    const React = require('react');
    const Reader = require('@/screens/ChalisaReaderScreen').default;
    return React.useContext(mockReaderGate) ? React.createElement(Reader, props) : null;
  } : () => null,
}));
jest.mock('@/screens/HomeScreen', () => (props: object) => {
  const React = require('react');
  const Featured = require('@/components/home/FeaturedReadings').default;
  return React.createElement(Featured, { ...props, width: 360, largeText: false, launcherHeight: 72 });
});
jest.mock('@/contexts/AudioPlayerContext', () => ({
  useAudioPlayerContext: () => ({ playTrack: jest.fn(), openNowPlaying: jest.fn() }),
}));
jest.mock('react-native-webview', () => ({WebView:'WebView'}));
jest.mock('@/components/DailyBhaktiNudge', () => () => null);
jest.mock('react-native-view-shot', () => ({ captureRef: jest.fn() }));
jest.mock('expo-sharing', () => ({ isAvailableAsync: jest.fn(async () => false) }));
jest.mock('expo-linear-gradient', () => ({ LinearGradient: require('react-native').View }));


const key = '@vedansh/reading-progress';
const id = 'hanuman-chalisa';
const cases = [
  { timing: 'cold; storage before reader mount', cold: true, mountFirst: false, action: 'Resume' },
  { timing: 'cold; reader available before storage', cold: true, mountFirst: true, action: 'Resume' },
  { timing: 'warm saved', cold: false, mountFirst: true, action: 'Resume' },
  { timing: 'explicit restart', cold: true, mountFirst: true, action: 'Start over' },
  { timing: 'fresh', cold: true, mountFirst: false, action: 'Open' },
];

test.each(cases)('$timing', async ({ cold, mountFirst, action }) => {
  const sibling = { sourceId: 'sundarkand', chapter: 2, verseIndex: 5, updatedAt: 1 };
  const seed = JSON.stringify({
    'sundarkand::2': sibling,
    [id]: { sourceId: id, verseIndex: 12, updatedAt: Date.now() },
  });
  const initial = action === 'Open' ? null : seed;
  await AsyncStorage.clear();
  if (initial) await AsyncStorage.setItem(key, initial);
  const storageRead = AsyncStorage.getItem as jest.Mock;
  const get = storageRead.getMockImplementation()!;
  let release!: (raw: string | null) => void;
  const held = new Promise<string | null>(resolve => { release = resolve; });
  storageRead.mockImplementation(k => k === key ? held : get(k));
  const ref = createNavigationContainerRef<HomeStackParamList>();
  const render = (available: boolean) => (
    <GitaLanguageProvider initialLang="en"><ThemeProvider><ReadingProgressProvider><ShareProvider>
      <mockReaderGate.Provider value={available}><NavigationContainer ref={ref}><HomeStackNavigator /></NavigationContainer></mockReaderGate.Provider>
    </ShareProvider></ReadingProgressProvider></ThemeProvider></GitaLanguageProvider>
  );
  let tree!: TestRenderer.ReactTestRenderer;
  try {
    await act(async () => { tree = TestRenderer.create(render(false)); });
    expect(storageRead).toHaveBeenCalledWith(key);
    if (!cold) await act(async () => release(initial));
    await act(async () => tree.root.findByProps({ testID: 'home-featured-hanuman-chalisa' }).props.onPress());
    if (mountFirst) await act(async () => tree.update(render(true)));
    if (cold) await act(async () => release(initial));
    if (!mountFirst) await act(async () => tree.update(render(true)));
    if (action !== 'Open') {
      expect(await get(key)).toBe(seed);
      expect(ref.getCurrentRoute()?.name).toBe('Home');
      const button = action === 'Resume' ? { accessibilityLabel: 'Resume reading' } : { testID: 'resume-start-over' };
      await act(async () => tree.root.findByProps(button).props.onPress());
    }
    const index = action === 'Resume' ? 12 : 0;
    expect(ref.getCurrentRoute()).toMatchObject({ name: 'ChalisaReader', params: { chalisaId: id, initialIndex: index } });
    const Reader = require('@/screens/ChalisaReaderScreen').default;
    expect(tree.root.findByType(Reader).findByType(ReaderPageCounter).props.current).toBe(index + 1);
    const bytes = await get(key);
    expect(JSON.parse(bytes)[id].verseIndex).toBe(index);
    if (initial) expect(JSON.parse(bytes)['sundarkand::2']).toEqual(sibling);
    if (action === 'Resume') expect(bytes).toBe(seed);
    await act(async () => ref.goBack());
    expect(ref.getCurrentRoute()?.name).toBe('Home');
  } finally {
    storageRead.mockImplementation(get);
    await act(async () => tree?.unmount());
  }
});
