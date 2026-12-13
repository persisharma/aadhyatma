import AsyncStorage from '@react-native-async-storage/async-storage';
import React from 'react';
import { AppState, Alert, Linking, type AppStateStatus } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';

import HomeInstagramUpdate from '@/components/home/HomeInstagramUpdate';
import type { Lang } from '@/data/gita/language';
import { getVisibleInstagramItem, type InstagramSnapshot } from '@/social/instagramFeedContract';

let mockLang: Lang = 'en';
let mockFocused = true;
jest.mock('expo/virtual/env', () => ({
  env: { EXPO_PUBLIC_INSTAGRAM_FEED_URL: 'https://cdn.example.test/mobile/social/instagram-latest.json' },
}));
jest.mock('@/data/gita/language', () => ({ useGitaLanguage: () => ({ lang: mockLang }) }));
jest.mock('@react-navigation/native', () => ({ useIsFocused: () => mockFocused }));
jest.mock('@/utils/runWhenIdle', () => ({
  runWhenIdle: (task: () => void) => {
    task();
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
let tree: TestRenderer.ReactTestRenderer | undefined;
let notifyAppState: (state: AppStateStatus) => void;
const feed = (item: InstagramSnapshot['item'], verifiedAt = Date.now()) => ({
  ok: true, status: 200, headers: { get: () => null },
  text: async () => JSON.stringify({ version: 1, verifiedAt, item }),
});
const openUrl = jest.spyOn(Linking, 'openURL');
const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});

async function mount() {
  await act(async () => { tree = TestRenderer.create(<HomeInstagramUpdate />); });
}

async function unmount() {
  await act(async () => tree?.unmount());
  tree = undefined;
}

function found(id: string) {
  return tree?.root.findAll(node => node.props.testID === id) ?? [];
}

function control(id: string) {
  return found(id).find(node => typeof node.props.onPress === 'function')!;
}

async function tick(ms: number) {
  await act(async () => { await jest.advanceTimersByTimeAsync(ms); });
}

beforeEach(async () => {
  jest.useFakeTimers({ now: NOW });
  await AsyncStorage.clear();
  mockLang = 'en';
  mockFocused = true;
  global.fetch = testFetch.mockReset().mockImplementation(async () => feed(first));
  openUrl.mockReset().mockResolvedValue(undefined);
  alert.mockClear();
  AppState.currentState = 'active';
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, handler) => {
    notifyAppState = handler;
    return { remove: jest.fn() };
  });
});

afterEach(async () => {
  await unmount();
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
  expect(control('home-instagram-open').props.accessibilityLabel).toContain('Watch reel');
  await act(async () => control('home-instagram-dismiss').props.onPress());
  expect(found('home-instagram-open')).toHaveLength(0);
  expect(openUrl).not.toHaveBeenCalled();
  await unmount();
  await mount();
  expect(found('home-instagram-open')).toHaveLength(0);
  testFetch.mockImplementation(async () => feed(second));
  await tick(5 * 60 * 1000);
  expect(control('home-instagram-open').props.accessibilityLabel).toContain('View post');
});

test('links the exact media and marks it seen only after a successful handoff', async () => {
  openUrl.mockRejectedValueOnce(new Error('open failed'));
  await mount();
  await act(async () => control('home-instagram-open').props.onPress());
  expect(openUrl).toHaveBeenCalledWith(first.permalink);
  expect(alert).toHaveBeenCalled();
  expect(control('home-instagram-open')).toBeDefined();
  await act(async () => control('home-instagram-open').props.onPress());
  expect(found('home-instagram-open')).toHaveLength(0);
  await unmount();
  await mount();
  expect(found('home-instagram-open')).toHaveLength(0);
});

test('keeps a fresh cached card offline, then hides it when last verification expires', async () => {
  await mount();
  await unmount();
  testFetch.mockRejectedValue(new Error('offline'));
  await mount();
  expect(control('home-instagram-open')).toBeDefined();
  await tick(2 * HOUR);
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
  expect(control('home-instagram-open').props.accessibilityLabel).toContain('View post');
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
  ['hi', 'रील देखें', 'छिपाएँ'], ['en', 'Watch reel', 'Dismiss'], ['gu', 'રીલ જુઓ', 'છુપાવો'],
  ['kn', 'ರೀಲ್ ನೋಡಿ', 'ಮರೆಮಾಡಿ'], ['mr', 'रील पाहा', 'लपवा'], ['te', 'రీల్ చూడండి', 'దాచండి'],
] as const)('localizes the %s open and dismiss actions', async (lang, action, dismiss) => {
  mockLang = lang;
  await mount();
  expect(control('home-instagram-open').props.accessibilityLabel).toContain(action);
  expect(control('home-instagram-dismiss').props.accessibilityLabel).toContain(dismiss);
});

test('an item hits its own 48-hour boundary even when freshly synced', () => {
  const item = { ...first, publicSince: NOW - 48 * HOUR };
  expect(getVisibleInstagramItem({ version: 1, verifiedAt: NOW, item }, new Map(), NOW)).toBeUndefined();
});
