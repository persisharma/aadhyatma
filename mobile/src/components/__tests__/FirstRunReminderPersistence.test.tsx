import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import OnboardingSetupSheet from '@/components/OnboardingSetupSheet';
import { quietCopy } from '@/components/quietCompanionCopy';
import { TourProvider, useTour } from '@/contexts/TourContext';
import { NotificationPreferencesProvider, useNotificationPreferences } from '@/contexts/NotificationPreferencesContext';
import { resetNotificationFamiliesForTests } from '@/notifications/familyArm';
import type { Lang } from '@/data/gita/language';
import type { NotificationRequestInput } from 'expo-notifications';
let mockLang: Lang = 'en';
let mockSize: 'M' | 'L' = 'M';
jest.mock('@/widgets/native', () => ({ hasWidgetHost: () => false }));
jest.mock('@/components/DailyBhaktiNudge', () => ({ WidgetHowToBody: 'WidgetInstructions' }));
jest.mock('@/panchang/engine', () => ({
  UJJAIN_CITY_ID: 'ujjain', UJJAIN_GEO: { latitude: 23.17, longitude: 75.78, elevation: 0 },
  sunriseForDate: () => new Date('2026-11-05T01:00:00Z'),
}));
jest.mock('@/components/QuietCompanionSheet', () => {
  const React = require('react');
  return function MockQuietSheet(p: any) { return React.createElement('QuietSheet', p, p.children); };
});
jest.mock('@/components/QuietReminderBody', () => () => null);
jest.mock('@/components/AppIcon', () => () => null);
jest.mock('@/utils/metaAppEvents', () => ({
  startMetaAppEvents: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('@/data/gita/language', () => ({
  ...jest.requireActual('@/data/gita/language'),
  useGitaLanguage: () => ({ lang: mockLang, setLang: jest.fn() }),
}));
jest.mock('@/contexts/FontScaleContext', () => ({
  useFontScale: () => ({ scale: mockSize, setScale: jest.fn() }),
}));
jest.mock('@/contexts/PanchangLocationContext', () => ({
  usePanchangLocation: () => ({
    location: require('@/panchang/locations').DEFAULT_LOCATION,
    commitLocation: jest.fn(),
    resolveDeviceLocation: jest.fn(),
  }),
}));

const prefsKey = '@vedansh/notif-prefs';
const phaseKey = '@vedansh/onboarding-phase';
const mockQueue = new Map<string, NotificationRequestInput>();
const mockRequest = jest.fn();
let mockGranted = false;
jest.mock('expo-notifications', () => ({
  getPermissionsAsync: async () => ({ status: mockGranted ? 'granted' : 'undetermined', canAskAgain: !mockGranted }),
  requestPermissionsAsync: () => mockRequest(),
  scheduleNotificationAsync: async (slot: NotificationRequestInput & { identifier: string }) => {
    mockQueue.set(slot.identifier, slot);
    return slot.identifier;
  },
  cancelScheduledNotificationAsync: async (id: string) => mockQueue.delete(id),
  getAllScheduledNotificationsAsync: async () => [...mockQueue.values()],
  SchedulableTriggerInputTypes: { DATE: 'date' },
}));
jest.mock('@/notifications/notificationChannels', () => ({
  ensureFamilyChannel: async () => 'dailyVerse',
  settleAfter: (_family: string, pending: Promise<unknown>) => pending,
}));

let tree: TestRenderer.ReactTestRenderer;
let tour: ReturnType<typeof useTour>;
let notifications: ReturnType<typeof useNotificationPreferences>;
function Probe() {
  tour = useTour();
  notifications = useNotificationPreferences();
  return null;
}
async function mount() {
  await act(async () => {
    tree = TestRenderer.create(
      <TourProvider><NotificationPreferencesProvider><Probe /><OnboardingSetupSheet /></NotificationPreferencesProvider></TourProvider>
    );
  });
}
const sheet = () => tree.root.findByType('QuietSheet' as any);
const write = jest.mocked(AsyncStorage.setItem);
const originalWrite = write.getMockImplementation()!;
function failNextPreferenceWrite() {
  write.mockImplementation(async (key, value) => {
    if (key === prefsKey) {
      write.mockImplementation(originalWrite);
      throw new Error('storage temporarily unavailable');
    }
    return originalWrite(key, value);
  });
}
beforeEach(async () => {
  await AsyncStorage.clear();
  mockQueue.clear();
  resetNotificationFamiliesForTests();
  mockGranted = false;
  mockLang = 'en';
  mockSize = 'M';
  mockRequest.mockReset().mockImplementation(async () => {
    mockGranted = true;
    return { status: 'granted', canAskAgain: false };
  });
  await AsyncStorage.setItem('@vedansh/setup-step-v1', '3');
});
afterEach(() => {
  write.mockImplementation(originalWrite);
  act(() => tree?.unmount());
});

test.each(['android', 'ios'] as const)('%s retries a failed write and retains the queue after cold launch', async os => {
  Platform.OS = os;
  await mount();
  expect(sheet().props.visible).toBe(true);
  failNextPreferenceWrite();
  await act(async () => sheet().props.onPrimary());
  expect(sheet().props.visible).toBe(true);
  expect(tree.root.findAllByProps({ accessibilityRole: 'alert' })[0].props.children).toBe(quietCopy('en', 'scheduleFailed'));
  expect(mockQueue.size).toBe(0);
  expect(await AsyncStorage.getItem(prefsKey)).toBeNull();
  expect(await AsyncStorage.getItem(phaseKey)).toBe('setup');
  await act(async () => sheet().props.onPrimary());
  if (os === 'ios') await act(async () => sheet().props.onDismiss());
  expect(await AsyncStorage.getItem(phaseKey)).toBe('done');
  const accepted = [...mockQueue.keys()].sort();
  expect(accepted).toHaveLength(os === 'ios' ? 20 : 30);
  expect(mockRequest).toHaveBeenCalledTimes(1);
  act(() => tree.unmount());
  resetNotificationFamiliesForTests();
  await mount();
  expect(tour.shouldShowOnboardingSetup).toBe(false);
  expect(notifications.prefs.dailyVerseEnabled).toBe(true);
  expect([...mockQueue.keys()].sort()).toEqual(accepted);
});

test('failed replay preserves a legacy enabled time and skipping leaves its alerts in place', async () => {
  Platform.OS = 'android';
  mockGranted = true;
  const time = { hour: 9, minute: 15 };
  await AsyncStorage.setItem(prefsKey, JSON.stringify({ dailyVerseEnabled: true, time }));
  await AsyncStorage.setItem(phaseKey, 'setup');
  await mount();
  const originalIds = [...mockQueue.keys()].sort();
  expect(originalIds).toHaveLength(30);
  const picker = tree.root.findByType(require('../TimeStepper').default);
  await act(async () => picker.props.onChange({ hour: 18, minute: 0 }));
  failNextPreferenceWrite();
  await act(async () => sheet().props.onPrimary());
  expect([...mockQueue.keys()].sort()).toEqual(originalIds);
  expect(notifications.prefs.times).toEqual([time]);
  await act(async () => sheet().props.onSecondary());
  expect(await AsyncStorage.getItem(phaseKey)).toBe('done');
  expect([...mockQueue.keys()].sort()).toEqual(originalIds);
});

test.each(['hi', 'en', 'gu', 'kn', 'mr', 'te'] as const)('%s exposes the localized recovery alert at both reading sizes', async lang => {
  Platform.OS = 'android';
  mockLang = lang;
  for (const size of ['M', 'L'] as const) {
    mockSize = size;
    await mount();
    failNextPreferenceWrite();
    await act(async () => sheet().props.onPrimary());
    expect(tree.root.findAllByProps({ accessibilityRole: 'alert' })[0].props.children).toBe(quietCopy(lang, 'scheduleFailed'));
    expect(sheet().props.busy).toBe(false);
    if (size === 'M') act(() => tree.unmount());
  }
});
