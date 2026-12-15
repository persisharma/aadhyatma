import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import OnboardingSetupSheet from '../OnboardingSetupSheet';
import { quietCopy } from '../quietCompanionCopy';
import { nudgeSnapshot, updateNudge } from '../widgetNudgeStore';
const mockPin = jest.fn().mockResolvedValue(true),
  mockSupported = jest.fn().mockResolvedValue(true);
let mockHost = true;
let mockLang: 'hi' | 'en' | 'gu' | 'kn' = 'hi';
let mockSize: 'M' | 'L' = 'M';
jest.mock('@/widgets/native', () => ({
  hasWidgetHost: () => mockHost,
  readConfiguredWidgets: async () => null,
  isWidgetPinSupported: () => mockSupported(),
  requestPinWidget: (widget: string) => mockPin(widget),
}));
jest.mock('../DailyBhaktiNudge', () => ({ WidgetHowToBody: 'WidgetInstructions' }));
jest.mock('@/panchang/engine', () => ({
  UJJAIN_CITY_ID: 'ujjain', UJJAIN_GEO: { latitude: 23.17, longitude: 75.78, elevation: 0 },
  sunriseForDate: () => new Date('2026-11-05T01:00:00Z'),
}));
const mockCommit = jest.fn(),
  mockResolve = jest.fn(),
  mockEnable = jest.fn().mockResolvedValue(undefined),
  mockDecline = jest.fn().mockResolvedValue(undefined),
  mockComplete = jest.fn().mockResolvedValue(undefined),
  mockSetLang = jest.fn(),
  mockScale = jest.fn();
jest.mock('../QuietCompanionSheet', () => {
  const React = require('react');
  return function MockQuietSheet(p: any) { return React.createElement('QuietSheet', p, p.children); };
});
jest.mock('../QuietReminderBody', () => () => null);
jest.mock('../AppIcon', () => () => null);
jest.mock('@/utils/metaAppEvents', () => ({
  startMetaAppEvents: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('@/contexts/TourContext', () => ({
  useTour: () => ({
    shouldShowOnboardingSetup: true,
    markOnboardingSetupCompleted: mockComplete,
  }),
}));
jest.mock('@/data/gita/language', () => ({
  ...jest.requireActual('@/data/gita/language'),
  useGitaLanguage: () => ({ lang: mockLang, setLang: mockSetLang }),
}));
jest.mock('@/contexts/FontScaleContext', () => ({
  useFontScale: () => ({ scale: mockSize, setScale: mockScale }),
}));
jest.mock('@/contexts/PanchangLocationContext', () => ({
  usePanchangLocation: () => ({
    location: require('@/panchang/locations').DEFAULT_LOCATION,
    commitLocation: mockCommit,
    resolveDeviceLocation: mockResolve,
  }),
}));
jest.mock('@/contexts/NotificationPreferencesContext', () => ({
  useNotificationPreferences: () => ({
    isLoading: false,
    prefs: { times: [{ hour: 7, minute: 0 }], dailyVerseEnabled: false, festiveRemindersEnabled: false },
    permissionStatus: 'undetermined',
    canAskAgain: true,
    enableReminders: mockEnable,
    declineReminders: mockDecline,
  }),
}));
let tree: TestRenderer.ReactTestRenderer;
const sheet = () => tree.root.findByType('QuietSheet' as any);
async function mount() {
  await act(async () => {
    tree = TestRenderer.create(<OnboardingSetupSheet />);
  });
}
beforeEach(async () => {
  await AsyncStorage.clear();
  jest.clearAllMocks();
  Platform.OS = 'android';
  mockHost = true;
  mockLang = 'hi'; mockSize = 'M';
  mockPin.mockResolvedValue(true); mockSupported.mockResolvedValue(true);
});
afterEach(() => act(() => tree?.unmount()));
test('setup advances through language, city and reminders; only yes requests permission', async () => {
  await mount();
  expect(sheet().props.step).toBe(1);
  expect(sheet().props.primaryTestID).toBe('setup-language-continue');
  await act(async () => sheet().props.onPrimary());
  expect(sheet().props.step).toBe(2);
  expect(sheet().props.primaryTestID).toBe('setup-city-continue');
  expect(mockCommit).not.toHaveBeenCalled();
  await act(async () => sheet().props.onPrimary());
  expect(mockCommit).toHaveBeenCalledTimes(1);
  expect(sheet().props.step).toBe(3);
  expect(sheet().props.primaryTestID).toBe('setup-reminders-enable');
  expect(mockEnable).not.toHaveBeenCalled();
  await act(async () => sheet().props.onPrimary());
  expect(mockEnable).toHaveBeenCalledWith([{hour: 7, minute: 0}]);
  expect(mockComplete).toHaveBeenCalledTimes(1);
});
test('Not now disables both reminder families and still completes setup', async () => {
  await AsyncStorage.setItem('@vedansh/setup-step-v1', '3');
  await mount();
  await act(async () => sheet().props.onSecondary());
  expect(mockDecline).toHaveBeenCalledTimes(1);
  expect(mockEnable).not.toHaveBeenCalled();
  expect(mockComplete).toHaveBeenCalledTimes(1);
});
test('a resumed setup returns to its saved step', async () => {
  await AsyncStorage.setItem('@vedansh/setup-step-v1', '2');
  await mount();
  expect(sheet().props.step).toBe(2);
});
test('iOS completes setup only after the host Modal dismisses', async () => {
  Platform.OS = 'ios';
  await AsyncStorage.setItem('@vedansh/setup-step-v1', '3');
  await mount();
  await act(async () => sheet().props.onSecondary());
  expect(mockComplete).not.toHaveBeenCalled();
  await act(async () => sheet().props.onDismiss());
  expect(mockComplete).toHaveBeenCalledTimes(1);
});


async function languageThenCity() {
  await mount();
  await act(async () => sheet().props.onPrimary());
  expect(sheet().props.step).toBe(2);
  expect(mockPin).not.toHaveBeenCalled();
}

test('city Next commits location before automatic pinning and saves reminders as resume point', async () => {
  mockPin.mockImplementationOnce(async () => {
    expect(mockCommit).toHaveBeenCalledTimes(1);
    expect(await AsyncStorage.getItem('@vedansh/setup-step-v1')).toBe('3');
    return true;
  });
  await languageThenCity();
  await act(async () => sheet().props.onPrimary());
  expect(mockPin).toHaveBeenCalledWith('verse');
  expect(sheet().props.step).toBe(3);
  expect(mockEnable).not.toHaveBeenCalled();
});

test.each(['hi', 'en', 'gu', 'kn'] as const)('iPhone instructions follow city in %s and continue to reminders', async lang => {
  Platform.OS = 'ios'; mockLang = lang; mockSize = 'L';
  await languageThenCity();
  await act(async () => sheet().props.onPrimary());
  expect(mockCommit).toHaveBeenCalledTimes(1);
  expect(sheet().props.primaryLabel).toBe('Setup widgets continue');
  expect(sheet().props.primaryTestID).toBe('setup-widgets-continue');
  expect(tree.root.findAllByType('QuietSheet' as any)).toHaveLength(1);
  expect(await AsyncStorage.getItem('@vedansh/setup-step-v1')).toBe('widgets');
  await act(async () => sheet().props.onPrimary());
  expect(sheet().props.step).toBe(3);
  expect(nudgeSnapshot().panchangAddedAt).toEqual(expect.any(Number));
  expect(mockComplete).not.toHaveBeenCalled();
});

test('widget Not now continues reminders without declining them', async () => {
  Platform.OS = 'ios';
  await AsyncStorage.setItem('@vedansh/setup-step-v1', 'widgets');
  await mount();
  await act(async () => sheet().props.onSecondary());
  expect(sheet().props.step).toBe(3);
  expect(nudgeSnapshot().widgetDismissedAt).toEqual(expect.any(Number));
  expect(mockDecline).not.toHaveBeenCalled();
});

test('iPhone cold resume retains Panchang-only instructions and Back returns to city', async () => {
  Platform.OS = 'ios';
  await AsyncStorage.multiSet([
    ['@vedansh/setup-step-v1', 'widgets'],
    ['@vedansh/daily-bhakti-nudge', JSON.stringify({ widgetAddedAt: Date.now() })],
  ]);
  await mount();
  expect(tree.root.findByType('WidgetInstructions' as any).props.widgets).toEqual(['panchang']);
  await act(async () => sheet().props.onBack());
  expect(sheet().props.step).toBe(2);
});

test.each(['dismissed', 'completed', 'no host', 'unsupported', 'failed'])(
  '%s widgets never block reminders', async state => {
    mockHost = state !== 'no host';
    mockSupported.mockResolvedValue(state !== 'unsupported');
    if (state === 'failed') mockPin.mockRejectedValueOnce(new Error('launcher unavailable'));
    await languageThenCity();
    if (state === 'dismissed') await updateNudge({widgetDismissedAt: Date.now()});
    if (state === 'completed') await updateNudge({panchangAddedAt: Date.now()});
    await act(async () => sheet().props.onPrimary());
    expect(sheet().props.step).toBe(3);
    if (['dismissed', 'completed', 'no host', 'unsupported'].includes(state)) expect(mockPin).not.toHaveBeenCalled();
  },
);

test('repeated city Next starts one pin request', async () => {
  await languageThenCity();
  await act(async () => { sheet().props.onPrimary(); sheet().props.onPrimary(); });
  expect(mockPin).toHaveBeenCalledTimes(1);
});

test('cold restart at reminders never repeats a widget request', async () => {
  await AsyncStorage.setItem('@vedansh/setup-step-v1', '3');
  await mount();
  expect(sheet().props.step).toBe(3);
  expect(mockPin).not.toHaveBeenCalled();
});

test('failed progress write continues reminders without opening an unresumable OS dialog', async () => {
  await languageThenCity();
  (AsyncStorage.setItem as jest.Mock).mockRejectedValueOnce(new Error('disk unavailable'));
  await act(async () => sheet().props.onPrimary());
  expect(sheet().props.step).toBe(3);
  expect(mockPin).not.toHaveBeenCalled();
});

test('unmount while widget bookkeeping loads prevents a late pin request', async () => {
  await languageThenCity();
  let resolve!: (value: string | null) => void;
  (AsyncStorage.getItem as jest.Mock).mockImplementationOnce(() => new Promise(done => { resolve = done; }));
  await act(async () => { sheet().props.onPrimary(); });
  await act(async () => { tree.unmount(); });
  await act(async () => { resolve(null); });
  expect(mockPin).not.toHaveBeenCalled();
});

test('resumed reminder step sends edited time on explicit enable and permits skipping after a failed arm', async () => {
  await AsyncStorage.setItem('@vedansh/setup-step-v1', '3');
  await mount();
  const picker = tree.root.findByType(require('../TimeStepper').default);
  await act(async () => picker.props.onChange({ hour: 19, minute: 45 }));
  expect(mockEnable).not.toHaveBeenCalled();
  mockEnable.mockRejectedValueOnce(new Error('queue unavailable'));
  await act(async () => sheet().props.onPrimary());
  expect(mockEnable).toHaveBeenCalledWith([{ hour: 19, minute: 45 }]);
  expect(mockComplete).not.toHaveBeenCalled();
  await act(async () => sheet().props.onSecondary());
  expect(mockComplete).toHaveBeenCalledTimes(1);
});

test.each(['hi', 'en', 'gu', 'kn'] as const)(
  'reminder step primes the notification ask with the bring-back reason in %s (PR-B)',
  async (lang) => {
    // PR-B: the notification ask is primed with an in-context "why" before the OS
    // prompt, in all four languages. (The city ask is already primed by cityNote.)
    Platform.OS = 'android';
    mockLang = lang;
    await AsyncStorage.setItem('@vedansh/setup-step-v1', '3');
    await mount();
    expect(sheet().props.step).toBe(3);
    const rendered = JSON.stringify(tree.toJSON());
    expect(rendered).toContain(quietCopy(lang, 'reminderWhy'));
  },
);

test.each(['hi', 'en', 'gu', 'kn'] as const)('reading preview follows the selected script and size in %s', async lang => {
  mockLang = lang;
  await mount();
  const preview = () => tree.root.findByProps({ testID: 'setup-reading-preview' }).props;
  expect(preview().children).toMatch({ hi: /पाठ/, en: /passage/, gu: /પાઠ/, kn: /ಪಾಠ/ }[lang]);
  expect(preview().style.fontSize).toBe(20);
  act(() => tree.root.findByProps({ accessibilityLabel: 'Large reading size' }).props.onPress());
  expect(mockScale).toHaveBeenCalledWith('L');
  mockSize = 'L';
  act(() => tree.update(<OnboardingSetupSheet />));
  expect(preview().style.fontSize).toBe(23);
  expect(sheet().props.step).toBe(1);
});

test('a failed reminder opt-out stays retryable and never asks for permission', async () => {
  await AsyncStorage.setItem('@vedansh/setup-step-v1', '3');
  mockDecline.mockRejectedValueOnce(new Error('storage unavailable'));
  await mount();
  await act(async () => sheet().props.onSecondary());
  expect(mockComplete).not.toHaveBeenCalled();
  expect(sheet().props.busy).toBe(false);
  await act(async () => sheet().props.onSecondary());
  expect(mockComplete).toHaveBeenCalledTimes(1);
  expect(mockEnable).not.toHaveBeenCalled();
});
