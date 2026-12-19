import AsyncStorage from '@react-native-async-storage/async-storage';
import React from 'react';
import { AppState, Alert, Linking, StyleSheet, Text, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent, type AppStateStatus } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';

import Screen from '@/screens/SocialGalleryScreen';
import HomeInstagramUpdate from '@/components/home/HomeInstagramUpdate';
import { ENGAGEMENT_PROMPTS, newSocialPromptState } from '@/data/engagementPrompts';
import type { Lang } from '@/data/gita/language';
import { FACEBOOK_REELS_URL, facebookWatchUrl } from '@/social/homeWatchLinks';
import { createHomeSocialTracker } from '@/social/homeSocialTracker';
import { getVisibleInstagramItem, type InstagramSnapshot } from '@/social/instagramFeedContract';

const mockEmit = jest.fn();
const mockConfirm = jest.fn();
const mockGallery = jest.fn();
jest.mock('@/analytics/eventBus', () => ({ emitEvent: (...args: unknown[]) => mockEmit(...args) }));
let mockLang: Lang = 'en';
let mockFocused = true;
let mockSocial = newSocialPromptState();
jest.mock('expo/virtual/env', () => ({
  env: { EXPO_PUBLIC_INSTAGRAM_FEED_URL: 'https://cdn.example.test/mobile/social/instagram-latest.json' },
}));
jest.mock('@/data/gita/language', () => ({ useGitaLanguage: () => ({ lang: mockLang }) }));
jest.mock('@/contexts/RatingPromptContext', () => ({
  useRatingPrompt: () => ({ state: { social: mockSocial }, confirmFollowing: mockConfirm }),
}));
jest.mock('@react-navigation/native', () => ({ useIsFocused: () => mockFocused }));
let mockIdleBlocked = false;
jest.mock('@/utils/runWhenIdle', () => ({
  runWhenIdle: (task: () => void) => {
    if (!mockIdleBlocked) task();
    return { cancel: jest.fn() };
  },
}));
jest.mock('@/components/AppIcon', () => 'AppIcon');
jest.mock('expo-linear-gradient', () => ({ LinearGradient: 'LinearGradient' }));

const HOUR = 60 * 60 * 1000;
const NOW = Date.parse('2026-12-13T10:00:00Z');
const first: NonNullable<InstagramSnapshot['item']> = {
  id: '17',
  permalink: 'https://www.instagram.com/reel/JaimalaDemo/',
  thumbnailUrl: 'https://scontent.cdninstagram.com/thumb.jpg',
  kind: 'reel',
  publicSince: NOW - HOUR,
  title: 'लक्ष्मण 14 साल क्यों नहीं सोए?',
};
const second: NonNullable<InstagramSnapshot['item']> = {
  id: '18',
  permalink: 'https://www.instagram.com/p/RamDarbarDemo/',
  kind: 'post',
  publicSince: NOW - 1000,
};

const testFetch = jest.fn();
const previousFetch = global.fetch;
const initialAppState = AppState.currentState;
const facebookPage = ENGAGEMENT_PROMPTS.facebookUrl;
let tree: TestRenderer.ReactTestRenderer | undefined;
let notifyAppState: (state: AppStateStatus) => void;
const feed = (item: InstagramSnapshot['item'], verifiedAt = Date.now()) => ({
  ok: true, status: 200, headers: { get: () => null },
  text: async () => JSON.stringify({ version: 1, verifiedAt, item }),
});
const openUrl = jest.spyOn(Linking, 'openURL');
const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});

const recorded = jest.fn();
let tracker: ReturnType<typeof createHomeSocialTracker>;
const layout = (y: number, height: number) => ({ nativeEvent: { layout: { y, height } } } as LayoutChangeEvent);
function scroll(y: number) {
  tracker.onScroll({ nativeEvent: { contentOffset: { y }, layoutMeasurement: { height: 500 } } } as NativeSyntheticEvent<NativeScrollEvent>);
}
async function mount() {
  tracker = createHomeSocialTracker(recorded);
  await act(async () => { tree = TestRenderer.create(<HomeInstagramUpdate onGallery={mockGallery} tracker={tracker} day="2026-12-13" />); });
}

async function unmount() {
  await act(async () => tree?.unmount());
  tree = undefined;
}

function found(id: string) {
  return tree?.root.findAll(node => node.props.testID === id) ?? [];
}

function control(id: string) {
  return found(id).find(node => node.props.accessibilityRole && typeof node.props.onPress === 'function')!;
}

function shown() {
  return tree?.root.findAllByType(Text).map(node => [node.props.children].flat(Infinity).join('')) ?? [];
}

async function tick(ms: number) {
  await act(async () => { await jest.advanceTimersByTimeAsync(ms); });
}

beforeEach(async () => {
  jest.useFakeTimers({ now: NOW });
  await AsyncStorage.clear();
  recorded.mockClear();
  mockIdleBlocked = false;
  mockLang = 'en';
  mockFocused = true;
  mockSocial = newSocialPromptState();
  ENGAGEMENT_PROMPTS.facebookUrl = facebookPage;
  global.fetch = testFetch.mockReset().mockImplementation(async () => feed(first));
  openUrl.mockReset().mockResolvedValue(undefined);
  alert.mockClear();
  mockGallery.mockClear();
  mockEmit.mockClear();
  mockConfirm.mockClear();
  AppState.currentState = 'active';
  const callbacks = new Set<(status: AppStateStatus) => void>();
  notifyAppState = status => {
    AppState.currentState = status;
    callbacks.forEach(callback => callback(status));
  };
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, handler) => {
    callbacks.add(handler);
    return { remove: () => { callbacks.delete(handler); } };
  });
});

afterEach(async () => {
  await unmount();
  ENGAGEMENT_PROMPTS.facebookUrl = facebookPage;
  jest.spyOn(AppState, 'addEventListener').mockRestore();
  jest.useRealTimers();
});

afterAll(() => {
  global.fetch = previousFetch;
  AppState.currentState = initialAppState;
  openUrl.mockRestore();
  alert.mockRestore();
});

test('dismiss and relaunch hide the same media; the next ID returns as a post', async () => {
  await mount();
  expect(shown().slice(0, 2)).toEqual(["Today's story", first.title]);
  await act(async () => control('home-instagram-dismiss').props.onPress());
  expect(found('home-instagram-open')).toHaveLength(0);
  expect(openUrl).not.toHaveBeenCalled();
  await unmount();
  await mount();
  expect(found('home-instagram-open')).toHaveLength(0);
  testFetch.mockImplementation(async () => feed(second));
  await tick(5 * 60 * 1000);
  expect(shown()[0]).toBe("Today's post");
  expect(shown().join(' ')).not.toMatch(/story|सोए|ago/);
});

test('links the exact media and keeps it available after a successful handoff', async () => {
  openUrl.mockRejectedValueOnce(new Error('open failed'));
  await mount();
  await act(async () => control('home-instagram-open').props.onPress());
  expect(openUrl).toHaveBeenCalledWith(first.permalink);
  expect(alert).toHaveBeenCalled();
  expect(control('home-instagram-open')).toBeDefined();
  await act(async () => control('home-instagram-open').props.onPress());
  expect(control('home-instagram-open')).toBeDefined();
  await unmount();
  await mount();
  expect(control('home-instagram-open')).toBeDefined();
});

test('each watch button hands off to its own platform and neither marks the item seen', async () => {
  openUrl.mockRejectedValueOnce(new Error('open failed'));
  await mount();
  expect(control('home-watch-instagram').props.accessibilityLabel).toBe("Today's story. Watch on Instagram");
  expect(control('home-watch-facebook').props.accessibilityLabel).toBe("Today's story. Watch on Facebook");
  await act(async () => control('home-watch-facebook').props.onPress());
  expect(openUrl).toHaveBeenLastCalledWith(FACEBOOK_REELS_URL);
  expect(alert).toHaveBeenCalledWith('Facebook', expect.stringContaining('Try again'));
  expect(control('home-watch-facebook')).toBeDefined();
  await act(async () => control('home-watch-facebook').props.onPress());
  expect(control('home-instagram-open')).toBeDefined();
  await unmount();
  await mount();
  expect(control('home-instagram-open')).toBeDefined();

  testFetch.mockImplementation(async () => feed(second));
  await tick(5 * 60 * 1000);
  await act(async () => control('home-watch-facebook').props.onPress());
  expect(openUrl).toHaveBeenLastCalledWith(facebookPage);
  await unmount();
  await AsyncStorage.clear();
  testFetch.mockImplementation(async () => feed(first));
  await mount();
  await act(async () => control('home-watch-instagram').props.onPress());
  expect(openUrl).toHaveBeenLastCalledWith(first.permalink);
  expect(control('home-instagram-open')).toBeDefined();
});

test('the Facebook watch button follows the page link: reels tab, page, or no button', () => {
  expect(facebookWatchUrl('reel')).toBe(FACEBOOK_REELS_URL);
  expect(new URL(FACEBOOK_REELS_URL).searchParams.get('sk')).toBe('reels_tab');
  expect(facebookWatchUrl('post')).toBe(facebookPage);
  expect(facebookWatchUrl('reel', 'https://example.org/reels')).toBe(facebookPage);
  expect(facebookWatchUrl('reel', null)).toBe(facebookPage);
  ENGAGEMENT_PROMPTS.facebookUrl = null;
  expect(facebookWatchUrl('reel')).toBeNull();
});

test('without a Facebook page the card offers Instagram alone', async () => {
  ENGAGEMENT_PROMPTS.facebookUrl = null;
  await mount();
  expect(control('home-watch-instagram')).toBeDefined();
  expect(found('home-watch-facebook')).toHaveLength(0);
});

test('separate profile links keep the card and both unconfirmed actions available', async () => {
  await mount();
  await act(async () => control('home-follow-instagram').props.onPress());
  expect(openUrl).toHaveBeenNthCalledWith(1, ENGAGEMENT_PROMPTS.instagramUrl);
  await act(async () => control('home-follow-facebook').props.onPress());
  expect(openUrl).toHaveBeenNthCalledWith(2, ENGAGEMENT_PROMPTS.facebookUrl);
  expect(control('home-follow-instagram')).toBeDefined();
  expect(control('home-follow-facebook')).toBeDefined();
  expect(control('home-instagram-open')).toBeDefined();
  await unmount();
  await mount();
  expect(control('home-follow-instagram')).toBeDefined();
  expect(control('home-follow-facebook')).toBeDefined();
  await act(async () => control('home-instagram-open').props.onPress());
  expect(openUrl).toHaveBeenNthCalledWith(3, first.permalink);
  expect(control('home-instagram-open')).toBeDefined();
});

test('fits the media in a shorter row and keeps both follow targets at least 44dp tall', async () => {
  await mount();
  const styleFor = (id: string) => StyleSheet.flatten(control(id).props.style({ pressed: false }));
  expect(styleFor('home-instagram-open').minHeight).toBe(48);
  for (const id of ['home-watch-instagram', 'home-watch-facebook', 'home-follow-instagram', 'home-follow-facebook']) {
    const style = styleFor(id);
    expect(style.minHeight).toBeGreaterThanOrEqual(44);
    expect(style.flex).toBe(1);
  }
});

test('each platform uses its own explicit confirmation and respects missing links', async () => {
  mockSocial.confirmed = { instagram: true };
  await mount();
  expect(found('home-follow-instagram')).toHaveLength(0);
  expect(control('home-follow-facebook')).toBeDefined();
  await unmount();
  mockSocial.confirmed = { facebook: true };
  await mount();
  expect(control('home-follow-instagram')).toBeDefined();
  expect(found('home-follow-facebook')).toHaveLength(0);
  await unmount();
  mockSocial.confirmed = {};
  ENGAGEMENT_PROMPTS.facebookUrl = null;
  await mount();
  expect(control('home-follow-instagram')).toBeDefined();
  expect(found('home-follow-facebook')).toHaveLength(0);
});

test('a failed Facebook profile handoff leaves the button available to retry', async () => {
  openUrl.mockRejectedValueOnce(new Error('profile failed'));
  await mount();
  await act(async () => control('home-follow-facebook').props.onPress());
  expect(alert).toHaveBeenCalledWith('Facebook', expect.stringContaining('Try again'));
  await act(async () => control('home-follow-facebook').props.onPress());
  expect(openUrl).toHaveBeenCalledTimes(2);
  expect(control('home-instagram-open')).toBeDefined();
});

test('disabling hides the whole card, clears its cache and allows an unseen item after re-enable', async () => {
  await mount();
  expect(control('home-follow-facebook')).toBeDefined();
  testFetch.mockResolvedValueOnce({ status: 204 });
  await tick(5 * 60 * 1000);
  for (const id of ['home-instagram-update', 'home-instagram-open', 'home-follow-instagram', 'home-follow-facebook']) {
    expect(found(id)).toHaveLength(0);
  }
  expect(await AsyncStorage.getItem('vedansh:home-instagram:v1:snapshot')).toBeNull();
  await unmount();
  testFetch.mockRejectedValueOnce(new Error('offline'));
  await mount();
  expect(found('home-instagram-update')).toHaveLength(0);
  await tick(5 * 60 * 1000);
  expect(control('home-instagram-open')).toBeDefined();
  expect(control('home-follow-instagram')).toBeDefined();
  expect(control('home-follow-facebook')).toBeDefined();
});

test('a cold start paints the saved item before rechecking and preserves dismissals across toggles', async () => {
  await mount();
  await act(async () => control('home-instagram-dismiss').props.onPress());
  testFetch.mockResolvedValueOnce(feed(second));
  await tick(5 * 60 * 1000);
  await unmount();
  let disable = () => {};
  testFetch.mockImplementationOnce(() => new Promise(resolve => { disable = () => resolve({ status: 204 }); }));
  await mount();
  expect(shown()).toContain("Today's post");
  await act(async () => disable());
  expect(found('home-instagram-open')).toHaveLength(0);
  await tick(5 * 60 * 1000);
  expect(found('home-instagram-open')).toHaveLength(0);
  expect(testFetch).toHaveBeenCalledTimes(4);
});

test('an offline restart ignores a recent snapshot left by an older app', async () => {
  await AsyncStorage.setItem('vedansh:home-instagram:v1:snapshot', JSON.stringify({
    checkedAt: NOW, snapshot: { version: 1, verifiedAt: NOW, item: first },
  }));
  testFetch.mockRejectedValueOnce(new Error('offline'));
  await mount();
  expect(tree?.toJSON()).toBeNull();
  expect(alert).not.toHaveBeenCalled();
  await tick(5 * 60 * 1000);
  expect(control('home-instagram-open')).toBeDefined();
  expect(testFetch.mock.calls[1][1]).toEqual({ signal: expect.anything() });
});

test.each([
  ['network', async () => { throw new Error('offline'); }],
  ['service', async () => ({ ...feed(first), ok: false, status: 503 })],
  ['invalid JSON', async () => ({ ...feed(first), text: async () => '{' })],
  ['invalid media', async () => feed({ ...first, permalink: 'https://example.org' })],
  ['future timestamp', async () => feed(first, NOW + HOUR)],
  ['older snapshot', async () => feed(first, NOW - 1)],
] as const)('%s failure keeps the last valid card silently, then retries', async (_, failure) => {
  await mount();
  expect(control('home-watch-facebook')).toBeDefined();
  testFetch.mockImplementationOnce(failure);
  await tick(5 * 60 * 1000 - 8000);
  expect(shown()).toContain(first.title);
  expect(alert).not.toHaveBeenCalled();
  await tick(5 * 60 * 1000);
  expect(control('home-watch-facebook')).toBeDefined();
});

test('foreground refresh keeps the last good item on failure', async () => {
  await mount();
  await act(async () => notifyAppState('background'));
  testFetch.mockRejectedValueOnce(new Error('offline'));
  await act(async () => notifyAppState('active'));
  expect(shown()).toContain(first.title);
  expect(testFetch).toHaveBeenCalledTimes(2);
});

test('a timed-out refresh keeps the row stable beyond five minutes', async () => {
  await mount();
  testFetch.mockImplementationOnce((_url, { signal }) => new Promise((_resolve, reject) => {
    signal.addEventListener('abort', () => reject(new Error('timed out')));
  }));
  await tick(5 * 60 * 1000 - 1);
  expect(testFetch).toHaveBeenCalledTimes(2);
  expect(control('home-instagram-open')).toBeDefined();
  await tick(1);
  expect(shown()).toContain(first.title);
});

test('repeated successful checks cannot extend the two-hour verification window', async () => {
  testFetch.mockImplementation(async () => feed({ ...first, publicSince: NOW - 3 * HOUR }, NOW - 2 * HOUR + 6 * 60 * 1000));
  await mount();
  await tick(5 * 60 * 1000);
  expect(control('home-instagram-open')).toBeDefined();
  await tick(60 * 1000);
  expect(found('home-instagram-open')).toHaveLength(0);
});

test('a successful empty snapshot replaces the cached card', async () => {
  await mount();
  testFetch.mockImplementation(async () => feed(null));
  await tick(5 * 60 * 1000);
  expect(found('home-instagram-open')).toHaveLength(0);
});

test('foreground refresh cancels background work and does not apply a stale response', async () => {
  let respond: (value: ReturnType<typeof feed>) => void = () => {};
  testFetch.mockImplementationOnce(() => new Promise(resolve => { respond = resolve; }));
  await mount();
  const { signal } = testFetch.mock.calls[0][1];
  await act(async () => notifyAppState('background'));
  expect(signal.aborted).toBe(true);
  testFetch.mockImplementation(async () => feed(second));
  await act(async () => notifyAppState('active'));
  await act(async () => respond(feed(first)));
  expect(shown()).toContain("Today's post");
});

test('Home still checks the feed when interactions never settle', async () => {
  mockIdleBlocked = true;
  await mount();
  expect(testFetch).not.toHaveBeenCalled();
  await tick(2000);
  expect(testFetch).toHaveBeenCalledTimes(1);
  expect(control('home-instagram-open')).toBeDefined();
});

test('a temporary failure with no saved page retries once before the normal interval', async () => {
  testFetch.mockRejectedValueOnce(new Error('offline'));
  await mount();
  expect(found('home-instagram-open')).toHaveLength(0);
  await tick(30_000);
  expect(testFetch).toHaveBeenCalledTimes(2);
  expect(control('home-instagram-open')).toBeDefined();
});

test('a timed-out request can retry on the next interval', async () => {
  testFetch.mockImplementationOnce((_url, { signal }) => new Promise((_resolve, reject) => {
    signal.addEventListener('abort', () => reject(new Error('timed out')));
  }));
  await mount();
  expect(found('home-instagram-open')).toHaveLength(0);
  await tick(8000 + 5 * 60 * 1000);
  expect(testFetch).toHaveBeenCalledTimes(2);
  expect(control('home-instagram-open')).toBeDefined();
});

test('an image load failure keeps the link available with an Instagram icon', async () => {
  await mount();
  const image = found('home-instagram-cover').find(node => typeof node.props.onError === 'function');
  expect(image).toBeDefined();
  await act(async () => image?.props.onError());
  expect(found('home-instagram-cover')).toHaveLength(0);
  expect(control('home-instagram-open')).toBeDefined();
});

test.each([
  ['hi', 'आज की कथा', 'पर देखें', 'यह अपडेट छिपाएँ', 'पर फ़ॉलो करें'],
  ['en', "Today's story", 'Watch on', 'Dismiss this update', 'Follow on'],
  ['gu', 'આજની કથા', 'પર જુઓ', 'આ અપડેટ છુપાવો', 'પર ફૉલો કરો'],
  ['kn', 'ಇಂದಿನ ಕಥೆ', 'ನಲ್ಲಿ ನೋಡಿ', 'ಈ ಅಪ್‌ಡೇಟ್ ಮರೆಮಾಡಿ', 'ನಲ್ಲಿ ಫಾಲೋ ಮಾಡಿ'],
  ['mr', 'आजची कथा', 'वर पाहा', 'हे अपडेट लपवा', 'वर फॉलो करा'],
  ['te', 'నేటి కథ', 'లో చూడండి', 'ఈ అప్‌డేట్‌ను దాచండి', 'ఫాలో చేయండి'],
] as const)('localizes the %s card without naming one platform in its title', async (lang, label, watch, dismiss, follow) => {
  mockLang = lang;
  await mount();
  const [heading, title] = shown();
  expect(heading).toBe(label);
  expect(title).toBe(first.title);
  expect(control('home-instagram-dismiss').props.accessibilityLabel).toBe(dismiss);
  for (const platform of ['instagram', 'facebook']) {
    expect(control(`home-watch-${platform}`).props.accessibilityLabel).toContain(watch);
    expect(control(`home-follow-${platform}`).props.accessibilityLabel).toContain(follow);
  }
});

test('an item hits its own 48-hour boundary even when freshly synced', () => {
  const item = { ...first, publicSince: NOW - 48 * HOUR };
  expect(getVisibleInstagramItem({ version: 1, verifiedAt: NOW, item }, new Map(), NOW)).toBeUndefined();
});


test('tracks real viewport exposure, deduplicates refresh and counts the footer only when visible', async () => {
  await mount();
  tracker.onViewport(layout(0, 500));
  found('home-instagram-update')[0].props.onLayout(layout(600, 100));
  found('home-social-footer')[0].props.onLayout(layout(56, 44));
  expect(recorded).not.toHaveBeenCalled();
  scroll(150);
  expect(recorded.mock.calls.flat()).toEqual(['banner_view']);
  await act(async () => notifyAppState('background'));
  scroll(200);
  expect(recorded).toHaveBeenCalledTimes(1);
  await act(async () => notifyAppState('active'));
  // The fresh response mounts the row again with new layout measurements.
  tracker.onCard(layout(600, 100));
  tracker.onFooter(layout(56, 44));
  scroll(200);
  await tick(5 * 60 * 1000);
  expect(recorded.mock.calls.flat()).toEqual(['banner_view', 'instagram_view', 'facebook_view']);
  testFetch.mockResolvedValueOnce({ status: 204 });
  await tick(5 * 60 * 1000);
  scroll(200);
  expect(recorded).toHaveBeenCalledTimes(3);
});

test('counts only offered buttons and separates attempts, failed links, handoffs and media', async () => {
  mockSocial.confirmed = { instagram: true };
  await mount();
  tracker.onViewport(layout(0, 500));
  tracker.onCard(layout(10, 100));
  tracker.onFooter(layout(56, 44));
  openUrl.mockRejectedValueOnce(new Error('unavailable'));
  await act(async () => control('home-follow-facebook').props.onPress());
  await act(async () => control('home-follow-facebook').props.onPress());
  openUrl.mockRejectedValueOnce(new Error('unavailable'));
  await act(async () => control('home-watch-facebook').props.onPress());
  await act(async () => control('home-watch-instagram').props.onPress());
  expect(recorded.mock.calls.flat()).toEqual([
    'banner_view', 'facebook_view', 'facebook_tap', 'facebook_failed',
    'facebook_tap', 'facebook_opened', 'facebook_media_tap', 'facebook_media_failed', 'media_tap', 'media_opened',
  ]);
});

test('accessibility taps before layout count one view, and a new item can earn another', async () => {
  await mount();
  await act(async () => control('home-follow-instagram').props.onPress());
  await act(async () => control('home-instagram-dismiss').props.onPress());
  testFetch.mockResolvedValueOnce(feed(second));
  await tick(5 * 60 * 1000);
  await act(async () => control('home-instagram-dismiss').props.onPress());
  expect(recorded.mock.calls.flat()).toEqual([
    'banner_view', 'instagram_view', 'instagram_tap', 'instagram_opened', 'dismiss', 'banner_view', 'dismiss',
  ]);
});

const gallery = (items = [first, second]) => ({
  status: 200, headers: { get: () => null },
  text: async () => JSON.stringify({ version: 2, verifiedAt: Date.now(), page: 0, items, more: false, truncated: false }),
});

async function mountGallery() {
  const props = { route: { name: 'SocialGallery', key: 'gallery' }, navigation: { goBack: jest.fn() } };
  await act(async () => { tree = TestRenderer.create(<Screen {...(props as unknown as React.ComponentProps<typeof Screen>)} />); });
}

test('shows the cached topic before network completion, then replaces it and persists the replacement', async () => {
  testFetch.mockResolvedValueOnce(gallery());
  await mount();
  await unmount();
  jest.setSystemTime(NOW + 12 * HOUR);
  let finish = () => {};
  testFetch.mockImplementationOnce(() => new Promise(resolve => {
    finish = () => resolve(gallery([{ ...second, title: 'New topic' }]));
  }));
  await mount();
  expect(shown()).toContain(first.title);
  expect(testFetch).toHaveBeenCalledTimes(2);
  await act(async () => finish());
  expect(shown()).toContain('New topic');
  await unmount();
  testFetch.mockRejectedValueOnce(new Error('offline'));
  await mount();
  expect(shown()).toContain('New topic');
});

test('a saved first page is usable offline and retry updates both the gallery and Home', async () => {
  testFetch.mockResolvedValueOnce(gallery());
  await mount();
  await act(async () => control('home-instagram-open').props.onPress());
  await unmount();
  testFetch.mockRejectedValueOnce(new Error('offline'));
  await mountGallery();
  expect(control('gallery-media-17')).toBeDefined();
  expect(control('gallery-media-18')).toBeDefined();
  await act(async () => control('gallery-media-18').props.onPress());
  expect(openUrl).toHaveBeenCalledWith(second.permalink);
  testFetch.mockResolvedValueOnce(gallery([{ ...second, title: 'New topic' }]));
  await act(async () => control('gallery-next').props.onPress());
  expect(found('gallery-media-17')).toHaveLength(0);
  await unmount();
  testFetch.mockRejectedValueOnce(new Error('offline'));
  await mount();
  expect(shown()).toContain('New topic');
});

test('404 fallback survives an offline restart, preserves seen state and expires without extending the lease', async () => {
  testFetch.mockResolvedValueOnce({ status: 404 }).mockResolvedValueOnce(feed(first));
  await mount();
  await act(async () => control('home-instagram-open').props.onPress());
  await unmount();
  jest.setSystemTime(first.publicSince + 48 * HOUR - 1000);
  testFetch.mockRejectedValue(new Error('offline'));
  await mount();
  expect(shown()).toContain(first.title);
  expect(shown()).not.toContain('New');
  await tick(1000);
  expect(found('home-instagram-open')).toHaveLength(0);
});

test('a gallery with no new items keeps the previous page and a 204 revokes it across both screens', async () => {
  testFetch.mockResolvedValueOnce(gallery()).mockResolvedValueOnce(gallery([]));
  await mount();
  await tick(300000);
  expect(shown()).toContain(first.title);
  await unmount();
  testFetch.mockResolvedValueOnce({ status: 204 });
  await mountGallery();
  expect(found('gallery-media-17')).toHaveLength(0);
  await unmount();
  testFetch.mockRejectedValueOnce(new Error('offline'));
  await mount();
  expect(found('home-instagram-open')).toHaveLength(0);
});

test('a saved gallery expires 48 hours after verification even if every retry fails', async () => {
  testFetch.mockResolvedValueOnce(gallery());
  await mount();
  await unmount();
  jest.setSystemTime(NOW + 48 * HOUR - 1);
  testFetch.mockRejectedValue(new Error('offline'));
  await mount();
  expect(shown()).toContain(first.title);
  await tick(1);
  expect(found('home-instagram-open')).toHaveLength(0);
});

test('corrupt cached data cannot supply a link or block the live request', async () => {
  testFetch.mockResolvedValueOnce(gallery());
  await mount();
  await unmount();
  const key = (await AsyncStorage.getAllKeys()).find(k => k.includes('instagram-latest.json'))!;
  const saved = await AsyncStorage.getItem(key);
  expect(saved).toContain(first.permalink);
  await AsyncStorage.setItem(key, saved!.replace(first.permalink, 'https://example.org/'));
  testFetch.mockRejectedValueOnce(new Error('offline'));
  await mount();
  expect(found('home-instagram-open')).toHaveLength(0);
  testFetch.mockResolvedValueOnce(gallery());
  await tick(300000);
  expect(shown()).toContain(first.title);
});

test('a temporary 404 cannot collapse a cached gallery to the same latest item', async () => {
  testFetch.mockResolvedValueOnce(gallery());
  await mount();
  await unmount();
  testFetch.mockResolvedValueOnce({ status: 404 }).mockResolvedValueOnce(feed(first));
  await mountGallery();
  expect(control('gallery-media-18')).toBeDefined();
  expect(control('gallery-filter-reel')).toBeDefined();
  await act(async () => notifyAppState('background'));
  testFetch.mockRejectedValueOnce(new Error('offline'));
  await act(async () => notifyAppState('active'));
  expect(control('gallery-media-18')).toBeDefined();
});

test('an offline return does not restore media revoked before leaving the gallery', async () => {
  testFetch.mockResolvedValueOnce(gallery());
  await mountGallery();
  await act(async () => notifyAppState('background'));
  testFetch.mockResolvedValueOnce({ status: 204 });
  await act(async () => notifyAppState('active'));
  expect(found('gallery-media-17')).toHaveLength(0);
  await unmount();
  testFetch.mockRejectedValueOnce(new Error('offline'));
  await mount();
  expect(found('home-instagram-open')).toHaveLength(0);
});

test('a late response after leaving Home cannot undo a newer gallery clear on disk', async () => {
  testFetch.mockResolvedValueOnce(gallery());
  await mount();
  let finish = () => {};
  testFetch.mockImplementationOnce(() => new Promise(resolve => { finish = () => resolve(gallery()); }));
  await tick(300000);
  await unmount();
  testFetch.mockResolvedValueOnce({ status: 204 });
  await mountGallery();
  await act(async () => finish());
  await unmount();
  testFetch.mockRejectedValueOnce(new Error('offline'));
  await mount();
  expect(found('home-instagram-open')).toHaveLength(0);
});

test('the gallery preview uses one Suvichar-sized target and reports no Home follow impressions', async () => {
  testFetch.mockImplementation(async () => gallery());
  await mount();
  const open = found('home-instagram-open').find(n => typeof n.props.style === 'function')!;
  const style = StyleSheet.flatten(open.props.style({ pressed: false }));
  expect(style).toMatchObject({ minHeight: 72, paddingVertical: 12, borderRadius: 14 });
  expect(open.props.accessibilityLabel).toContain(first.title);
  expect(open.props.accessibilityLabel).toContain('View all');
  expect(shown().join(' ')).not.toContain('View all');
  expect(found('home-follow-instagram')).toHaveLength(0);
  expect(found('home-follow-facebook')).toHaveLength(0);
  expect(found('home-instagram-cover').length).toBeGreaterThan(0);
  expect(open.findAll(n => n.props.name === 'next')).toHaveLength(1);
  scroll(0);
  found('home-instagram-update')[0].props.onLayout(layout(10, 86));
  expect(recorded.mock.calls).toEqual([['banner_view']]);
});

test('retry replaces a one-reel fallback with the archive and loads the next page under Reels', async () => {
  testFetch.mockResolvedValueOnce({ status: 404 }).mockResolvedValueOnce(feed(first));
  await mountGallery();
  expect(control('gallery-media-17')).toBeDefined();
  expect(found('gallery-filter-reel')).toHaveLength(0);
  expect(shown().join(' ')).toContain('Instagram');
  const older = { ...first, id: '987', publicSince: NOW - 120 * HOUR, permalink: 'https://www.instagram.com/reel/Older/' };
  const items = Array.from({ length: 18 }, (_, i) => i === 0 ? first : { ...second, id: String(100 + i) });
  testFetch.mockImplementation(async (url: string) => {
    const page = Number(url.split('=').pop());
    const posts = Array.from({ length: 18 }, (_, i) => ({ ...second, id: String(200 + i) }));
    return { ...gallery(), text: async () => JSON.stringify({
      version: 2, verifiedAt: NOW, page, items: [items, posts, [older]][page], more: page < 2, truncated: false,
    }) };
  });
  await act(async () => control('gallery-retry').props.onPress());
  await act(async () => control('gallery-filter-reel').props.onPress());
  // A short filtered grid must load older reels without needing a scroll or tap.
  expect(testFetch.mock.calls.slice(-2).map(call => call[0].slice(-9))).toEqual(['gallery=1', 'gallery=2']);
  expect(control('gallery-media-17')).toBeDefined();
  await act(async () => control('gallery-media-987').props.onPress());
  expect(openUrl).toHaveBeenCalledWith(older.permalink);
  expect(found('gallery-next')).toHaveLength(0);
});

test('a missing gallery route uses the verified latest item in-app until the full feed arrives', async () => {
  testFetch.mockImplementation(async (url: string) => url.endsWith('?gallery=0') ? { status: 404 } : feed(first));
  await mount();
  expect(testFetch.mock.calls[1][0]).toBe('https://cdn.example.test/mobile/social/instagram-latest.json');
  expect(testFetch.mock.calls[1][1].signal).toBe(testFetch.mock.calls[0][1].signal);
  await act(async () => control('home-instagram-open').props.onPress());
  expect(mockGallery).toHaveBeenCalledTimes(1);
  expect(openUrl).not.toHaveBeenCalled();
  await unmount();
  await mountGallery();
  expect(control('gallery-media-17')).toBeDefined();
  expect(control('gallery-follow-facebook')).toBeDefined();
  expect(control('gallery-follow-instagram')).toBeDefined();
  expect(control('gallery-next')).toBeDefined();
  await unmount();
  await mount();
  expect(control('home-instagram-open')).toBeDefined();
  expect(shown().join(' ')).not.toContain('New');
  testFetch.mockImplementation(async () => gallery([second]));
  await tick(300000);
  expect(shown().join(' ')).toContain('New');
});

test.each([204, 403, 500, 503])('a %i gallery response never tries the legacy endpoint', async status => {
  testFetch.mockResolvedValueOnce({ status });
  await mount();
  expect(testFetch).toHaveBeenCalledTimes(1);
  expect(found('home-instagram-open')).toHaveLength(0);
});

test('a missing gallery does not revive disabled, empty, expired or stale legacy entries', async () => {
  for (const response of [{ status: 204 }, feed(null), feed({ ...first, publicSince: NOW - 48 * HOUR }),
    feed({ ...first, publicSince: NOW - 3 * HOUR }, NOW - 2 * HOUR)]) {
    testFetch.mockResolvedValueOnce({ status: 404 }).mockResolvedValueOnce(response);
    await mount();
    expect(found('home-instagram-open')).toHaveLength(0);
    await unmount();
  }
});

test('gallery entry opens internally, stays through restart and ages only the new indicator', async () => {
  testFetch.mockImplementation(async () => gallery());
  await mount();
  expect(testFetch.mock.calls[0][0]).toMatch(/gallery=0$/);
  expect(shown().join(' ')).toContain('New');
  await act(async () => control('home-instagram-open').props.onPress());
  expect(mockGallery).toHaveBeenCalledTimes(1);
  expect(recorded).toHaveBeenCalledWith('gallery_tap');
  expect(openUrl).not.toHaveBeenCalled();
  expect(shown().join(' ')).not.toContain('New');
  await unmount();
  await mount();
  expect(control('home-instagram-open')).toBeDefined();
  expect(shown().join(' ')).not.toContain('New');
  testFetch.mockImplementation(async () => gallery([{ ...first, id: '20', publicSince: NOW - 99 * HOUR }]));
  await tick(300000);
  expect(control('home-instagram-open')).toBeDefined();
  expect(shown().join(' ')).not.toContain('New');
});

test.each(['reported_new', 'reported_existing', 'later'])('only a successful profile return can produce %s', async answer => {
  testFetch.mockImplementation(async () => gallery());
  await mountGallery();
  await act(async () => control('gallery-follow-facebook').props.onPress());
  expect(openUrl).toHaveBeenCalledWith(facebookPage);
  expect(found('social-' + answer)).toHaveLength(0);
  await act(async () => notifyAppState('background'));
  await act(async () => notifyAppState('active'));
  await act(async () => control('social-' + answer).props.onPress());
  expect(mockEmit).toHaveBeenCalledWith('home_social', { screen: 'SocialGallery', tab: 'home', params: { action: 'facebook_' + answer } });
  expect(mockConfirm).toHaveBeenCalledTimes(answer === 'later' ? 0 : 1);
  expect(control('gallery-media-17')).toBeDefined();
});

test('gallery filters, retries, links only the selected item and records voluntary answers against the gallery', async () => {

  testFetch.mockRejectedValueOnce(new Error('offline')).mockImplementation(async () => gallery());
  await act(async () => { tree = TestRenderer.create(<Screen {...({ route: { name: 'SocialGallery', key: 'gallery' }, navigation: { goBack: jest.fn() } } as unknown as React.ComponentProps<typeof Screen>)} />); });
  await act(async () => control('gallery-next').props.onPress());
  expect(control('gallery-media-17')).toBeDefined();
  await act(async () => control('gallery-filter-post').props.onPress());
  expect(found('gallery-media-17')).toHaveLength(0);
  await act(async () => control('gallery-media-18').props.onPress());
  expect(openUrl).toHaveBeenCalledWith(second.permalink);
  await act(async () => control('gallery-follow-instagram').props.onPress());
  await act(async () => notifyAppState('background'));
  await act(async () => notifyAppState('active'));
  expect(found('social-return').length).toBeGreaterThan(0);
  expect(found('gallery-follow-instagram')).toHaveLength(0);
  expect(control('gallery-media-18')).toBeDefined();
  await act(async () => control('social-reported_new').props.onPress());
  expect(control('gallery-follow-facebook')).toBeDefined();
  const events = mockEmit.mock.calls.map(([, event]) => [event.screen, event.params.action]);
  expect(events).toContainEqual(['SocialGallery', 'instagram_reported_new']);
  expect(events).toContainEqual(['SocialGallery', 'media_opened']);
  expect(events.filter(([, action]) => action === 'gallery_view')).toHaveLength(1);
  expect(JSON.stringify(events)).not.toContain('https');
});

test.each(['hi','en','gu','kn','mr','te'] as const)('gallery in %s keeps both profile controls after confirmation', async language => {
  mockLang = language;
  mockSocial.confirmed = { facebook: true };
  testFetch.mockImplementation(async () => gallery());
  await mountGallery();
  expect(control('gallery-follow-facebook').props.accessibilityLabel).toBe('Facebook');
  expect(control('gallery-follow-instagram').props.accessibilityLabel).toContain('Instagram');
  await act(async () => control('gallery-follow-facebook').props.onPress());
  await act(async () => notifyAppState('background'));
  await act(async () => notifyAppState('active'));
  expect(found('social-reported_new')).toHaveLength(0);
  expect(mockEmit.mock.calls.map(([, e]) => e.params.action)).toEqual(['gallery_view', 'instagram_view']);
  expect(openUrl).toHaveBeenCalledWith(facebookPage);
});

test('failed profile launch cannot be credited on a later foreground event', async () => {
  testFetch.mockImplementation(async () => gallery());
  openUrl.mockRejectedValueOnce(new Error('blocked'));
  await mountGallery();
  await act(async () => control('gallery-follow-instagram').props.onPress());
  await act(async () => notifyAppState('background'));
  await act(async () => notifyAppState('active'));
  expect(found('social-reported_new')).toHaveLength(0);
  expect(mockConfirm).not.toHaveBeenCalled();
  expect(mockEmit.mock.calls.map(([, e]) => e.params.action)).toEqual(['gallery_view', 'instagram_view', 'facebook_view', 'instagram_tap', 'instagram_failed']);
});


test.each([
  ['hi', 'भक्ति के रंग'], ['en', 'Colours of devotion'], ['gu', 'ભક્તિના રંગો'],
  ['kn', 'ಭಕ್ತಿಯ ಬಣ್ಣಗಳು'], ['mr', 'भक्तीचे रंग'], ['te', 'భక్తి రంగులు'],
] as const)('the %s gallery keeps the profile controls outside the scrolling grid', async (language, title) => {
  mockLang = language;
  testFetch.mockImplementation(async () => gallery());
  await mount();
  expect(shown()).toContain(title);
  expect(found('home-follow-instagram')).toHaveLength(0);
  await unmount();
  await mountGallery();
  const grid = found('gallery-grid')[0];
  const footer = found('gallery-footer')[0];
  expect(grid.findAll(n => n.props.testID === 'gallery-footer')).toHaveLength(0);
  for (const platform of ['instagram', 'facebook']) {
    expect(footer.findAll(n => n.props.testID === 'gallery-follow-' + platform).length).toBeGreaterThan(0);
  }
  if (language === 'hi') expect(shown()).toContain('रोज़ नई कथाओं के लिए हमसे जुड़ें');
  await act(async () => control('gallery-filter-reel').props.onPress());
  expect(control('gallery-media-17')).toBeDefined();
  expect(found('gallery-media-18')).toHaveLength(0);
  expect(found('gallery-footer')[0]).toBe(footer);
});
