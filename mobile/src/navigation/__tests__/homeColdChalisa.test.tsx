import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import { Dimensions, FlatList } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import ResumeReadingSheet from '@/components/ResumeReadingSheet';
import { FontScaleProvider } from '@/contexts/FontScaleContext';
import { ThemeProvider } from '@/theme/ThemeContext';
import { GitaLanguageProvider } from '@/data/gita/language';
import { ReadingProgressProvider } from '@/contexts/ReadingProgressContext';
import ReaderHeader from '@/components/ReaderHeader';
import ReaderPageCounter from '@/components/ReaderPageCounter';
import { ShareProvider } from '@/utils/shareVerse';
import HomeStackNavigator from '../HomeStackNavigator';
import type { HomeStackParamList } from '../types';

// Exercise the production Home route table and stack router with a Jest view.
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
// Jest cannot run Metro imports. Supply the production featured grid and
// omit the unrelated lazy Home panels while the real tile controller handles taps.
jest.mock('@/screens/HomeScreen', () => {
  const lazy = jest.spyOn(require('react'), 'lazy').mockImplementation(loader =>
    String(loader).includes('FeaturedReadings') ? require('@/components/home/FeaturedReadings').default : () => null);
  try { return jest.requireActual('@/screens/HomeScreen'); }
  finally { lazy.mockRestore(); }
});
jest.mock('@/components/TodayStrip', () => () => null);
jest.mock('@/components/RoutineBanner', () => () => null);
jest.mock('@/contexts/AudioPlayerContext', () => ({
  useAudioPlayerContext: () => ({ playTrack: jest.fn(), openNowPlaying: jest.fn() }),
}));
jest.mock('react-native-webview', () => ({ WebView: 'WebView' }));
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
  { timing: 'leave Home before hydration', cold: true, mountFirst: false, action: 'Leave' },
  { timing: 'fresh', cold: true, mountFirst: false, action: 'Open' },
];

const journeys = [
  ...cases.map(fixture => ({ ...fixture, lang: 'en' as const, scale: 'M' })),
  ...(['hi', 'en', 'gu', 'kn', 'mr', 'te'] as const).flatMap(lang =>
    ['M', 'L'].map(scale => ({ ...cases[0], lang, scale }))),
];

test.each(journeys)('$timing · $lang/$scale', async ({ cold, mountFirst, action, lang, scale }) => {
  const sibling = { sourceId: 'sundarkand', chapter: 2, verseIndex: 5, updatedAt: 1 };
  const seed = JSON.stringify({
    'sundarkand::2': sibling,
    [id]: { sourceId: id, verseIndex: 12, updatedAt: Date.now() },
  });
  const initial = action === 'Open' ? null : seed;
  await AsyncStorage.clear();
  if (initial) await AsyncStorage.setItem(key, initial);
  await AsyncStorage.setItem('@vedansh/font-scale', scale);
  const size = Dimensions.get('window');
  const dimensions = jest.spyOn(Dimensions, 'get').mockReturnValue({ ...size, width: 320, fontScale: 1.3 });
  const storageRead = AsyncStorage.getItem as jest.Mock;
  const get = storageRead.getMockImplementation()!;
  let release!: (raw: string | null) => void;
  const held = new Promise<string | null>(resolve => { release = resolve; });
  storageRead.mockImplementation(k => k === key ? held : get(k));
  const ref = createNavigationContainerRef<HomeStackParamList>();
  const render = (available: boolean) => (
    <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 320, height: 640 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}>
    <GitaLanguageProvider initialLang={lang}><FontScaleProvider><ThemeProvider><ReadingProgressProvider><ShareProvider>
      <mockReaderGate.Provider value={available}><NavigationContainer ref={ref}><HomeStackNavigator /></NavigationContainer></mockReaderGate.Provider>
    </ShareProvider></ReadingProgressProvider></ThemeProvider></FontScaleProvider></GitaLanguageProvider>
    </SafeAreaProvider>
  );
  let tree!: TestRenderer.ReactTestRenderer;
  try {
    await act(async () => { tree = TestRenderer.create(render(false)); });
    expect(storageRead).toHaveBeenCalledWith(key);
    if (!cold) await act(async () => release(initial));
    const tile = tree.root.findAll(node => node.props.testID === 'home-featured-hanuman-chalisa' && node.props.accessibilityRole === 'button' && typeof node.props.onPress === 'function')[0];
    await act(async () => {
      tile.props.onPressIn();
      tile.props.onPressOut();
      tile.props.onPress();
    });
    if (action === 'Leave') {
      await act(async () => ref.navigate('GitaChapters'));
      await act(async () => ref.goBack());
      await act(async () => release(initial));
      expect(ref.getCurrentRoute()?.name).toBe('Home');
      expect(tree.root.findAllByType(ResumeReadingSheet)).toHaveLength(0);
      expect(await get(key)).toBe(seed);
      return;
    }
    if (mountFirst) await act(async () => tree.update(render(true)));
    if (cold) await act(async () => release(initial));
    if (!mountFirst) await act(async () => tree.update(render(true)));
    if (action !== 'Open') {
      expect(await get(key)).toBe(seed);
      expect(ref.getCurrentRoute()?.name).toBe('Home');
      expect(tree.root.findByType(ResumeReadingSheet).props.locationEn).toBe('Verse 13');
      const button = { testID: action === 'Resume' ? 'resume-continue' : 'resume-start-over' };
      await act(async () => tree.root.findByProps(button).props.onPress());
    }
    const index = action === 'Resume' ? 12 : 0;
    expect(ref.getCurrentRoute()).toMatchObject({ name: 'ChalisaReader', params: { chalisaId: id, initialIndex: index } });
    const Reader = require('@/screens/ChalisaReaderScreen').default;
    expect(tree.root.findByType(Reader).findByType(ReaderPageCounter).props.current).toBe(index + 1);
    expect(tree.root.findByType(Reader).findByType(ReaderHeader).props.title).toBe({
      hi: 'हनुमान चालीसा', en: 'Hanuman Chalisa', gu: 'હનુમાન ચાલીસા',
      kn: 'ಹನುಮಾನ ಚಾಲೀಸಾ', mr: 'हनुमान चालीसा', te: 'హనుమాన్ చాలీసా',
    }[lang]);
    const bytes = await get(key);
    expect(JSON.parse(bytes)[id].verseIndex).toBe(index);
    if (initial) expect(JSON.parse(bytes)['sundarkand::2']).toEqual(sibling);
    if (action === 'Resume') expect(bytes).toBe(seed);
    const list = tree.root.findByType(Reader).findByType(FlatList);
    await act(async () => list.props.onViewableItemsChanged({ viewableItems: [{ index: index + 1 }] }));
    expect(JSON.parse(await get(key))[id].verseIndex).toBe(index + 1);
    await act(async () => ref.goBack());
    expect(ref.getCurrentRoute()?.name).toBe('Home');
  } finally {
    dimensions.mockRestore();
    storageRead.mockImplementation(get);
    await act(async () => tree?.unmount());
  }
}, 20000);
