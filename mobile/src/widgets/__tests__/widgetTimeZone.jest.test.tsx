import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { AppState, NativeModules, Platform, type AppStateStatus } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import WidgetCoordinator from '../WidgetCoordinator';
import { readWidgetPayload } from '../native';
import { widgetDateKey } from '../contract';

let mockRaw: string | null = null;
const mockBridge = {
  writePayload: jest.fn(async (raw: string) => { mockRaw = raw; }),
  readPayload: async () => mockRaw,
};
jest.mock('expo-modules-core', () => ({ requireOptionalNativeModule: () => mockBridge }));
jest.mock('@/utils/buildFingerprint', () => ({ currentBuildFingerprint: () => 'test' }));
jest.mock('@/data/gita/language', () => ({ useGitaLanguage: () => ({ lang: 'en', isLoading: false }) }));
jest.mock('@/contexts/PanchangLocationContext', () => ({
  usePanchangLocation: () => ({ location: require('@/panchang/locations').DEFAULT_LOCATION, isLoading: false }),
}));
jest.mock('@/panchang/usePanchang', () => ({
  usePanchangCalendarSystem: () => ['purnimant'],
  usePanchangCalendarHydrated: () => true,
}));
jest.mock('@/contexts/UserActivityContext', () => ({ useUserActivity: () => ({ activity: {}, isLoading: false }) }));
jest.mock('@/contexts/JapamCounterContext', () => ({ useJapamCounter: () => ({ entries: {}, isLoading: false }) }));
jest.mock('@/utils/runWhenIdle', () => ({ runWhenIdle: (task: () => void) => task() }));

async function publishedVerse() {
  const state = await readWidgetPayload();
  if (state.kind !== 'ready') throw new Error(state.kind);
  const { verses } = state.payload;
  const date = widgetDateKey(new Date(), verses.timeZone);
  const verse = verses.days.find(day => day.dateKey === date);
  if (!verse) throw new Error('Missing verse for ' + date);
  return { date, source: verse.source, deepLink: verse.deepLink };
}

test.each(['ios', 'android'] as const)('%s warm foreground after changing device zone publishes the local daily verse', async os => {
  const previousOS = Platform.OS;
  const previousModule = NativeModules.VedanshWidget;
  Object.defineProperty(Platform, 'OS', { configurable: true, value: os });
  NativeModules.VedanshWidget = mockBridge;
  mockRaw = null;
  mockBridge.writePayload.mockClear();
  jest.useFakeTimers({ now: new Date('2026-12-08T04:58:00Z'), doNotFake: ['performance'] });
  await AsyncStorage.clear();
  let zone = 'America/New_York';
  const resolve = Intl.DateTimeFormat.prototype.resolvedOptions;
  jest.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockImplementation(function (this: Intl.DateTimeFormat) {
    return { ...resolve.call(this), timeZone: zone };
  });
  let change!: (state: AppStateStatus) => void;
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, callback) => {
    change = callback;
    return { remove: jest.fn() };
  });
  let tree: TestRenderer.ReactTestRenderer | undefined;
  try {
    await act(async () => { tree = TestRenderer.create(<WidgetCoordinator />); });
    await jest.runAllTimersAsync();
    const previous = await publishedVerse();
    expect(previous.date).toBe('2026-12-07');
    change('background');
    jest.setSystemTime(new Date('2026-12-08T05:02:00Z'));
    // Even while the app sleeps, the precomputed window contains the next verse.
    const next = await publishedVerse();
    expect(next.date).toBe('2026-12-08');
    expect(next.deepLink).not.toBe(previous.deepLink);

    // The device is now on Pacific time, still December 7. No other preference
    // or React render is required to detect the change on the active event.
    zone = 'America/Los_Angeles';
    change('active');
    await jest.runAllTimersAsync();
    expect(await publishedVerse()).toEqual(previous);

    jest.setSystemTime(new Date('2026-12-08T08:02:00Z'));
    expect(await publishedVerse()).toEqual(next);
    expect(mockBridge.writePayload).toHaveBeenCalledTimes(2);
  } finally {
    act(() => tree?.unmount());
    Object.defineProperty(Platform, 'OS', { configurable: true, value: previousOS });
    NativeModules.VedanshWidget = previousModule;
    jest.restoreAllMocks();
    jest.useRealTimers();
  }
});
