import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { Text } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { getStuti } from '@/data/stuti';
import { GitaLanguageProvider } from '@/data/gita/language';
import { FontScaleProvider } from '@/contexts/FontScaleContext';
import { BookmarksProvider } from '@/contexts/BookmarksContext';
import { ReadingProgressProvider } from '@/contexts/ReadingProgressContext';
import { ThemeProvider } from '@/theme/ThemeContext';
import { ShareProvider } from '@/utils/shareVerse';
import { contentByLang, meaningByLang, verseLinesByLang } from '@/utils/localize';
import VersePage from '@/components/VersePage';
import LibraryCard from '@/components/LibraryCard';
import BookmarkButton from '@/components/BookmarkButton';
import ReaderHeader from '@/components/ReaderHeader';
import ReadingLibraryScreen from '../ReadingLibraryScreen';
import CategoryListScreen from '../CategoryListScreen';
import StutiReaderScreen from '../StutiReaderScreen';

jest.mock('@/contexts/AudioPlayerContext', () => ({
  useAudioPlayerContext: () => ({ playTrack: jest.fn(), openNowPlaying: jest.fn() }),
}));
jest.mock('@/components/FocusedLightStatusBar', () => () => null);

const id = 'lalita-sahasranama';
const payload = getStuti(id);
const nav = { navigate: jest.fn(), goBack: jest.fn(), getParent: jest.fn() };
const languages = ['hi', 'en', 'gu', 'kn', 'mr', 'te'] as const;
let tree: TestRenderer.ReactTestRenderer;

async function mount(screen: React.ReactElement, lang: typeof languages[number] = 'en') {
  await act(async () => {
    tree = TestRenderer.create(
      <SafeAreaInsetsContext.Provider value={{ top: 24, bottom: 16, left: 0, right: 0 }}>
        <GitaLanguageProvider initialLang={lang}>
          <FontScaleProvider><ThemeProvider><ReadingProgressProvider><BookmarksProvider><ShareProvider>
            {screen}
          </ShareProvider></BookmarksProvider></ReadingProgressProvider></ThemeProvider></FontScaleProvider>
        </GitaLanguageProvider>
      </SafeAreaInsetsContext.Provider>,
    );
  });
}

const reader = (index: number) => (
  <StutiReaderScreen navigation={nav as never} route={{
    key: 'reader', name: 'StutiReader', params: { stutiId: id, initialIndex: index },
  }} />
);

beforeEach(async () => { jest.clearAllMocks(); await AsyncStorage.clear(); });
afterEach(() => { if (tree) act(() => tree.unmount()); });

describe.each(['M', 'L'])('reading size %s', size => {
  describe.each([0, 182])('reader index %i', index => {
    test.each(languages)('shows the complete unit and meaning in %s', async lang => {
      await AsyncStorage.setItem('@vedansh/font-scale', size);
      await mount(reader(index), lang);
      const text = tree.root.findAllByType(Text).map(node => node.props.children).flat(Infinity).join(' ');
      const verse = payload.verses[index];
      expect(text).toContain(contentByLang(lang, payload.titleHi, payload.titleEn));
      for (const line of verseLinesByLang(lang, verse.lines, verse.linesEn, verse.labelHi)) {
        expect(text).toContain(line);
      }
      expect(text).toContain(meaningByLang(lang, verse.meaningHi, verse.meaningEn));
    }, 30000);
  });
});

test('opens from Pustakalay via Hymns, saves the final unit and goes back', async () => {
  await mount(<ReadingLibraryScreen navigation={nav as never} route={{ name: 'ReadingLibrary', key: 'library' }} />);
  const shelf = tree.root.findAll(node => node.props.nameEn === 'Hymns' && typeof node.props.onPress === 'function')[0];
  expect(shelf).toBeDefined();
  act(() => shelf!.props.onPress());
  expect(nav.navigate).toHaveBeenLastCalledWith('CategoryList', { categoryId: 'stotram' });
  act(() => tree.unmount());

  await mount(<CategoryListScreen navigation={nav as never} route={{
    name: 'CategoryList', key: 'hymns', params: { categoryId: 'stotram' },
  }} />);
  const card = tree.root.findAllByType(LibraryCard).find(item => item.props.entry.id === id);
  expect(card).toBeDefined();
  act(() => card!.props.onPress());
  expect(nav.navigate).toHaveBeenLastCalledWith('StutiReader', { stutiId: id, initialIndex: 0 });
  act(() => tree.unmount());

  await mount(reader(182));
  const lastPage = tree.root.findAllByType(VersePage).find(page => page.props.verse.id === id + '-183')!;
  const bookmark = lastPage.findByType(BookmarkButton);
  await act(async () => bookmark.props.onToggle());
  const saved = JSON.parse((await AsyncStorage.getItem('@vedansh/bookmarks')) ?? '[]');
  expect(saved).toContainEqual(expect.objectContaining({ id: id + '::182', sourceId: id, verseIndex: 182 }));
  act(() => tree.root.findByType(ReaderHeader).props.onBack());
  expect(nav.goBack).toHaveBeenCalledTimes(1);
});

test.each(['hi', 'en', 'gu', 'kn'] as const)('both thousand-name cards show compact metadata in %s', async lang => {
  await mount(<CategoryListScreen navigation={nav as never} route={{
    name: 'CategoryList', key: 'hymns', params: { categoryId: 'stotram' },
  }} />, lang);
  const cards = tree.root.findAllByType(LibraryCard);
  const expected = contentByLang(lang, '१,००० नाम', '1,000 names');
  for (const sourceId of ['lalita-sahasranama', 'vishnu-sahasranama']) {
    const card = cards.find(row => row.props.entry.id === sourceId)!;
    expect(card.findAllByType(Text).map(text => text.props.children)).toContain(expected);
  }
});
