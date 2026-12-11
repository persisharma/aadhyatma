import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { Text, TextInput } from 'react-native';
import { createNavigationContainerRef, NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GitaLanguageProvider } from '@/data/gita/language';
import { getSearchIndex } from '@/data/searchIndex';
import { getKathaContent } from '@/panchang/kathaContent';
import { ShareProvider } from '@/utils/shareVerse';
import ReaderHeader from '@/components/ReaderHeader';
import VratKathaReaderScreen from '@/screens/VratKathaReaderScreen';
import HomeStackNavigator from '../HomeStackNavigator';
import type { HomeStackParamList } from '../types';

// The real router keeps Search mounted behind the reader. Only its native
// presentation and Metro lazy imports need stand-ins in the component runner.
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
jest.mock('../lazyScreen', () => ({
  lazyScreen: (name: string) => {
    if (name === 'Search') return require('@/screens/SearchScreen').default;
    if (name === 'VratKathaReader') return require('@/screens/VratKathaReaderScreen').default;
    return () => null;
  },
}));
// Home lazy-loads three unrelated promo cards through Metro. Keep its real
// Search pressable and tile controller, omitting those cards in this journey.
jest.mock('@/screens/HomeScreen', () => {
  const lazy = jest.spyOn(require('react'), 'lazy').mockImplementation(() => () => null);
  try { return jest.requireActual('@/screens/HomeScreen'); }
  finally { lazy.mockRestore(); }
});
jest.mock('expo-linear-gradient', () => ({ LinearGradient: require('react-native').View }));
jest.mock('@/components/TodayStrip', () => () => null);
jest.mock('@/components/RoutineBanner', () => () => null);
jest.mock('@/ask/useAsk', () => ({
  useAsk: () => ({ ready: false, ask: () => null, looksLikeQuestion: () => false, examples: [] }),
}));

test.each([
  ['gu', 'બોળ ચોથ'], ['gu', 'બોળચોથ'], ['kn', 'ಬೋಳ್ ಚೋಥ್'],
] as const)('Home Search opens the regional reading for %s/%s and restores the query on Back', async (lang, query) => {
  getSearchIndex();
  const ref = createNavigationContainerRef<HomeStackParamList>();
  const entry = getKathaContent('bol-choth-ghaunlo-katha')!;
  const title = lang === 'gu' ? entry.titleGu! : entry.titleKn!;
  let tree!: TestRenderer.ReactTestRenderer;
  try {
    await act(async () => {
      tree = TestRenderer.create(
        <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 360, height: 640 }, insets: { top: 0, bottom: 0, left: 0, right: 0 } }}>
          <GitaLanguageProvider initialLang={lang}><ShareProvider>
            <NavigationContainer ref={ref}><HomeStackNavigator /></NavigationContainer>
          </ShareProvider></GitaLanguageProvider>
        </SafeAreaProvider>);
    });
    const press = async (label: string) => {
      const row = tree.root.findAll(n => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function')[0];
      expect(row).toBeDefined();
      await act(async () => row.props.onPress());
    };
    const pressTestId = async (testID: string) => {
      const row = tree.root.findAll(n => n.props.testID === testID && typeof n.props.onPress === 'function')[0];
      expect(row).toBeDefined();
      await act(async () => row.props.onPress());
    };
    // Home opens Search from the header search button (PR-C Home header);
    // its label is re-scripted per language, so key off the stable testID.
    await pressTestId('home-search');
    expect(ref.getCurrentRoute()?.name).toBe('Search');
    await act(async () => tree.root.findByType(TextInput).props.onChangeText(query));
    await press(title);
    expect(ref.getCurrentRoute()).toMatchObject({ name: 'VratKathaReader', params: { kathaId: entry.id } });
    const reader = tree.root.findByType(VratKathaReaderScreen);
    const first = entry.sections[0];
    expect(reader.findAllByType(Text).flatMap(n => n.props.children)).toContain(
      lang === 'gu' ? first.bodyGu![0] : first.bodyKn![0]
    );
    await act(async () => reader.findByType(ReaderHeader).props.onBack());
    expect(ref.getCurrentRoute()?.name).toBe('Search');
    expect(tree.root.findByType(TextInput).props.value).toBe(query);
  } finally {
    await act(async () => tree?.unmount());
  }
}, 60000);
