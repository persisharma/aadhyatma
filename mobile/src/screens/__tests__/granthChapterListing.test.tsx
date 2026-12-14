import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { FlatList } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { GitaLanguageProvider } from '@/data/gita/language';
import { FontScaleProvider } from '@/contexts/FontScaleContext';
import { ThemeProvider } from '@/theme/ThemeContext';
import { ReadingProgressProvider } from '@/contexts/ReadingProgressContext';
import { ShareProvider } from '@/utils/shareVerse';
import ListingCard from '@/components/ListingCard';
import LibraryThumbnail from '@/components/LibraryThumbnail';
import { sargasForKanda } from '@/data/valmiki-ramayan/listing';
import { valmikiRamayanChaptersManifest, valmikiRamayanTotal } from '@/data/valmiki-ramayan';
import { granthPainting } from '@/data/granthListingArt';
import Gita from '../GitaChaptersIndexScreen';
import Sundarkand from '../SundarkandChaptersScreen';
import Manas from '../RamcharitmanasChaptersScreen';
import Valmiki from '../ValmikiRamayanChaptersScreen';

jest.mock('@/components/FocusedLightStatusBar', () => () => null);
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'), useFocusEffect: () => {},
}));

test('all Sargas have titles, local art, consecutive offsets and the original Kanda IDs', () => {
  let count = 0;
  let total = 0;
  for (const kanda of valmikiRamayanChaptersManifest) {
    const rows = sargasForKanda(kanda.chapter);
    expect(rows).toHaveLength(kanda.sargaCount);
    let next = 0;
    for (const row of rows) {
      expect(row.chapter).toBe(kanda.chapter);
      expect(row.sarga.start).toBe(next);
      expect(row.verseCount).toBeGreaterThan(0);
      expect(row.titleHi).toMatch(/[अ-ह]/);
      expect(row.titleEn).toMatch(/[a-z]/i);
      expect(granthPainting(row.painting).local).toBeDefined();
      expect(JSON.stringify(row)).not.toMatch(/https?:|www\./);
      next += row.verseCount;
      count++;
    }
    expect(next).toBe(kanda.verseCount);
    total += next;
  }
  expect(count).toBe(648);
  expect(total).toBe(valmikiRamayanTotal);
});

const books = [
  { Screen: Manas, id: 'manas-part-1-1', reader: 'RamcharitmanasReader', count: 37 },
  { Screen: Gita, id: 'gita-chapter-1', reader: 'GitaReader', count: 18 },
  { Screen: Sundarkand, id: 'sundarkand-chapter-1', reader: 'SundarkandReader', count: 16 },
  { Screen: Valmiki, id: 'valmiki-sarga-1-1', reader: 'ValmikiRamayanReader', count: 77 },
];
const languages = ['hi', 'en', 'gu', 'kn', 'mr', 'te'] as const;
test.each(books.flatMap(book => languages.flatMap(lang => (['M', 'L'] as const).map(size => ({ ...book, lang, size })))))(
  '$id opens directly in $lang at $size with the appropriate group selector', async ({ Screen, id, reader, count, lang, size }) => {
    await AsyncStorage.clear();
    await AsyncStorage.setItem('@vedansh/font-scale', size);
    await AsyncStorage.setItem('@vedansh/reading-progress', JSON.stringify({
      'valmiki-ramayan::1': { sourceId: 'valmiki-ramayan', chapter: 1, verseIndex: 107, updatedAt: Date.now() },
    }));
    const navigation = { navigate: jest.fn(), goBack: jest.fn() };
    let tree!: TestRenderer.ReactTestRenderer;
    try {
      await act(async () => {
        tree = TestRenderer.create(
          <SafeAreaInsetsContext.Provider value={{ top: 0, bottom: 0, left: 0, right: 0 }}>
            <FontScaleProvider><ThemeProvider><GitaLanguageProvider initialLang={lang}>
              <ReadingProgressProvider><ShareProvider>
                <Screen navigation={navigation as never} route={{} as never} />
              </ShareProvider></ReadingProgressProvider>
            </GitaLanguageProvider></ThemeProvider></FontScaleProvider>
          </SafeAreaInsetsContext.Provider>,
        );
      });
      const rows = () => tree.root.findByType(FlatList).props.data;
      const tap = (testID: string) => act(() => tree.root.findAll(n => n.props.testID === testID && !!n.props.onPress)[0].props.onPress());
      expect(rows()).toHaveLength(count);
      expect(rows().every((r: { art: { local?: unknown } }) => r.art.local != null)).toBe(true);
      const first = tree.root.findAllByType(ListingCard)[0];
      expect(first.props).toMatchObject({ testID: id, wrapTitle: true, fullHeightThumbnail: true });
      expect(first.findByType(LibraryThumbnail).props.source).toBeDefined();
      tap(id);
      expect(navigation.navigate).toHaveBeenLastCalledWith(reader, { chapter: 1, initialIndex: 0 });
      if (Screen === Manas) {
        if (lang === 'hi' || lang === 'en') {
          const second = tree.root.findAllByType(ListingCard)[1];
          expect(second.props.title).toBe(lang === 'hi' ? 'गुरु और संत वंदना' : 'Homage to the Guru and Saints');
          expect(second.props.eyebrow).toBe(lang === 'hi' ? 'भाग 2 · दोहा १–१०' : 'Part 2 · Dohas 1–10');
        }
        for (const [i, chapter] of [1, 38, 71, 76, 79, 85, 97].entries()) {
          tap('manas-kanda-picker');
          expect(rows()).toHaveLength(7);
          tap(`manas-kanda-${i + 1}`);
          expect(rows()[0].chapter).toBe(chapter);
          tap(`manas-part-${i + 1}-1`);
          expect(navigation.navigate).toHaveBeenLastCalledWith(reader, { chapter, initialIndex: 0 });
        }
        return;
      }
      if (Screen !== Valmiki) {
        expect(tree.root.findAll(n => n.props.testID?.endsWith?.('-picker'))).toHaveLength(0);
        return;
      }
      tap('valmiki-sarga-1-2');
      expect(navigation.navigate).toHaveBeenLastCalledWith(reader, { chapter: 1, initialIndex: 107 });
      tap('valmiki-sarga-1-3');
      expect(navigation.navigate).toHaveBeenLastCalledWith(reader, { chapter: 1, initialIndex: 143 });
      tap('valmiki-kanda-picker');
      expect(rows()).toHaveLength(7);
      tap('valmiki-kanda-7');
      expect(rows()).toHaveLength(111);
      tap('valmiki-sarga-7-2');
      expect(navigation.navigate).toHaveBeenLastCalledWith(reader, { chapter: 7, initialIndex: 41 });
    } finally { if (tree) act(() => tree.unmount()); }
  },
);

test('a Sarga opened before storage resolves does not overwrite the newly recovered Kanda position', async () => {
  const key = '@vedansh/reading-progress';
  const original = JSON.stringify({
    'valmiki-ramayan::1': { sourceId: 'valmiki-ramayan', chapter: 1, verseIndex: 107, updatedAt: Date.now() },
  });
  await AsyncStorage.clear();
  await AsyncStorage.setItem(key, original);
  const read = jest.mocked(AsyncStorage.getItem).getMockImplementation()!;
  let release!: (raw: string) => void;
  const pending = new Promise<string>(resolve => { release = resolve; });
  const spy = jest.spyOn(AsyncStorage, 'getItem').mockImplementation(k => k === key ? pending : read(k));
  const navigation = { navigate: jest.fn(), goBack: jest.fn() };
  const Reader = require('../ValmikiRamayanReaderScreen').default;
  const { loadValmikiRamayanChapter } = require('@/data/valmiki-ramayan');
  const wrap = (child: React.ReactNode) => (
    <SafeAreaInsetsContext.Provider value={{ top: 0, bottom: 0, left: 0, right: 0 }}>
      <GitaLanguageProvider initialLang="en"><ReadingProgressProvider><ShareProvider>
        {child}
      </ShareProvider></ReadingProgressProvider></GitaLanguageProvider>
    </SafeAreaInsetsContext.Provider>
  );
  let tree!: TestRenderer.ReactTestRenderer;
  try {
    await act(async () => {
      tree = TestRenderer.create(wrap(<Valmiki navigation={navigation as never} route={{} as never} />));
    });
    act(() => tree.root.findAllByType(ListingCard)[1].props.onPress());
    const [name, params] = navigation.navigate.mock.calls[0];
    expect(params).toEqual({ chapter: 1, initialIndex: 100, openedBeforeHydration: true });
    await act(async () => { release(original); await loadValmikiRamayanChapter(1); });
    await act(async () => tree.update(wrap(<Reader navigation={navigation} route={{ name, params }} />)));
    expect(tree.root.findByType(FlatList).props.initialScrollIndex).toBe(100);
    expect(await read(key)).toBe(original);
  } finally {
    spy.mockImplementation(read);
    if (tree) act(() => tree.unmount());
  }
});
