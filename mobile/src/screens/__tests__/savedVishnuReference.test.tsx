import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { Text } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { NavigationContext } from '@react-navigation/native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { BookmarksProvider } from '@/contexts/BookmarksContext';
import { FontScaleProvider } from '@/contexts/FontScaleContext';
import { ReadingProgressProvider, useReadingProgress } from '@/contexts/ReadingProgressContext';
import { GitaLanguageProvider, type Lang } from '@/data/gita/language';
import { ThemeProvider } from '@/theme/ThemeContext';
import { ShareProvider } from '@/utils/shareVerse';
import { contentByLang, pick } from '@/utils/localize';
import VersePage from '@/components/ShivaStrotamVersePage';
import VishnuReader from '@/screens/VishnuSahasranamaReaderScreen';
import WishlistScreen from '@/screens/WishlistScreen';
import CategoryListScreen from '@/screens/CategoryListScreen';
import LibraryCard from '@/components/LibraryCard';
import ResumeReadingSheet from '@/components/ResumeReadingSheet';
const navigate = jest.fn();
const navigation = { navigate, goBack: jest.fn(), isFocused: () => true, addListener: () => () => {} } as never;
const reader = (chapter: number, initialIndex: number) => (
  <VishnuReader navigation={navigation} route={{
    key: 'reader', name: 'VishnuSahasranamaReader', params: { chapter, initialIndex },
  }} />
);
function AfterHydration({ children }: React.PropsWithChildren) {
  return useReadingProgress().isLoading ? null : children;
}
let tree: TestRenderer.ReactTestRenderer;
async function open(screen: React.ReactElement, lang: Lang) {
  await act(async () => {
    tree = TestRenderer.create(
      <NavigationContext.Provider value={navigation}>
        <SafeAreaInsetsContext.Provider value={{ top: 24, bottom: 16, left: 0, right: 0 }}>
          <FontScaleProvider><ThemeProvider><GitaLanguageProvider initialLang={lang}>
            <ReadingProgressProvider><BookmarksProvider><ShareProvider>
              <AfterHydration>{screen}</AfterHydration>
            </ShareProvider></BookmarksProvider></ReadingProgressProvider>
          </GitaLanguageProvider></ThemeProvider></FontScaleProvider>
        </SafeAreaInsetsContext.Provider>
      </NavigationContext.Provider>,
    );
  });
}
const close = () => act(() => tree.unmount());

const texts = (node: TestRenderer.ReactTestInstance) => node.findAllByType(Text).map(text => text.props.children);
const page = (number: number) => tree.root.findAllByType(VersePage).find(node => node.props.verse.number === number)!;
function button(node: TestRenderer.ReactTestInstance, prop: 'testID' | 'accessibilityLabel', value: string) {
  return node.findAll(child => child.props[prop] === value && typeof child.props.onPress === 'function')[0];
}
const cases = (['hi', 'en', 'gu', 'kn', 'mr', 'te'] as const).flatMap(lang =>
  ['M', 'L'].map(size => ({ lang, size }))
);

test.each(cases)('Vishnu bookmarks and resume use the printed reference in $lang/$size', async ({ lang, size }) => {
  await AsyncStorage.clear();
  await AsyncStorage.setItem('@vedansh/font-scale', size);
  navigate.mockClear();

  for (const [slot, number] of [[17, 9], [11, 23], [0, 0]]) {
    const chapter = 4;
    const id = `vishnu-sahasranama:${chapter}:${slot}`;
    const ref = `${chapter}.${number}`;
    const citation = number ? contentByLang(lang, `श्लोक ${ref}`, `Verse ${ref}`) : contentByLang(lang, 'परिचय', 'Introduction');
    const readerLabel = number ? contentByLang(lang, `श्लोक · ${ref}`, `Shloka · ${ref}`) : pick(lang, {
      en: 'Introduction · परिचय', hi: 'परिचय · Introduction', gu: 'પરિચય · Introduction', kn: 'ಪರಿಚಯ · Introduction',
      mr: 'परिचय · Introduction', te: 'పరిచయం · Introduction',
    });

    await open(reader(chapter, slot), lang);
    try {
      expect(texts(page(number))).toContain(readerLabel);
      await act(async () => button(page(number), 'accessibilityLabel', 'Add bookmark').props.onPress());
    } finally { close(); }

    // Exercise the older chapter-in-ID-only record for the pre-restoration verse.
    const key = '@vedansh/bookmarks';
    if (slot === 11) {
      const stored = JSON.parse((await AsyncStorage.getItem(key))!);
      delete stored.find((bookmark: { id: string }) => bookmark.id === id).chapter;
      await AsyncStorage.setItem(key, JSON.stringify(stored));
    }
    const storedBeforeOpening = await AsyncStorage.getItem(key);
    await open(<WishlistScreen navigation={navigation} route={{ name: 'Wishlist', key: 'saved' }} />, lang);
    try {
      const row = button(tree.root, 'testID', `saved-verse-${id}`);
      expect(texts(row)).toContain(citation);
      expect(row.props.accessibilityLabel).toContain(citation);
      expect(button(tree.root, 'testID', `remove-saved-${id}`).props.accessibilityLabel).toContain(citation);
      await act(async () => row.props.onPress());
      expect(navigate).toHaveBeenLastCalledWith('HomeTab', {
        screen: 'VishnuSahasranamaReader', params: { chapter, initialIndex: slot },
      });
      expect(await AsyncStorage.getItem(key)).toBe(storedBeforeOpening);
    } finally { close(); }

    const { params } = navigate.mock.lastCall![1];
    await open(reader(params.chapter, params.initialIndex), lang);
    try {
      expect(button(tree.root, 'testID', 'reader-page-counter').props.accessibilityLabel).toBe(`${number + 1} / 34`);
      expect(texts(page(number))).toContain(readerLabel);
      expect(button(page(number), 'accessibilityLabel', 'Remove bookmark')).toBeDefined();
    } finally { close(); }

    // Category listings offer Resume only for a nonzero saved slot.
    if (slot === 0) continue;
    await open(<CategoryListScreen navigation={navigation} route={{
      name: 'CategoryList', key: 'stotra', params: { categoryId: 'stotram' },
    }} />, lang);
    try {
      const card = tree.root.findAllByType(LibraryCard).find(node => node.props.entry.id === 'vishnu-sahasranama')!;
      await act(async () => card.props.onPress());
      const sheet = tree.root.findByType(ResumeReadingSheet);
      expect(sheet.props.visible).toBe(true);
      expect(texts(sheet)).toContain(citation);
      const resume = button(sheet, 'testID', 'resume-continue');
      const label = pick(lang, {
        hi: 'Resume reading', en: 'Resume reading', gu: 'આગળ વાંચો', kn: 'ಓದು ಮುಂದುವರಿಸಿ',
        mr: 'पुढे वाचा', te: 'చదవడం కొనసాగించండి',
      });
      expect(resume.props.accessibilityLabel).toBe(label);
      if (lang !== 'hi' && lang !== 'en') expect(texts(resume)).toContain(label);
      await act(async () => resume.props.onPress());
      expect(navigate).toHaveBeenLastCalledWith('VishnuSahasranamaReader', { chapter, initialIndex: slot });
    } finally { close(); }
  }
}, 60_000);
