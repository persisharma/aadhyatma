import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { FlatList } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { GitaLanguageProvider } from '@/data/gita/language';
import { saptahDays, storiesForDay, saptahRelatedVerse, SAPTAH_ID } from '@/data/bhagavat-saptah';
import { BookmarksProvider, useBookmarks } from '@/contexts/BookmarksContext';
import { ReadingProgressProvider, useReadingProgress } from '@/contexts/ReadingProgressContext';
import { buildBookmarkTarget, buildProgressTarget } from '@/navigation/entryRoutes';
import { bhagavatamVerseTarget, getBhagavatamVerseReference } from '@/data/bhagavatam';
import { buildVerseScript } from '@/readAloud/verseScript';
import { toReadableVerse } from '@/readAloud/verseAdapter';
import { bhagavatamTopics } from '@/data/bhagavatam/listing';
import { bhagavatamSkandhas } from '@/data/bhagavatam';
import { granthArt } from '@assets/library-thumbnails';
import { ShareProvider } from '@/utils/shareVerse';
import BookmarkButton from '@/components/BookmarkButton';
import { FontScaleProvider } from '@/contexts/FontScaleContext';
import { ThemeProvider } from '@/theme/ThemeContext';
import { saptahThumbnail, kathaChapterThumbnails } from '@assets/library-thumbnails';
import LibraryThumbnail from '@/components/LibraryThumbnail';
import ListCard from '@/components/ListCard';
import KathaVachanChaptersScreen from '../KathaVachanChaptersScreen';
import ListingCard, { ListingScope } from '@/components/ListingCard';
import ReaderPageCounter from '@/components/ReaderPageCounter';
import ProseParagraph from '@/components/ProseParagraph';
import SaptahStoryPage from '@/components/SaptahStoryPage';
import { verseLinesByLang } from '@/utils/localize';
import BhagavatamChaptersScreen from '../BhagavatamChaptersScreen';
import BhagavatSaptahDaysScreen from '../BhagavatSaptahDaysScreen';
import DayReader from '../BhagavatSaptahReaderScreen';

jest.mock('@/components/FocusedLightStatusBar', () => () => null);

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'), useFocusEffect: () => {},
}));

test('all seven sittings retain their prose, inline recitations and canonical targets', () => {
  expect(saptahDays.map(d => storiesForDay(d.day).length)).toEqual([5, 5, 5, 5, 6, 5, 5]);
  for (const day of saptahDays) {
    expect(day.listTitleEn.length).toBeLessThan(day.titleEn.length);
    expect(day.listTitleHi.length).toBeLessThan(day.titleHi.length);
  }
  const stories = saptahDays.flatMap(d => storiesForDay(d.day));
  expect(new Set(stories.map(s => s.id)).size).toBe(36);
  const quotes = stories.flatMap(s => s.blocks.filter(b => b.kind === 'shloka'));
  expect(quotes.length).toBe(21);
  for (const story of stories) {
    expect(story.bodyHi).toEqual(story.blocks.flatMap(block => block.hi));
    expect(story.bodyEn.every(p => p.trim())).toBe(true);
    for (const lang of ['hi', 'en', 'gu', 'kn', 'mr', 'te'] as const) {
      const speech = buildVerseScript(toReadableVerse(story), lang, { readCommentary: false, readMeaning: false, maxChars: 1000 });
      expect(speech.length).toBeGreaterThan(0);
      expect(speech.every(chunk => chunk.text.length <= 1000)).toBe(true);
      for (const block of story.blocks) {
        if (block.kind === 'shloka') expect(verseLinesByLang(lang, block.hi, block.en).length).toBeGreaterThan(0);
      }
    }
  }
  const links = quotes.flatMap(q => {
    const target = bhagavatamVerseTarget(q.ref);
    if (!target) return [];
    expect(getBhagavatamVerseReference(target.chapter, target.initialIndex)).toBe(q.ref);
    return [q.ref];
  });
  expect(links).toHaveLength(quotes.length);
  expect(bhagavatamVerseTarget('10.9.17')?.chapter).toBeGreaterThan(6);
  expect(bhagavatamVerseTarget('10.9.999')).toBeUndefined();
  const related = stories.flatMap(story => saptahRelatedVerse[story.id] ?? []);
  expect(related).toHaveLength(6);
  for (const ref of related) {
    const target = bhagavatamVerseTarget(ref)!;
    expect(getBhagavatamVerseReference(target.chapter, target.initialIndex)).toBe(ref);
  }
});

test.each([
  ['hi', 'श्रीमद्भागवत ३.१३ और ३.१८–१९'],
  ['en', 'Bhāgavatam 3.13 and 3.18–19'],
  ['gu', 'શ્રીમદ્ભાગવત ૩.૧૩ અને ૩.૧૮–૧૯'],
  ['kn', 'ಶ್ರೀಮದ್ಭಾಗವತ ೩.೧೩ ಮತ್ತು ೩.೧೮–೧೯'],
  ['mr', 'श्रीमद्भागवत ३.१३ आणि ३.१८–१९'],
  ['te', 'శ్రీమద్భాగవతం ౩.౧౩ మరియు ౩.౧౮–౧౯'],
] as const)('the Saptah citation range keeps both locators in the %s script', async (lang, expected) => {
  const story = storiesForDay(2)[0];
  let tree!: TestRenderer.ReactTestRenderer;
  try {
    await act(async () => {
      tree = TestRenderer.create(
        <GitaLanguageProvider initialLang={lang}>
          <SaptahStoryPage story={story} width={390} first finishLabel="Read day 3" onOpenVerse={jest.fn()} />
        </GitaLanguageProvider>
      );
    });
    expect(tree.root.findAllByType(ProseParagraph).at(-1)!.props.children).toBe(expected);
    expect(story.rangeHi).toBe('३.१३ और ३.१८–१९');
  } finally { if (tree) act(() => tree.unmount()); }
});

test('a saved prasang reopens at the same day and page through either return path', async () => {
  await AsyncStorage.clear();
  let saved!: ReturnType<typeof useBookmarks>;
  let progress!: ReturnType<typeof useReadingProgress>;
  function Probe() { saved = useBookmarks(); progress = useReadingProgress(); return null; }
  const navigation = { navigate: jest.fn(), goBack: jest.fn(), replace: jest.fn(), push: jest.fn() };
  let tree!: TestRenderer.ReactTestRenderer;
  try {
    await act(async () => {
      tree = TestRenderer.create(<SafeAreaInsetsContext.Provider value={{ top: 0, bottom: 0, left: 0, right: 0 }}>
        <GitaLanguageProvider><ReadingProgressProvider><BookmarksProvider><Probe />
          <DayReader navigation={navigation as never} route={{ params: { chapter: 5, initialIndex: 2 } } as never} />
        </BookmarksProvider></ReadingProgressProvider></GitaLanguageProvider>
      </SafeAreaInsetsContext.Provider>);
    });
    expect(tree.root.findByType(ReaderPageCounter).props.current).toBe(3);
    act(() => tree.root.findByType(FlatList).props.onViewableItemsChanged({ viewableItems: [{ index: 3 }] }));
    act(() => tree.root.findByType(BookmarkButton).props.onToggle());
    expect(tree.root.findByType(BookmarkButton).props.isBookmarked).toBe(true);
    const expected = { screen: 'BhagavatSaptahReader', params: { chapter: 5, initialIndex: 3 } };
    expect(buildBookmarkTarget(saved.bookmarks[0])).toEqual(expected);
    expect(buildProgressTarget(progress.getChapterProgress(SAPTAH_ID, 5)!)).toEqual(expected);
    expect(progress.getProgress('srimad-bhagavatam')).toBeUndefined();
  } finally { if (tree) act(() => tree.unmount()); }
});

test('the reader keeps the full day headline on its opening story', async () => {
  await AsyncStorage.clear();
  let tree!: TestRenderer.ReactTestRenderer;
  try {
    await act(async () => {
      tree = TestRenderer.create(
        <SafeAreaInsetsContext.Provider value={{ top: 0, bottom: 0, left: 0, right: 0 }}>
          <GitaLanguageProvider initialLang="en"><ReadingProgressProvider><BookmarksProvider>
            <DayReader navigation={{} as never} route={{ params: { chapter: 4 } } as never} />
          </BookmarksProvider></ReadingProgressProvider></GitaLanguageProvider>
        </SafeAreaInsetsContext.Provider>,
      );
    });
    expect(tree.root.findAllByType(SaptahStoryPage)[0].props.dayHeading).toBe(saptahDays[3].titleEn);
  } finally { if (tree) act(() => tree.unmount()); }
});

test.each([
  ['mr', 'सात दिवसांत ३६ कथा'],
  ['te', 'ఏడు రోజుల్లో ౩౬ కథలు'],
] as const)('the Saptah list renders its introduction in %s', async (lang, introduction) => {
  let tree!: TestRenderer.ReactTestRenderer;
  try {
    await act(async () => {
      tree = TestRenderer.create(
        <SafeAreaInsetsContext.Provider value={{ top: 0, bottom: 0, left: 0, right: 0 }}>
          <GitaLanguageProvider initialLang={lang}>
            <ReadingProgressProvider>
              <BhagavatSaptahDaysScreen navigation={{} as never} route={{} as never} />
            </ReadingProgressProvider>
          </GitaLanguageProvider>
        </SafeAreaInsetsContext.Provider>,
      );
    });
    expect(tree.root.findByType(ListingScope).props.children).toContain(introduction);
  } finally { if (tree) act(() => tree.unmount()); }
});

const languages = ['hi', 'en', 'gu', 'kn', 'mr', 'te'] as const;

test('every canonical chapter has a bilingual topic and local painting in scripture order', () => {
  expect(bhagavatamTopics).toHaveLength(12);
  expect(new Set(bhagavatamTopics.map(t => t.heading[2])).size).toBe(12);
  bhagavatamSkandhas.forEach((readings, index) => {
    const { chapters, heading } = bhagavatamTopics[index];
    expect(chapters).toHaveLength(readings.length);
    expect(granthArt[heading[2]]).toBeDefined();
    readings.forEach(({ scriptureChapter }, offset) => {
      expect(scriptureChapter).toEqual({ canto: index + 1, chapter: offset + 1 });
      const [hi, en, key] = chapters[offset];
      expect(hi).toMatch(/[अ-ह]/);
      expect(en).toMatch(/[a-z]/i);
      expect(granthArt[key]).toBeDefined();
    });
  });
  expect(JSON.stringify(bhagavatamTopics)).not.toMatch(/https?:|www\./i);
});

test.each(languages.flatMap(lang => (['M', 'L'] as const).map(size => ({ lang, size }))))(
  'Bhāgavatam shows illustrated chapters immediately in $lang at $size', async ({ lang, size }) => {
    await AsyncStorage.clear();
    await AsyncStorage.setItem('@vedansh/font-scale', size);
    const navigation = { navigate: jest.fn(), goBack: jest.fn() };
    let tree!: TestRenderer.ReactTestRenderer;
    try {
      await act(async () => {
        tree = TestRenderer.create(
          <SafeAreaInsetsContext.Provider value={{ top: 0, bottom: 0, left: 0, right: 0 }}>
            <FontScaleProvider><ThemeProvider><GitaLanguageProvider initialLang={lang}><ReadingProgressProvider><ShareProvider>
              <BhagavatamChaptersScreen navigation={navigation as never} route={{} as never} />
            </ShareProvider></ReadingProgressProvider></GitaLanguageProvider></ThemeProvider></FontScaleProvider>
          </SafeAreaInsetsContext.Provider>,
        );
      });
      const list = () => tree.root.findByType(FlatList);
      const tap = (id: string) => act(() => tree.root.findAll(n => n.props.testID === id && !!n.props.onPress)[0].props.onPress());
      expect(tree.root.findAllByProps({ testID: 'bhagavat-saptah-entry' })).toHaveLength(0);
      expect(list().props.data).toHaveLength(19);
      const first = tree.root.findAllByType(ListingCard)[0];
      expect(first.props.testID).toBe('bhagavatam-chapter-1-1');
      expect(first.props.wrapTitle).toBe(true);
      expect(first.props.fullHeightThumbnail).toBe(true);
      expect(first.findByType(LibraryThumbnail).props.source).toBe(granthArt.kathaAshram);
      if (lang === 'en') expect(first.props.title).toBe('The sages question Suta');
      if (lang === 'hi') expect(first.props.title).toBe('ऋषियों के प्रश्न');
      tap('bhagavatam-chapter-1-1');
      expect(navigation.navigate).toHaveBeenLastCalledWith('BhagavatamReader', bhagavatamVerseTarget('1.1.1'));
      if (lang !== 'en') return;
      tap('bhagavatam-canto-picker');
      expect(list().props.data).toHaveLength(12);
      tap('bhagavatam-canto-10');
      expect(list().props.data).toHaveLength(90);
      tap('bhagavatam-chapter-10-9');
      expect(navigation.navigate).toHaveBeenLastCalledWith('BhagavatamReader', bhagavatamVerseTarget('10.9.1'));
      tap('bhagavatam-selections');
      expect(list().props.data).toHaveLength(6);
      tap('bhagavatam-selection-1');
      expect(navigation.navigate).toHaveBeenLastCalledWith('BhagavatamReader', { chapter: 1, initialIndex: 0 });
      tap('bhagavatam-selections');
      expect(list().props.data).toHaveLength(90);
    } finally { if (tree) act(() => tree.unmount()); }
  },
);

test.each(languages.flatMap(lang => (['M', 'L'] as const).map(size => ({ lang, size }))))(
  'Katha Vachan opens Saptah separately from chapter 1 in $lang at $size', async ({ lang, size }) => {
    await AsyncStorage.clear();
    await AsyncStorage.setItem('@vedansh/font-scale', size);
    const navigation = { navigate: jest.fn(), goBack: jest.fn() };
    let tree!: TestRenderer.ReactTestRenderer;
    try {
      await act(async () => {
        tree = TestRenderer.create(
          <SafeAreaInsetsContext.Provider value={{ top: 0, bottom: 0, left: 0, right: 0 }}>
            <FontScaleProvider><ThemeProvider><GitaLanguageProvider initialLang={lang}><ReadingProgressProvider>
              <KathaVachanChaptersScreen navigation={navigation as never} route={{} as never} />
            </ReadingProgressProvider></GitaLanguageProvider></ThemeProvider></FontScaleProvider>
          </SafeAreaInsetsContext.Provider>,
        );
      });
      const shortcuts = tree.root.findAllByType(ListCard).filter(n => n.props.testID === 'bhagavat-saptah-entry');
      expect(shortcuts).toHaveLength(1);
      const firstChapter = tree.root.findAllByType(ListingCard)[0];
      expect(firstChapter.props.testID).toBe('katha-chapter-1');
      expect(firstChapter.props.fullHeightThumbnail).toBe(true);
      expect(firstChapter.findByType(LibraryThumbnail).props.source).toBe(kathaChapterThumbnails[1]);
      expect(shortcuts[0].findByType(LibraryThumbnail).props.source).toBe(saptahThumbnail);
      act(() => shortcuts[0].props.onPress());
      expect(navigation.navigate).toHaveBeenCalledWith('BhagavatSaptahDays');
      act(() => firstChapter.props.onPress());
      expect(navigation.navigate).toHaveBeenLastCalledWith('KathaVachanReader', { chapter: 1, initialIndex: 0 });
    } finally { if (tree) act(() => tree.unmount()); }
  },
);
