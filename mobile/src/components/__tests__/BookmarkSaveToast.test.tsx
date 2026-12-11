import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { BookmarksProvider, useBookmarks, type BookmarkRef } from '@/contexts/BookmarksContext';
import { GitaLanguageProvider } from '@/data/gita/language';
import { ThemeProvider } from '@/theme/ThemeContext';
import * as storage from '@/utils/persistWithRetry';
import BookmarkSaveToast, { getBookmarkSaveOrigin } from '../BookmarkSaveToast';

const mockNavigate = jest.fn();
let mockRouteKey = 'gita-reader';
let mockTab = 'HomeTab';
let mockRouteListener: (() => void) | undefined;

jest.mock('@/notifications/deepLink', () => ({
  navigationRef: {
    isReady: () => true,
    getCurrentRoute: () => ({ key: mockRouteKey }),
    getRootState: () => ({ index: 0, routes: [{ name: mockTab }] }),
    navigate: (...args: unknown[]) => mockNavigate(...args),
    addListener: (event: string, listener: () => void) => {
      if (event === 'state') mockRouteListener = listener;
      return () => { mockRouteListener = undefined; };
    },
  },
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/contexts/AudioPlayerContext', () => ({ useAudioPlayerContext: () => ({ currentTrack: null }) }));

const saved: BookmarkRef = {
  id: 'bhagavad-gita:1:0', sourceId: 'bhagavad-gita', chapter: 1, verseIndex: 0,
  savedAt: 1, previewHi: 'श्रीभगवानुवाच', previewEn: 'The Lord said',
};

let tree: TestRenderer.ReactTestRenderer;
let bookmarks: ReturnType<typeof useBookmarks>;
function Probe() {
  bookmarks = useBookmarks();
  return null;
}
async function mount() {
  await act(async () => {
    tree = TestRenderer.create(
      <ThemeProvider><GitaLanguageProvider initialLang="en">
        <BookmarksProvider getSaveOrigin={getBookmarkSaveOrigin}>
          <Probe />
          <BookmarkSaveToast />
        </BookmarksProvider>
      </GitaLanguageProvider></ThemeProvider>,
    );
  });
}
const viewSavedButton = () => tree.root.findAll(node =>
  node.props.testID === 'bookmark-view-saved' && typeof node.props.onPress === 'function')[0];

beforeEach(async () => {
  await AsyncStorage.clear();
  mockNavigate.mockClear();
  mockRouteKey = 'gita-reader';
  mockTab = 'HomeTab';
});
afterEach(() => {
  act(() => tree?.unmount());
  jest.restoreAllMocks();
});

test('shows View saved after the new verse is persisted, then opens Wishlist on Home', async () => {
  await mount();
  let finishWrite!: (success: boolean) => void;
  const write = jest.spyOn(storage, 'setItemWithRetry').mockReturnValueOnce(
    new Promise(resolve => { finishWrite = resolve; }),
  );
  await act(async () => bookmarks.addBookmark(saved));
  expect(write).toHaveBeenCalledWith('@vedansh/bookmarks', JSON.stringify([saved]));
  expect(viewSavedButton()).toBeUndefined();
  await act(async () => finishWrite(true));
  const viewSaved = viewSavedButton();
  expect(viewSaved).toBeDefined();
  act(() => viewSaved.props.onPress());
  expect(viewSavedButton()).toBeUndefined();
  expect(mockNavigate).toHaveBeenCalledWith('HomeTab', { screen: 'Wishlist', params: { returnTab: undefined } });
});

test('carries the origin tab when the save came from Daily Bhakti', async () => {
  mockTab = 'DailyBhaktiTab';
  await mount();
  await act(async () => bookmarks.addBookmark(saved));
  act(() => viewSavedButton().props.onPress());
  expect(mockNavigate).toHaveBeenCalledWith('HomeTab', {
    screen: 'Wishlist', params: { returnTab: 'DailyBhaktiTab' },
  });
});

test('a failed write, duplicate save or removal never displays success feedback', async () => {
  await mount();
  jest.spyOn(storage, 'setItemWithRetry').mockResolvedValueOnce(false);
  await act(async () => bookmarks.addBookmark(saved));
  expect(viewSavedButton()).toBeUndefined();
  await act(async () => bookmarks.addBookmark({ ...saved, savedAt: 2 }));
  expect(viewSavedButton()).toBeUndefined();
  await act(async () => bookmarks.removeBookmark(saved.id));
  expect(viewSavedButton()).toBeUndefined();
});

test('leaving the reader clears the action and a late write cannot revive it', async () => {
  await mount();
  await act(async () => bookmarks.addBookmark(saved));
  expect(viewSavedButton()).toBeDefined();
  const stalePress = viewSavedButton().props.onPress;
  mockRouteKey = 'another-screen';
  act(() => mockRouteListener?.());
  expect(viewSavedButton()).toBeUndefined();
  act(() => stalePress());
  expect(mockNavigate).not.toHaveBeenCalled();

  let finishWrite!: (success: boolean) => void;
  jest.spyOn(storage, 'setItemWithRetry').mockReturnValueOnce(
    new Promise(resolve => { finishWrite = resolve; }),
  );
  await act(async () => bookmarks.addBookmark({ ...saved, id: 'second-save' }));
  mockRouteKey = 'third-screen';
  await act(async () => finishWrite(true));
  expect(viewSavedButton()).toBeUndefined();
});
