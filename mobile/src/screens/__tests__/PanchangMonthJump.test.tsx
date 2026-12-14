import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { InteractionManager, StyleSheet, Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider } from '@/theme/ThemeContext';
import { GitaLanguageProvider } from '@/data/gita/language';
import { PanchangLocationProvider } from '@/contexts/PanchangLocationContext';
import { __resetPanchangPrefsForTests } from '@/panchang/panchangPrefs';
import CalendarDatePicker from '@/components/CalendarDatePicker';
import PanchangScreen from '../PanchangScreen';

const mockNavigator = { navigate: jest.fn(), setOptions: jest.fn(), addListener: () => () => {} };
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => mockNavigator, useIsFocused: () => true, useFocusEffect: () => {},
  NavigationContext: jest.requireActual('react').createContext(undefined),
}));
jest.mock('@/utils/shareVerse', () => ({ useShare: () => ({ share: jest.fn(), busy: false }) }));
jest.mock('expo-location', () => ({ requestForegroundPermissionsAsync: jest.fn() }));
jest.mock('@/panchang/observanceCache', () => ({ hydrateObservanceCache: async () => {}, warmObservanceCache: async () => {} }));
jest.mock('@/contexts/VratFollowContext', () => ({ useVratFollows: () => ({
  follows: [], followCount: 0, isFollowing: () => false, reminderDefault: { advanceDays: 1, dayOf: true }, isLoading: false,
}) }));
jest.mock('@/contexts/NotificationPreferencesContext', () => ({ useNotificationPreferences: () => ({
  prefs: { festiveRemindersEnabled: false }, permissionStatus: 'granted', isLoading: false,
}) }));
jest.mock('@/panchang/pitruSmaranSolves', () => ({ ...jest.requireActual('@/panchang/pitruSmaranSolves'),
  hydrateSmaranSolves: async () => {}, ensurePakshaWindowAsync: async () => null, persistSmaranSolves: async () => {},
}));

/**
 * W11: the month title is a button that opens the month-and-year jump, so a
 * date ten months out is three taps (title → year → month) plus the day, not
 * ten presses of ›. The jump moves the visible month only.
 */
test('the month title opens a month and year jump; the selected day and its panchang do not change', async () => {
  jest.useFakeTimers().setSystemTime(new Date(2026, 11, 10, 12));
  __resetPanchangPrefsForTests();
  jest.spyOn(InteractionManager, 'runAfterInteractions').mockImplementation(task => {
    if (typeof task === 'function') task();
    return { then: jest.fn(), done: jest.fn(), cancel: jest.fn() };
  });
  let tree!: TestRenderer.ReactTestRenderer;
  try {
    await act(async () => {
      tree = TestRenderer.create(
        <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, right: 0, bottom: 0, left: 0 } }}>
          <ThemeProvider><GitaLanguageProvider initialLang="en"><PanchangLocationProvider>
            <PanchangScreen navigation={mockNavigator as never} route={{ key: 'Panchang', name: 'Panchang', params: { initialTab: 'calendar' } } as never} />
          </PanchangLocationProvider></GitaLanguageProvider></ThemeProvider>
        </SafeAreaProvider>
      );
    });
    const pressable = (match: (label: string) => boolean) => tree.root.findAll(n =>
      typeof n.props.onPress === 'function' && typeof n.props.accessibilityLabel === 'string' && match(n.props.accessibilityLabel))[0];
    const tap = async (match: (label: string) => boolean) => {
      const node = pressable(match);
      expect(node).toBeDefined();
      await act(async () => node.props.onPress());
    };
    const dayLabels = () => tree.root.findAll(n => typeof n.props.onPress === 'function' && /^Select /.test(n.props.accessibilityLabel ?? ''))
      .map(n => n.props.accessibilityLabel as string);
    const screenText = () => tree.root.findAllByType(Text).map(n => [n.props.children].flat(Infinity).join('')).join('|');

    await tap(label => label === 'Expand calendar');
    expect(dayLabels().some(label => /10 December 2026/.test(label))).toBe(true);
    // Everything the day shows, before the jump (the grid's own cells excluded).
    const before = screenText();

    // The title is a 44pt button named for the month on screen.
    const title = tree.root.findAll(n => n.props.testID === 'panchang-month-title' && typeof n.props.onPress === 'function')[0];
    expect(title.props).toMatchObject({ accessibilityRole: 'button', accessibilityLabel: 'December 2026', accessibilityHint: 'Choose month and year' });
    expect(StyleSheet.flatten(title.props.style({ pressed: false }))).toMatchObject({ minHeight: 44 });
    expect(tree.root.findAllByType(CalendarDatePicker)).toHaveLength(0);

    // Tap 1: title. Tap 2: year. Tap 3: month.
    await act(async () => title.props.onPress());
    const picker = tree.root.findByType(CalendarDatePicker);
    expect(picker.props).toMatchObject({ mode: 'month', value: '2026-12-01', minDate: '2016-01-01', maxDate: '2036-12-31' });
    await tap(label => label === 'Year 2027');
    await tap(label => label === 'Month October');
    expect(tree.root.findAllByType(CalendarDatePicker)).toHaveLength(0);
    expect(pressable(label => label === 'October 2027')).toBeDefined();
    expect(dayLabels().some(label => /15 October 2027/.test(label))).toBe(true);
    expect(dayLabels().some(label => /December 2026/.test(label))).toBe(false);

    // Nothing about the selected day moved: go back to December and the same
    // screen text is there, with the same day still selected.
    await act(async () => tree.root.findAll(n => n.props.testID === 'panchang-month-title' && typeof n.props.onPress === 'function')[0].props.onPress());
    await tap(label => label === 'Year 2026');
    await tap(label => label === 'Month December');
    expect(screenText()).toBe(before);

    // Date cells are full 44pt targets.
    const cell = pressable(label => /^Select .*10 December 2026/.test(label));
    expect(StyleSheet.flatten(cell.props.style({ pressed: false }))).toMatchObject({ minHeight: 44 });
    // Cancelling the jump leaves the month alone.
    await act(async () => tree.root.findAll(n => n.props.testID === 'panchang-month-title' && typeof n.props.onPress === 'function')[0].props.onPress());
    await tap(label => label === 'Cancel');
    expect(pressable(label => label === 'December 2026')).toBeDefined();
  } finally {
    await act(async () => tree?.unmount());
    jest.useRealTimers();
    jest.restoreAllMocks();
  }
}, 60000);
