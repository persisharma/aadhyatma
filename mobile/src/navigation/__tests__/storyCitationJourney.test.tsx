import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import { Text, Dimensions } from 'react-native';
import { BookmarksProvider } from '@/contexts/BookmarksContext';
import { bhagavatamVerseTarget, getBhagavatamVerseReference, BHAGAVATAM_ID } from '@/data/bhagavatam';
import { ThemeProvider } from '@/theme/ThemeContext';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { GitaLanguageProvider } from '@/data/gita/language';
import { FontScaleProvider } from '@/contexts/FontScaleContext';
import { ReadingProgressProvider } from '@/contexts/ReadingProgressContext';
import { ShareProvider } from '@/utils/shareVerse';
import GitaReaderScreen from '@/screens/GitaReaderScreen';
import ReaderPageCounter from '@/components/ReaderPageCounter';
import ReaderHeader from '@/components/ReaderHeader';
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
// Jest's CommonJS runtime cannot evaluate Metro's dynamic imports.
jest.mock('../lazyScreen', () => ({
  lazyScreen: (name: string) => {
    switch (name) {
      case 'GitaReader':
      case 'BhagavatamReader': return require('@/screens/GitaReaderScreen').default;
      case 'GitaSaarReader': return require('@/screens/GitaSaarReaderScreen').default;
      case 'KathaVachanReader': return require('@/screens/KathaVachanReaderScreen').default;
      case 'BhagavatSaptahReader': return require('@/screens/BhagavatSaptahReaderScreen').default;
      default: return () => null;
    }
  },
}));
jest.mock('@/screens/HomeScreen', () => () => null);
jest.mock('@/components/DailyBhaktiNudge', () => () => null);
jest.mock('react-native-view-shot', () => ({ captureRef: jest.fn() }));
jest.mock('expo-sharing', () => ({ isAvailableAsync: jest.fn(async () => false) }));
jest.mock('expo-linear-gradient', () => ({ LinearGradient: require('react-native').View }));

const storage = '@vedansh/reading-progress';
const daySeven = bhagavatamVerseTarget('10.81.9')!;
const fixtures = [
  { source: 'BhagavatSaptahReader', chapter: 7, index: 1, link: '10.81.5', target: bhagavatamVerseTarget('10.81.5')! },
  { source: 'KathaVachanReader', chapter: 4, index: 3, link: 'katha-reading-katha-13', target: bhagavatamVerseTarget('4.8.55')! },
  { source: 'GitaSaarReader', chapter: 2, index: 0, link: 'gita-saar-source-bhagavatam-8.3.32', target: bhagavatamVerseTarget('8.3.32')! },
  { source: 'KathaVachanReader', chapter: 1, index: 1, link: 'katha-reading-katha-02', target: { chapter: 6, initialIndex: 34 } },
] as const;
const cases = (['hi','en','gu','kn'] as const).flatMap(lang =>
  (['M','L'] as const).flatMap(scale => fixtures.map(fixture => ({ lang, scale, ...fixture }))));
test.each(cases)('$lang/$scale $link opens its verse and Back preserves the story and saved scripture', async fixture => {
  const ref = createNavigationContainerRef<HomeStackParamList>();
  const seed = [
    { sourceId: BHAGAVATAM_ID, chapter: daySeven.chapter, verseIndex: daySeven.initialIndex, updatedAt: 1000 },
    { sourceId: 'bhagavad-gita', chapter: 6, verseIndex: 41, updatedAt: 2000 },
    { sourceId: 'bhagavad-gita', chapter: 10, verseIndex: 13, updatedAt: 3000 },
  ];
  await AsyncStorage.clear();
  await AsyncStorage.setItem(storage, JSON.stringify(Object.fromEntries(seed.map(p => [p.sourceId + '::' + p.chapter, p]))));
  await AsyncStorage.setItem('@vedansh/font-scale', fixture.scale);
  const size = Dimensions.get('window');
  jest.spyOn(Dimensions, 'get').mockReturnValue({ ...size, width: 320, fontScale: 1.3 });
  let tree!: TestRenderer.ReactTestRenderer;
  try {
    await act(async () => {
      tree = TestRenderer.create(<SafeAreaInsetsContext.Provider value={{ top: 0, right: 0, bottom: 0, left: 0 }}>
        <GitaLanguageProvider initialLang={fixture.lang}><FontScaleProvider><ThemeProvider><BookmarksProvider><ReadingProgressProvider><ShareProvider>
          <NavigationContainer ref={ref}><HomeStackNavigator /></NavigationContainer>
        </ShareProvider></ReadingProgressProvider></BookmarksProvider></ThemeProvider></FontScaleProvider></GitaLanguageProvider>
      </SafeAreaInsetsContext.Provider>);
    });
    await act(async () => ref.navigate(fixture.source, { chapter: fixture.chapter, initialIndex: fixture.index }));
    const origin = ref.getCurrentRoute();
    const before = await AsyncStorage.getItem(storage);
    const link = tree.root.findAll(n => typeof n.props.onPress === 'function' && (n.props.testID === fixture.link ||
      (fixture.source === 'BhagavatSaptahReader' && n.props.accessibilityRole === 'link' &&
        n.findAllByType(Text).some(t => String(t.props.children).includes(fixture.link)))))[0];
    await act(async () => link.props.onPress());
    const reader = fixture.link === 'katha-reading-katha-02' ? 'GitaReader' : 'BhagavatamReader';
    expect(ref.getCurrentRoute()).toMatchObject({ name: reader, params: fixture.target });
    const destination = tree.root.findByType(GitaReaderScreen);
    const verse = destination.findByType(ReaderPageCounter).props.accessibilityValueText;
    const expectedVerse = reader === 'GitaReader' ? '6.35' :
      getBhagavatamVerseReference(fixture.target.chapter, fixture.target.initialIndex);
    expect(verse).toBe(expectedVerse);
    await act(async () => destination.findByType(ReaderHeader).props.onBack());
    expect(ref.getCurrentRoute()).toEqual(origin);
    expect(link.props.onPress).toEqual(expect.any(Function)); // The original story link is still mounted.
    const after = await AsyncStorage.getItem(storage);
    if (process.env.TRACE_STORY_CITATIONS) {
      const resume = (raw: string | null) => {
        const entries = Object.values(JSON.parse(raw!)) as typeof seed;
        const latest = entries.filter(entry => entry.sourceId === (reader === 'GitaReader' ? 'bhagavad-gita' : BHAGAVATAM_ID))
          .sort((a, b) => b.updatedAt - a.updatedAt)[0];
        return reader === 'GitaReader' ? latest.chapter + '.' + (latest.verseIndex + 1) :
          getBhagavatamVerseReference(latest.chapter, latest.verseIndex);
      };
      console.info('Story citation', JSON.stringify({
        source: origin?.name, verse, back: ref.getCurrentRoute()?.name, before: resume(before),
        after: resume(after), bytesEqual: before === after,
      }));
    }
    expect(after).toBe(before);
    // The same reader opened directly must still record this exact verse.
    await act(async () => ref.navigate(reader, fixture.target));
    const direct = JSON.parse((await AsyncStorage.getItem(storage))!);
    const sourceId = reader === 'GitaReader' ? 'bhagavad-gita' : BHAGAVATAM_ID;
    expect(direct[sourceId + '::' + fixture.target.chapter]).toMatchObject({
      sourceId, chapter: fixture.target.chapter, verseIndex: fixture.target.initialIndex,
    });
  } finally {
    if (tree) act(() => tree.unmount());
    jest.restoreAllMocks();
  }
});
