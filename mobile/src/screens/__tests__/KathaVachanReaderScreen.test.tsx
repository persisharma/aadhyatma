import React, * as mockReact from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { FlatList, Text, View as mockView } from 'react-native';

jest.mock('expo-haptics', () => ({
  ImpactFeedbackStyle: { Light: 'Light', Medium: 'Medium' },
  impactAsync: jest.fn(() => Promise.resolve()),
}));

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(() => Promise.resolve(null)),
  setItem: jest.fn(() => Promise.resolve()),
}));

jest.mock('react-native-view-shot', () => ({
  captureRef: jest.fn(() => Promise.resolve(null)),
}));

jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(() => Promise.resolve(false)),
  shareAsync: jest.fn(() => Promise.resolve()),
}));

// This suite asserts text, source disclosure and progress clamping — not the R2
// background download. Keep the real cache (InteractionManager-deferred fetch +
// its timers) out of these synchronous renders: its async would otherwise outlive
// the tests. The download path itself is covered by BackgroundArtwork/shareBackgroundReady.
jest.mock('@/utils/backgroundAssetCache', () => ({
  subscribeBackgroundAsset: jest.fn(() => jest.fn()),
  evictBackgroundAsset: jest.fn(() => Promise.resolve()),
}));

jest.mock('expo-linear-gradient', () => {
  return {
    LinearGradient: ({ children, ...props }: React.PropsWithChildren<Record<string, unknown>>) =>
      mockReact.createElement(mockView, props, children),
  };
});

import { getKathaChapter, KATHA_VACHAN } from '@/data/katha-vachan';
import { GitaLanguageProvider, type Lang } from '@/data/gita/language';
import { BookmarksProvider, useBookmarks } from '@/contexts/BookmarksContext';
import { ReadingProgressProvider, useReadingProgress } from '@/contexts/ReadingProgressContext';
import { ShareProvider } from '@/utils/shareVerse';
import BookmarkButton from '@/components/BookmarkButton';
import ReaderPageCounter from '@/components/ReaderPageCounter';
import KathaVachanReaderScreen from '../KathaVachanReaderScreen';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { HomeStackParamList } from '@/navigation/types';

type Props = NativeStackScreenProps<HomeStackParamList, 'KathaVachanReader'>;
const navigation = { goBack: jest.fn(), replace: jest.fn() } as unknown as Props['navigation'];
const group = getKathaChapter(4);
const route: Props['route'] = { key: 'reader', name: 'KathaVachanReader', params: { chapter: 4, initialIndex: 99 } };
let bookmarks: ReturnType<typeof useBookmarks>;
let progress: ReturnType<typeof useReadingProgress>;
function State() {
  bookmarks = useBookmarks();
  progress = useReadingProgress();
  return null;
}

test.each<Lang>(['hi', 'en', 'gu', 'kn'])('opens the saved Hindi story under %s, writes and removes an exact bookmark', async lang => {
  let tree!: TestRenderer.ReactTestRenderer;
  function render(reader: boolean) {
    return <GitaLanguageProvider initialLang={lang}><ReadingProgressProvider><BookmarksProvider>
      <State /><ShareProvider>{reader && <KathaVachanReaderScreen navigation={navigation} route={route} />}</ShareProvider>
    </BookmarksProvider></ReadingProgressProvider></GitaLanguageProvider>;
  }
  await act(async () => { tree = TestRenderer.create(render(false)); });
  await act(async () => tree.update(render(true)));
  const index = group.verseCount - 1;
  expect(tree.root.findByType(FlatList).props.initialScrollIndex).toBe(index);
  expect(progress.getChapterProgress(KATHA_VACHAN, 4)?.verseIndex).toBe(index);
  const texts = tree.root.findAllByType(Text).flatMap(t => t.props.children);
  expect(texts).toContain(group.stories[index].titleHi);
  expect(texts).toContain(group.stories[index].bodyHi[0]);
  expect(texts).toContain(`पाठ-सन्दर्भ · ${group.stories[index].reference}`);
  act(() => tree.root.findByType(BookmarkButton).props.onToggle());
  expect(bookmarks.bookmarks[0]).toMatchObject({ sourceId: KATHA_VACHAN, chapter: 4, verseIndex: index });
  act(() => tree.root.findByType(BookmarkButton).props.onToggle());
  expect(bookmarks.bookmarks).toHaveLength(0);
  act(() => tree.root.findByType(ReaderPageCounter).props.onJump?.(2));
  expect(progress.getChapterProgress(KATHA_VACHAN, 4)?.verseIndex).toBe(1);
  await act(async () => tree.unmount());
});
