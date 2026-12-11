import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import * as ReactNative from 'react-native';
import { Animated, Linking, Modal, Platform, Text } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { StepperColumn } from '@/components/StepperColumn';
import { JapamAlarmsProvider } from '@/contexts/JapamAlarmsContext';
import type { Lang } from '@/data/gita/language';
import { FontScaleProvider } from '@/contexts/FontScaleContext';
import { ThemeProvider } from '@/theme/ThemeContext';

const mockGetItem = jest.fn((_key: string) => Promise.resolve<string | null>(null));
jest.mock('@/utils/useReducedMotion', () => ({ useReducedMotion: () => true }));
jest.mock('@react-navigation/native', () => ({
  useFocusEffect: (effect: () => void | (() => void)) => require('react').useEffect(effect, [effect]),
}));
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: (key: string) => mockGetItem(key),
  setItem: jest.fn(() => Promise.resolve()),
}));
jest.mock('expo-haptics', () => ({
  notificationAsync: jest.fn(() => Promise.resolve()),
  impactAsync: jest.fn(() => Promise.resolve()),
  NotificationFeedbackType: { Success: 'success' },
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium' },
}));
jest.mock('expo-linear-gradient', () => {
  const r = require('react');
  const { View } = require('react-native');
  return { LinearGradient: ({ children, ...p }: Record<string, unknown>) => r.createElement(View, p, children) };
});
jest.mock('react-native-view-shot', () => ({ captureRef: jest.fn(() => Promise.resolve('x')) }));
jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(() => Promise.resolve(false)),
  shareAsync: jest.fn(() => Promise.resolve()),
}));
jest.mock('@/components/JapamAudioPlayer', () => () => null);
const mockAsk = jest.fn();
jest.mock('@/notifications/permissionState', () => ({
  readNotificationPermissionState: async () => ({ status: 'undetermined' }),
  requestNotificationPermission: () => mockAsk().then((granted: boolean) => ({ status: granted ? 'granted' : 'denied' })),
}));
jest.mock('@/notifications/japamAlarmNative', () => ({
  isIosNativeAlarmSupported: () => true,
  getIosAlarmAuthorizationStatus: async () => 'undetermined',
  getNativeAlarmCapability: async () => ({ supported: false }),
  requestIosAlarmPermission: () => mockAsk(),
}));
jest.mock('@/notifications/japamAlarmScheduler', () => ({
  firedOnceAlarmIds: async () => [],
  cancelAllJapamAlarmNotifications: async () => {},
  scheduleJapamAlarms: async () => 0,
}));
const AlarmsScreen = require('../JapamAlarmsScreen').default;
const { GitaLanguageProvider } = jest.requireActual<typeof import('@/data/gita/language')>(
  '@/data/gita/language'
);
const { ShareProvider } = jest.requireActual<typeof import('@/utils/shareVerse')>('@/utils/shareVerse');
const { JapamCounterProvider } = jest.requireActual<typeof import('@/contexts/JapamCounterContext')>(
  '@/contexts/JapamCounterContext'
);
const JapamCounterScreen = jest.requireActual<typeof import('../JapamCounterScreen')>(
  '../JapamCounterScreen'
).default;

const nav: any = { goBack() {}, navigate() {}, replace() {} };
const MANTRA = 'om-namah-shivaya';

let mounted: TestRenderer.ReactTestRenderer | null = null;
beforeEach(() => {
  jest.spyOn(Animated, 'timing').mockImplementation(() => ({ start: jest.fn(), stop: jest.fn(), reset: jest.fn() }));
  mockGetItem.mockReset().mockResolvedValue(null);
  jest.clearAllMocks();
  mockAsk.mockReset();
  jest.mocked(AsyncStorage.setItem).mockClear();
});
afterEach(() => {
  act(() => mounted?.unmount());
  mounted = null;
  jest.restoreAllMocks();
});

async function renderJapam(counter: boolean, lang: Lang = 'en'): Promise<TestRenderer.ReactTestRenderer> {
  let tree: TestRenderer.ReactTestRenderer;
  await act(async () => {
    tree = TestRenderer.create(
      <FontScaleProvider>
        <ThemeProvider>
          <GitaLanguageProvider initialLang={lang}>
            <ShareProvider>
              <JapamAlarmsProvider><JapamCounterProvider>
                {counter ? <JapamCounterScreen navigation={nav} route={{ key: 'k', name: 'JapamCounter', params: { mantraId: MANTRA } } as any} /> : <AlarmsScreen navigation={nav} />}
              </JapamCounterProvider></JapamAlarmsProvider>
            </ShareProvider>
          </GitaLanguageProvider>
        </ThemeProvider>
      </FontScaleProvider>
    );
  });
  mounted = tree!;
  return tree!;
}



const storageKey = '@vedansh/japam-alarms';
const writes = () => jest.mocked(AsyncStorage.setItem).mock.calls.filter(([key]) => key === storageKey);
const byLabel = (tree: TestRenderer.ReactTestRenderer, label: string) =>
  tree.root.findAll(n => n.props.accessibilityLabel === label)[0];
const press = async (node: TestRenderer.ReactTestInstance) => {
  await act(async () => { node.props.onPress(); });
};
const platforms = ['android', 'ios'] as const;
const initialPlatform = Platform.OS;
afterEach(() => { Platform.OS = initialPlatform; });

describe.each(platforms)('%s permission journey', platform => {
  test.each([true, false])('refusal and retry (counter=%s)', async counter => {
    Platform.OS = platform;
    mockAsk.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    const tree = await renderJapam(counter);
    const find = (label: string) => byLabel(tree, label);
    await press(find(counter ? 'Set an alarm for this mantra' : 'Add alarm'));
    await act(async () => find('Alarm label').props.onChangeText('Morning practice'));
    await act(async () => tree.root.findAllByType(StepperColumn)[0].props.onUp());
    await press(find('Repeat Sunday'));
    const submit = find('Confirm alarm').props.onPress;
    await act(async () => { submit(); submit(); });
    expect(mockAsk).toHaveBeenCalledTimes(1);
    expect(writes()).toHaveLength(0);
    expect(find('Alarm label')?.props.value).toBe('Morning practice');
    expect(find('Time: 07:00')).toBeDefined();
    expect(find('Repeat Sunday').props.accessibilityState.checked).toBe(false);
    const settings = tree.root.findAllByType(Text).find(n => n.props.children === 'Open Settings')!;
    const open = jest.spyOn(Linking, 'openSettings').mockResolvedValue(undefined);
    let button = settings.parent;
    while (button && !button.props.onPress) button = button.parent;
    await press(button!);
    expect(open).toHaveBeenCalledTimes(1);
    await press(find('Confirm alarm'));
    expect(writes()).toHaveLength(1);
    expect(JSON.parse(writes()[0][1])).toEqual([expect.objectContaining({
      mantraId: MANTRA, label: 'Morning practice', time: { hour: 7, minute: 0 },
      repeatDays: [1, 2, 3, 4, 5, 6], enabled: true,
    })]);
    expect(find('Alarm label')).toBeUndefined();
  });
});

test('counter at the eight-alarm cap retains the draft until Back', async () => {
  const saved = Array.from({ length: 8 }, (_, index) => ({
    id: String(index), mantraId: MANTRA, enabled: false, time: { hour: index, minute: 0 },
  }));
  mockGetItem.mockImplementation(async key => key === storageKey ? JSON.stringify(saved) : null);
  const tree = await renderJapam(true);
  await press(byLabel(tree, 'Set an alarm for this mantra'));
  await press(byLabel(tree, 'Confirm alarm'));
  expect(tree.root.findAllByType(Text).map(n => n.props.children)).toContain('You have 8 alarms. Remove one before adding another.');
  expect(mockAsk).not.toHaveBeenCalled();
  expect(writes()).toHaveLength(0);
  await act(async () => tree.root.findAllByType(Modal).find(n => n.props.visible && n.props.onRequestClose)!.props.onRequestClose());
  expect(byLabel(tree, 'Alarm label')).toBeUndefined();
  await press(byLabel(tree, 'Set an alarm for this mantra'));
  expect(tree.root.findAllByType(Text).map(n => n.props.children)).not.toContain('You have 8 alarms. Remove one before adding another.');
});

const counterShortcuts: Record<Lang, string> = {
  en: 'Set an alarm for this mantra', hi: 'इस मंत्र के लिए स्मरण बनाएँ',
  gu: 'આ મંત્ર માટે અલાર્મ સેટ કરો', kn: 'ಈ ಮಂತ್ರಕ್ಕೆ ಅಲಾರಂ ಹೊಂದಿಸಿ',
  mr: 'या मंत्रासाठी अलार्म लावा', te: 'ఈ మంత్రానికి అలారం సెట్ చేయండి',
};
describe.each(['M', 'L'])('compact refusal at reading size %s', scale => {
  test.each(Object.entries(counterShortcuts))('%s keeps the alert and actions in the editor', async (language, shortcut) => {
    jest.spyOn(ReactNative, 'useWindowDimensions').mockReturnValue({ width: 320, height: 568, scale: 2, fontScale: 1.5 });
    mockGetItem.mockImplementation(async key => key === '@vedansh/font-scale' ? scale : null);
    mockAsk.mockResolvedValue(false);
    const tree = await renderJapam(true, language as Lang);
    await press(byLabel(tree, shortcut));
    await press(byLabel(tree, 'Confirm alarm'));
    const message = tree.root.findAllByType(Text).find(n => n.props.accessibilityRole === 'alert')!;
    expect(message.props.children).toMatch({
      en: /Settings/, hi: /सेटिंग्स/, gu: /સેટિંગ્સ/, kn: /ಸೆಟ್ಟಿಂಗ್ಸ್/, mr: /सेटिंग्ज/, te: /సెట్టింగ్/,
    }[language as Lang]!);
    expect(byLabel(tree, 'Confirm alarm').props.disabled).toBe(false);
    await press(byLabel(tree, 'Close alarm editor'));
    expect(byLabel(tree, 'Confirm alarm')).toBeUndefined();
  });
});
