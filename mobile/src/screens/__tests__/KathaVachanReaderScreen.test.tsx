import React, * as mockReact from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { Dimensions, FlatList, StyleSheet, Text, View as mockView } from 'react-native';

import AsyncStorage from '@react-native-async-storage/async-storage';
import { FontScaleProvider } from '@/contexts/FontScaleContext';
import { ThemeProvider } from '@/theme/ThemeContext';
import { typography } from '@/theme/typography';
import { fontScaleFactor, type FontScale } from '@/theme/fontScale';
import * as katha from '@/data/katha-vachan';
import PrevChapterCard from '@/components/PrevChapterCard';
import NextChapterCard from '@/components/NextChapterCard';
import { contentByLang } from '@/utils/localize';
import { kathaBody, kathaReference, getKathaChapter, KATHA_VACHAN } from '@/data/katha-vachan';
import { GitaLanguageProvider, type Lang } from '@/data/gita/language';
import { BookmarksProvider, useBookmarks } from '@/contexts/BookmarksContext';
import { ReadingProgressProvider, useReadingProgress } from '@/contexts/ReadingProgressContext';
import ShareButton from '@/components/ShareButton';
import { ShareProvider, useShare, isShareableProse } from '@/utils/shareVerse';
import BookmarkButton from '@/components/BookmarkButton';
import ReaderPageCounter from '@/components/ReaderPageCounter';
import KathaVachanReaderScreen from '../KathaVachanReaderScreen';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { HomeStackParamList } from '@/navigation/types';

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

// This suite asserts text, scripture references and progress clamping — not the R2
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

type Props = NativeStackScreenProps<HomeStackParamList, 'KathaVachanReader'>;
const navigation = { goBack: jest.fn(), replace: jest.fn(), navigate: jest.fn() } as unknown as Props['navigation'];
const group = getKathaChapter(4);
const route: Props['route'] = { key: 'reader', name: 'KathaVachanReader', params: { chapter: 4, initialIndex: 99 } };
let bookmarks: ReturnType<typeof useBookmarks>;
let progress: ReturnType<typeof useReadingProgress>;
let sharing: ReturnType<typeof useShare>;
function State() {
  sharing = useShare();
  bookmarks = useBookmarks();
  progress = useReadingProgress();
  return null;
}

const cases = (['hi', 'en', 'gu', 'kn', 'mr', 'te'] as Lang[]).flatMap(lang =>
  (['M', 'L'] as FontScale[]).map(scale => ({ lang, scale })));
test.each(cases)('opens and bookmarks the saved story at compact width under $lang/$scale', async ({ lang, scale }) => {
  const original = Dimensions.get('window');
  const dimensions = jest.spyOn(Dimensions, 'get').mockReturnValue({ ...original, width: 320, fontScale: 1.3 });
  jest.mocked(AsyncStorage.getItem).mockImplementation(async key => key === '@vedansh/font-scale' ? scale : null);
  let tree!: TestRenderer.ReactTestRenderer;
  function render(reader: boolean) {
    return <FontScaleProvider><ThemeProvider><GitaLanguageProvider initialLang={lang}><ReadingProgressProvider><BookmarksProvider>
      <ShareProvider><State />{reader && <KathaVachanReaderScreen navigation={navigation} route={route} />}</ShareProvider>
    </BookmarksProvider></ReadingProgressProvider></GitaLanguageProvider></ThemeProvider></FontScaleProvider>;
  }
  await act(async () => { tree = TestRenderer.create(render(false)); });
  await act(async () => tree.update(render(true)));
  const index = group.verseCount - 1;
  expect(tree.root.findByType(FlatList).props.initialScrollIndex).toBe(index + 1); // Previous-chapter card precedes the first story.
  expect(progress.getChapterProgress(KATHA_VACHAN, 4)?.verseIndex).toBe(index);
  const texts = tree.root.findAllByType(Text).flatMap(t => t.props.children);
  const story = group.stories[index];
  const edition = lang === 'en' ? 'hi' : lang;
  expect(texts).toContain(contentByLang(edition, story.titleHi, story.titleHi));
  const body = tree.root.findAllByType(Text).find(node => node.props.children === kathaBody(story, edition)[0]);
  expect(StyleSheet.flatten(body?.props.style).fontSize).toBe(Math.round(typography.meaning.fontSize * fontScaleFactor(scale)));
  expect(tree.root.findByType(FlatList).props.getItemLayout(null, 0).length).toBe(320);
  expect(texts).toContain(kathaReference(story, edition));
  const share = jest.spyOn(sharing, 'share').mockResolvedValue(undefined);
  // Capture the reader's payload before the platform share picker opens.
  await act(async () => tree.update(render(true)));
  act(() => tree.root.findByType(ShareButton).props.onPress());
  expect(share).toHaveBeenCalledTimes(1);
  const [payload, language] = share.mock.calls[0];
  expect(language).toBe(edition);
  if (!isShareableProse(payload)) throw Error('Expected the complete prose story');
  const scope = payload.scopes[0];
  expect(scope.id).toBe(story.id);
  expect(contentByLang(language, scope.titleHi!, scope.titleEn!)).toBe(contentByLang(edition, story.titleHi, story.titleHi));
  const lines = scope.blocks.map(block => (language !== 'hi' && language !== 'en' && block[language]) || contentByLang(language, block.hi, block.en || block.hi));
  const expected = [...kathaBody(story, edition)];
  if (story.verseRef && story.verseIndex !== undefined) {
    expected.splice(story.verseIndex + 1, 0, contentByLang(edition, story.verseRef, story.verseRef));
  }
  expect(lines).toEqual([...expected, kathaReference(story, edition)]);
  share.mockRestore();
  const reading = tree.root.findAll(node => node.props.testID === 'katha-reading-katha-15' && !!node.props.onPress)[0];
  expect(reading.props.accessibilityRole).toBe('link');
  expect(reading.findByType(Text).props.children).toBe(contentByLang(edition, story.verseRef!, story.verseRef!));
  expect(texts).not.toContain('Read in Vedansh · श्रीमद्भागवत 8.3.32');
  act(() => reading.props.onPress());
  expect(navigation.navigate).toHaveBeenLastCalledWith('StoryCitation', { screen: 'BhagavatamReader', params: { chapter: 6, initialIndex: 2 } });
  act(() => tree.root.findByType(BookmarkButton).props.onToggle());
  expect(bookmarks.bookmarks[0]).toMatchObject({ sourceId: KATHA_VACHAN, chapter: 4, verseIndex: index });
  act(() => tree.root.findByType(BookmarkButton).props.onToggle());
  expect(bookmarks.bookmarks).toHaveLength(0);
  act(() => tree.root.findByType(ReaderPageCounter).props.onJump?.(2));
  expect(progress.getChapterProgress(KATHA_VACHAN, 4)?.verseIndex).toBe(1);
  await act(async () => tree.unmount());
  dimensions.mockRestore();
});

test('a single-story middle chapter exposes both buttons and swipes to both adjacent stories', async () => {
  // No approved chapter has just one story. Exercise this boundary without changing the corpus.
  const chapter = getKathaChapter(4);
  const loader = jest.spyOn(katha, 'getKathaChapter').mockReturnValue({ ...chapter, stories: chapter.stories.slice(0, 1), verseCount: 1 });
  jest.useFakeTimers();
  let tree!: TestRenderer.ReactTestRenderer;
  try {
    await act(async () => { tree = TestRenderer.create(<GitaLanguageProvider initialLang="en"><ShareProvider>
      <KathaVachanReaderScreen navigation={navigation} route={route} />
    </ShareProvider></GitaLanguageProvider>); });
    const list = tree.root.findByType(FlatList);
    expect(list.props.initialScrollIndex).toBe(1);
    expect(list.props.data).toHaveLength(3);
    for (const [index, button, card, destination] of [
      [0, 'Previous chapter', PrevChapterCard, { chapter: 3, initialIndex: 3 }],
      [2, 'Next chapter', NextChapterCard, { chapter: 5, initialIndex: 0 }],
    ] as const) {
      const label = tree.root.findAllByType(Text).find(node => node.props.children === button)!;
      let press = label.parent;
      while (press && !press.props.onPress) press = press.parent;
      act(() => press!.props.onPress());
      expect(navigation.replace).toHaveBeenLastCalledWith('KathaVachanReader', destination);
      jest.mocked(navigation.replace).mockClear();
      const item = list.props.data[index];
      expect(list.props.renderItem({ item, index }).type).toBe(card);
      act(() => {
        list.props.onViewableItemsChanged({ viewableItems: [{ index, item, isViewable: true }] });
        jest.advanceTimersByTime(400);
      });
      expect(navigation.replace).toHaveBeenCalledWith('KathaVachanReader', destination);
    }
  } finally {
    if (tree) await act(async () => tree.unmount());
    loader.mockRestore();
    jest.useRealTimers();
  }
});
