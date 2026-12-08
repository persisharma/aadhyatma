import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { Text, TextInput } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createNavigationContainerRef, NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider } from '@/theme/ThemeContext';
import { FontScaleProvider } from '@/contexts/FontScaleContext';
import { GitaLanguageProvider } from '@/data/gita/language';
import { PanchangLocationProvider } from '@/contexts/PanchangLocationContext';
import { ShareProvider } from '@/utils/shareVerse';
import ObservanceDetailHero from '@/components/ObservanceDetailHero';
import ObservanceDetailScreen from '@/screens/ObservanceDetailScreen';
import { setLensEnabled } from '@/panchang/lensStore';
import OccasionTimingsCard from '@/components/OccasionTimingsCard';
import ReaderHeader from '@/components/ReaderHeader';
import PanchangStackNavigator from '../PanchangStackNavigator';
import type { PanchangStackParamList } from '../types';

// Exercise the production route registrations and router with an inert native stack view.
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
  lazyScreen: (name: string) => name === 'ObservanceDetail' ? require('@/screens/ObservanceDetailScreen').default : () => null,
}));
jest.mock('expo-linear-gradient', () => ({ LinearGradient: require('react-native').View }));
jest.mock('react-native-view-shot', () => ({ captureRef: jest.fn() }));
jest.mock('expo-sharing', () => ({ isAvailableAsync: jest.fn(async () => false) }));
jest.mock('@/contexts/NotificationPreferencesContext', () => ({
  useNotificationPreferences: () => ({ permissionStatus: 'undetermined' }),
}));

const cases = (['hi', 'en', 'gu', 'kn'] as const).flatMap(lang =>
  (['M', 'L'] as const).map(scale => ({ lang, scale })));

test.each(cases)('$lang/$scale preserves dates from Upcoming, search and regional calendar rows', async ({ lang, scale }) => {
  jest.useFakeTimers().setSystemTime(new Date(2027, 2, 20, 12));
  const ref = createNavigationContainerRef<PanchangStackParamList>();
  let tree!: TestRenderer.ReactTestRenderer;
  try {
    await AsyncStorage.setItem('@vedansh/font-scale', scale);
    await act(async () => {
      tree = TestRenderer.create(
        <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 360, height: 640 }, insets: { top: 0, bottom: 0, left: 0, right: 0 } }}>
          <FontScaleProvider><ThemeProvider><GitaLanguageProvider initialLang={lang}><PanchangLocationProvider><ShareProvider>
            <NavigationContainer ref={ref}><PanchangStackNavigator initialMode="catalog" /></NavigationContainer>
          </ShareProvider></PanchangLocationProvider></GitaLanguageProvider></ThemeProvider></FontScaleProvider>
        </SafeAreaProvider>);
    });
    const card = () => tree.root.findByProps({ testID: 'observance-card-holi' });
    const assertDetail = () => {
      expect(ref.getCurrentRoute()?.name).toBe('ObservanceDetail');
      expect(tree.root.findByType(ObservanceDetailHero).props.nextLabel).toMatch(/22 .*2027/);
      const timings = tree.root.findByType(ObservanceDetailScreen).findByType(OccasionTimingsCard);
      expect(timings.props.dated).toBe(true);
      expect(timings.props.date).toEqual(new Date(2027, 2, 22));
    };
    expect(card().findAllByType(Text).some(n => /^22 /.test(n.props.children))).toBe(true);
    await act(async () => card().props.onPress());
    assertDetail();
    expect(ref.getCurrentRoute()?.params).toEqual({ ruleId: 'holi', dateMs: new Date(2027, 2, 22).getTime() });
    await act(async () => tree.root.findByType(ObservanceDetailScreen).findByType(ReaderHeader).props.onBack());
    expect(ref.getCurrentRoute()?.name).toBe('PanchangHome');
    await act(async () => tree.root.findByType(TextInput).props.onChangeText('Holi'));
    await act(async () => card().props.onPress());
    assertDetail();
    expect(ref.getCurrentRoute()?.params).toEqual({ ruleId: 'holi' });
    await act(async () => ref.goBack());
    expect(tree.root.findByType(TextInput).props.value).toBe('Holi');

    await act(async () => {
      tree.root.findByType(TextInput).props.onChangeText('');
      await setLensEnabled('jain', true);
    });
    const row = tree.root.findAll(n => n.props.accessibilityLabel?.startsWith?.('Rohini Vrat, next ') &&
      typeof n.props.onPress === 'function')[0];
    expect(row).toBeDefined();
    const rowDate = row.props.accessibilityLabel.replace('Rohini Vrat, next ', '');
    await act(async () => row.props.onPress());
    const { dateMs } = ref.getCurrentRoute()?.params as { dateMs: number };
    const targetDate = new Date(dateMs);
    expect(`${targetDate.getDate()} ${targetDate.toLocaleString('en-US', { month: 'short' })}`).toBe(rowDate);
    expect(tree.root.findByType(ObservanceDetailScreen).findByType(OccasionTimingsCard).props.date).toEqual(targetDate);
  } finally {
    await act(async () => tree?.unmount());
    await setLensEnabled('jain', false);
    jest.useRealTimers();
  }
});
