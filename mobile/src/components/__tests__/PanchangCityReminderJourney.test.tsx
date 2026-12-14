import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { AppState, InteractionManager, TextInput, type AppStateStatus } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider } from '@/theme/ThemeContext';
import { GitaLanguageProvider } from '@/data/gita/language';
import { PanchangLocationProvider } from '@/contexts/PanchangLocationContext';
import { resolveObservancesForYearLiveChunked } from '@/panchang/festivalEngine';
import { getRuleById } from '@/panchang/vratCatalog';
import { __resetPanchangPrefsForTests } from '@/panchang/panchangPrefs';
import PanchangScreen from '@/screens/PanchangScreen';
import VratReminderScheduler from '../VratReminderScheduler';
import FestiveReminderScheduler from '../FestiveReminderScheduler';
import ObservancePreviewCard from '../ObservancePreviewCard';
import LocationPickerModal from '../LocationPickerModal';

const mockNavigator = { navigate: jest.fn(), setOptions: jest.fn(), addListener: () => () => {} };
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => mockNavigator, useIsFocused: () => true, useFocusEffect: () => {},
}));
jest.mock('@/utils/shareVerse', () => ({ useShare: () => ({ share: jest.fn(), busy: false }) }));
jest.mock('expo-location', () => ({ requestForegroundPermissionsAsync: jest.fn() }));
jest.mock('@/panchang/festivalEngine', () => ({
  ...jest.requireActual('@/panchang/festivalEngine'), resolveObservancesForYearLiveChunked: jest.fn(),
}));
const mockFollows = { follows: [], followCount: 0, isFollowing: () => false, reminderDefault: { advanceDays: 1, dayOf: true }, isLoading: false };
jest.mock('@/contexts/VratFollowContext', () => ({ useVratFollows: () => mockFollows }));
jest.mock('@/contexts/NotificationPreferencesContext', () => ({ useNotificationPreferences: () => ({
  prefs: { festiveRemindersEnabled: true }, permissionStatus: 'granted', isLoading: false,
}) }));
jest.mock('@/panchang/pitruSmaranSolves', () => ({ ...jest.requireActual('@/panchang/pitruSmaranSolves'),
  hydrateSmaranSolves: async () => {}, ensurePakshaWindowAsync: async () => null, persistSmaranSolves: async () => {},
}));
type Slot = { identifier: string; content: { body: string; data: { ruleId: string } }; trigger: { date: Date } };
const mockQueue = new Map<string, Slot>();
jest.mock('expo-notifications', () => ({
  getAllScheduledNotificationsAsync: async () => [...mockQueue.values()],
  cancelScheduledNotificationAsync: async (id: string) => { mockQueue.delete(id); },
  scheduleNotificationAsync: async (slot: Slot) => { mockQueue.set(slot.identifier, slot); return slot.identifier; },
  SchedulableTriggerInputTypes: { DATE: 'date' },
}));

test('Panchang location picker updates its festival card and queued alert together', async () => {
  jest.useFakeTimers().setSystemTime(new Date(2027, 2, 21, 12));
  __resetPanchangPrefsForTests();
  jest.spyOn(InteractionManager, 'runAfterInteractions').mockImplementation(task => {
    if (typeof task === 'function') task();
    return { then: jest.fn(), done: jest.fn(), cancel: jest.fn() };
  });
  const listeners = new Set<(state: AppStateStatus) => void>();
  jest.spyOn(AppState, 'addEventListener').mockImplementation((type, cb) => {
    const listener = cb as (state: AppStateStatus) => void;
    if (type === 'change') listeners.add(listener);
    return { remove: () => listeners.delete(listener) };
  });
  const scan = jest.mocked(resolveObservancesForYearLiveChunked);
  scan.mockRejectedValue(new Error('date lookup unavailable'));
  let tree!: TestRenderer.ReactTestRenderer;
  try {
    await act(async () => {
      tree = TestRenderer.create(
        <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, right: 0, bottom: 0, left: 0 } }}>
          <ThemeProvider><GitaLanguageProvider initialLang="en"><PanchangLocationProvider>
            <PanchangScreen navigation={mockNavigator as never} route={{ key: 'Panchang', name: 'Panchang', params: { initialTab: 'catalog' } } as never} />
            <VratReminderScheduler /><FestiveReminderScheduler />
          </PanchangLocationProvider></GitaLanguageProvider></ThemeProvider>
        </SafeAreaProvider>
      );
    });
    const card = () => tree.root.findAllByType(ObservancePreviewCard).find(n => n.props.rule.id === 'holi');
    const notice = () => [...mockQueue.values()].find(n => n.content.data.ruleId === 'holi');
    expect(card()?.props.dateLabel).toMatch(/22/);
    expect(notice()?.content.body).toContain('Ujjain');
    const tap = async (prefix: string) => {
      const item = tree.root.findAll(n => n.props.accessibilityLabel?.startsWith?.(prefix) && typeof n.props.onPress === 'function')[0];
      expect(item).toBeDefined();
      await act(async () => item.props.onPress());
    };
    await tap('Location: Ujjain');
    await tap('Change city');
    // Simulate UIKit finishing the first sheet before opening the picker.
    const dismiss=tree.root.findAll(n=>typeof n.props.onDismiss==='function'&&n.props.visible===false)[0];
    if(dismiss)await act(async()=>dismiss.props.onDismiss());
    const picker = tree.root.findByType(LocationPickerModal);
    await act(async () => picker.findByType(TextInput).props.onChangeText('Guwahati'));
    await tap('Guwahati');
    expect(JSON.parse((await AsyncStorage.getItem('@vedansh:panchang-location'))!).cityId).toBe('guwahati');
    // The queued Ujjain notice is kept until Guwahati's years load, then replaced.
    expect(notice()?.content.body).toContain('Ujjain');
    expect(scan).toHaveBeenCalled();
    scan.mockClear();
    const changeState = async (state: AppStateStatus) => {
      await act(async () => { listeners.forEach(listener => listener(state)); });
    };
    await changeState('background');
    await changeState('active');
    expect(scan).toHaveBeenCalledTimes(1);
    await changeState('active');
    expect(scan).toHaveBeenCalledTimes(1);
    expect(notice()?.content.body).toContain('Ujjain');
    scan.mockClear();
    scan.mockImplementation(async year => year === 2027
      ? [{ rule: getRuleById('holi')!, date: new Date(2027, 2, 23) }]
      : []);
    await changeState('background');
    await changeState('active');
    expect(scan.mock.calls.map(([year]) => year)).toEqual([2027, 2028]);
    expect(card()?.props.dateLabel).toMatch(/23/);
    await act(async () => tree.root.findByProps({ testID: 'observance-card-holi' }).props.onPress());
    expect(mockNavigator.navigate).toHaveBeenCalledWith('ObservanceDetail', {
      ruleId: 'holi', dateMs: new Date(2027, 2, 23).getTime(),
    });
    // The chosen city's 07:30 is still the previous evening in New York.
    // Assert the complete instant independently of the code under test.
    expect(notice()?.trigger.date.toISOString()).toBe('2027-03-23T02:00:00.000Z');
    expect(notice()?.content.body).toContain('Guwahati');
    expect(mockQueue.has('festive-reminder:holi:2027-03-22')).toBe(false);
  } finally {
    await act(async () => tree?.unmount());
    jest.useRealTimers();
    jest.restoreAllMocks();
  }
}, 30000);
