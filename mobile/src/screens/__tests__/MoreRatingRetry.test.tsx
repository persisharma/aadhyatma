import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { Linking, Modal, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { NavigationContext } from '@react-navigation/native';
import { FontScaleProvider } from '@/contexts/FontScaleContext';
import { ThemeProvider } from '@/theme/ThemeContext';
import { GitaLanguageProvider } from '@/data/gita/language';
import { NotificationPreferencesProvider } from '@/contexts/NotificationPreferencesContext';
import { JapamAlarmsProvider } from '@/contexts/JapamAlarmsContext';
import { TourProvider } from '@/contexts/TourContext';
import { UserActivityProvider } from '@/contexts/UserActivityContext';
import { RatingPromptProvider } from '@/contexts/RatingPromptContext';
import { completeLaunchSelection, hydrateLaunchAsks } from '@/components/launchAskStore';
import { reportRatingAsk } from '@/contexts/ratingAsk';
import { APP_TOUR_VERSION } from '@/data/tour/whatsNew';
import { __resetAnalyticsBus } from '@/analytics/eventBus';
import type { QueuedEvent } from '@/analytics/eventsPure';
import { parseRatingPromptState, RATING_PROMPT_STORAGE_KEY, storeListingUrl, storeReviewUrl } from '@/data/ratingPrompt';
import RatingPromptSheet from '@/components/RatingPromptSheet';
import MoreScreen from '../MoreScreen';

jest.mock('expo-notifications', () => ({
  getPermissionsAsync: async () => ({ status: 'undetermined', canAskAgain: true }),
  getAllScheduledNotificationsAsync: async () => [],
}));
jest.mock('expo', () => ({ requireOptionalNativeModule: () => null }));
jest.mock('expo-modules-core', () => ({ requireOptionalNativeModule: () => null }));

const blurListeners = new Set<() => void>();
const navigation = {
  isFocused: () => true,
  addListener: (event: string, callback: () => void) => {
    if (event === 'blur') blurListeners.add(callback);
    return () => blurListeners.delete(callback);
  },
  getParent: () => undefined,
};
let tree: TestRenderer.ReactTestRenderer;
async function mount() {
  await act(async () => {
    tree = TestRenderer.create(
      <NavigationContext.Provider value={navigation as never}>
        <FontScaleProvider><ThemeProvider><GitaLanguageProvider initialLang="en">
          <NotificationPreferencesProvider><UserActivityProvider><JapamAlarmsProvider><TourProvider>
            <RatingPromptProvider>
              <MoreScreen navigation={navigation as never} route={{ key: 'More', name: 'MoreHome' }} />
              <RatingPromptSheet />
            </RatingPromptProvider>
          </TourProvider></JapamAlarmsProvider></UserActivityProvider></NotificationPreferencesProvider>
        </GitaLanguageProvider></ThemeProvider></FontScaleProvider>
      </NavigationContext.Provider>
    );
  });
}
function button(label: string) {
  return tree.root.findAll(n => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function')[0];
}
async function tap(label: string) {
  expect(button(label)).toBeDefined();
  await act(async () => { button(label).props.onPress(); });
}
function sheet() { return tree.root.findByType(RatingPromptSheet).findByType(Modal); }
async function saved() { return parseRatingPromptState(await AsyncStorage.getItem(RATING_PROMPT_STORAGE_KEY)); }
async function sentiments() {
  const events: QueuedEvent[] = JSON.parse(await AsyncStorage.getItem('@vedansh/analytics-queue') ?? '[]');
  return events.filter(e => e.name === 'in_app_sentiment').map(e => e.params?.value);
}
beforeEach(async () => {
  jest.useFakeTimers();
  await AsyncStorage.clear();
  __resetAnalyticsBus();
  jest.clearAllMocks();
});
afterEach(() => {
  if (tree) act(() => tree.unmount());
  jest.restoreAllMocks();
  jest.useRealTimers();
});

it('keeps More available on iOS after both store URLs fail and retries once', async () => {
  jest.replaceProperty(Platform, 'OS', 'ios');
  const link = jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('No handler'));
  await mount();
  await tap('Rate the app');
  expect(link.mock.calls.flat()).toEqual([storeReviewUrl('ios'), storeListingUrl('ios')]);
  expect(sheet().props.visible).toBe(false);
  link.mockResolvedValue(true);
  const retry = button('Try again');
  expect(retry).toBeDefined();
  await act(async () => { retry.props.onPress(); retry.props.onPress(); });
  expect(link.mock.calls.flat()).toEqual([storeReviewUrl('ios'), storeListingUrl('ios'), storeReviewUrl('ios')]);
  expect(button('Try again')).toBeUndefined();
  expect(await AsyncStorage.getItem(RATING_PROMPT_STORAGE_KEY)).toBeNull();
});

it.each([2, 5])('preserves the Android %i-star choice through failure and an explicit retry', async stars => {
  jest.replaceProperty(Platform, 'OS', 'android');
  const link = jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('No handler'));
  await mount();
  await tap('Rate the app');
  await tap(`Rate ${stars} stars`);
  if (stars === 2) await tap('Rate Vedansh on the store');
  expect(link.mock.calls.flat()).toEqual([storeReviewUrl('android'), storeListingUrl('android')]);
  expect(await sentiments()).toEqual([stars === 2 ? 'negative' : 'positive']);
  expect((await saved()).storeHandoffCount).toBe(0);
  expect(sheet().props.visible).toBe(true);
  if (stars === 2) expect((await saved()).response).toBe('low');
  link.mockResolvedValue(true);
  const retry = button('Try again');
  expect(retry).toBeDefined();
  await act(async () => { retry.props.onPress(); retry.props.onPress(); });
  expect(link.mock.calls.flat()).toEqual([storeReviewUrl('android'), storeListingUrl('android'), storeReviewUrl('android')]);
  expect(sheet().props.visible).toBe(false);
  expect(await saved()).toMatchObject({ askCount: 0, storeHandoffCount: 1, response: 'store' });
  expect(await sentiments()).toEqual([stars === 2 ? 'negative' : 'positive']);
});

it('leaving More on iOS cancels the pending fallback and preserves saved review history', async () => {
  jest.replaceProperty(Platform, 'OS', 'ios');
  const raw = JSON.stringify({ outcome: 'rated', storeHandoffCount: 1 });
  await AsyncStorage.setItem(RATING_PROMPT_STORAGE_KEY, raw);
  let refuse!: (reason: Error) => void;
  const link = jest.spyOn(Linking, 'openURL').mockImplementationOnce(
    () => new Promise((_, reject) => { refuse = reject; }));
  await mount();
  await tap('Rate the app');
  act(() => blurListeners.forEach(listener => listener()));
  await act(async () => { refuse(new Error('No handler')); });
  expect(link.mock.calls.flat()).toEqual([storeReviewUrl('ios')]);
  expect(button('Try again')).toBeUndefined();
  expect(await AsyncStorage.getItem(RATING_PROMPT_STORAGE_KEY)).toBe(raw);
});

it('Back during an Android retry cancels its fallback, keeps the low-star pause and leaves More usable', async () => {
  jest.replaceProperty(Platform, 'OS', 'android');
  await AsyncStorage.multiSet([
    ['@vedansh/tour-completed-v', APP_TOUR_VERSION],
    ['@vedansh/whats-new-seen-v', APP_TOUR_VERSION],
    ['@vedansh/onboarding-phase', 'done'],
    [RATING_PROMPT_STORAGE_KEY, JSON.stringify({ askCount: 3, lastAskedAt: Date.now() - 5000 })],
  ]);
  await hydrateLaunchAsks();
  completeLaunchSelection();
  const link = jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('Offline'));
  await mount();
  act(() => reportRatingAsk('verse-shared'));
  await tap('Rate the app');
  await tap('Rate 2 stars');
  await tap('Rate Vedansh on the store');
  const low = await saved();
  expect(low).toMatchObject({ askCount: 3, response: 'low', storeHandoffCount: 0 });
  let refuse!: (reason: Error) => void;
  link.mockImplementationOnce(() => new Promise((_, reject) => { refuse = reject; }));
  await tap('Try again');
  expect(button('Try again').props.disabled).toBe(true);
  await act(async () => { sheet().props.onRequestClose(); });
  expect(sheet().props.visible).toBe(false);
  await act(async () => { refuse(new Error('Late rejection')); });
  act(() => reportRatingAsk('verse-shared'));
  await act(async () => { jest.advanceTimersByTime(86400000); });
  expect(sheet().props.visible).toBe(false);
  expect(link).toHaveBeenCalledTimes(3);
  expect(await saved()).toEqual(low);
  await tap('Rate the app');
  expect(button('Rate 2 stars')).toBeDefined();
  expect(button('Try again')).toBeUndefined();
  await tap('Maybe later');
  expect(await saved()).toEqual(low);
});

it.each(['ios', 'android'] as const)('accepts a successful fallback once on %s', async os => {
  jest.replaceProperty(Platform, 'OS', os);
  const link = jest.spyOn(Linking, 'openURL')
    .mockRejectedValueOnce(new Error('First attempt failed')).mockResolvedValue(true);
  await mount();
  await tap('Rate the app');
  if (os === 'android') await tap('Rate 4 stars');
  expect(link.mock.calls.flat()).toEqual([storeReviewUrl(os), storeListingUrl(os)]);
  expect(button('Try again')).toBeUndefined();
  expect(sheet().props.visible).toBe(false);
  expect((await saved()).storeHandoffCount).toBe(os === 'android' ? 1 : 0);
});

it.each([1, 2, 3, 4, 5])('records %i stars and only automatically opens Play for 4–5', async stars => {
  jest.replaceProperty(Platform, 'OS', 'android');
  const link = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
  await mount();
  await tap('Rate the app');
  await tap(stars === 1 ? 'Rate 1 star' : `Rate ${stars} stars`);
  if (stars <= 3) {
    const reason = button('Audio problems');
    expect(reason).toBeDefined();
    await act(async () => { reason.props.onPress(); reason.props.onPress(); });
    await tap('Close');
    expect((await saved()).response).toBe('low');
  }
  expect(link).toHaveBeenCalledTimes(stars >= 4 ? 1 : 0);
  const events: QueuedEvent[] = JSON.parse(await AsyncStorage.getItem('@vedansh/analytics-queue') ?? '[]');
  expect(events.filter(e => e.name === 'in_app_sentiment').map(e => e.params))
    .toEqual([{ value: stars >= 4 ? 'positive' : 'negative', stars }]);
  expect(events.filter(e => e.name === 'rating_feedback').map(e => e.params))
    .toEqual(stars <= 3 ? [{ stars, reason: 'audio' }] : []);
  expect(events.filter(e => e.name === 'store_review_requested')).toHaveLength(stars >= 4 ? 1 : 0);
});

it('allows Back without feedback and starts a fresh choice on the next opening', async () => {
  jest.replaceProperty(Platform, 'OS', 'android');
  const link = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
  await mount();
  await tap('Rate the app');
  await tap('Rate 3 stars');
  await act(async () => { sheet().props.onRequestClose(); });
  expect(sheet().props.visible).toBe(false);
  await tap('Rate the app');
  await tap('Rate 1 star');
  await tap('Reminders');
  expect(button('Reminders').props.accessibilityState).toEqual({ selected: true, disabled: true });
  await tap('Close');
  await tap('Rate the app');
  await tap('Rate 2 stars');
  expect(button('Reminders').props.accessibilityState).toEqual({ selected: false, disabled: false });
  await tap('Other');
  const events: QueuedEvent[] = JSON.parse(await AsyncStorage.getItem('@vedansh/analytics-queue') ?? '[]');
  expect(events.filter(e => e.name === 'rating_feedback').map(e => e.params))
    .toEqual([{ stars: 1, reason: 'reminders' }, { stars: 2, reason: 'other' }]);
  expect(link).not.toHaveBeenCalled();
});
