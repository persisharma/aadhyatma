import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import TestRenderer, { act } from 'react-test-renderer';
import { StyleSheet, TextInput } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import LibraryCard from '@/components/LibraryCard';
import LibraryThumbnail from '@/components/LibraryThumbnail';
import ListCard, { CardThumb } from '@/components/ListCard';
import { library } from '@/data/texts';
import { radii } from '@/theme/spacing';
import ResumeReadingSheet from '@/components/ResumeReadingSheet';
import AppIcon from '@/components/AppIcon';
import SearchBarField from '@/components/SearchBarField';
import { SEARCH_BAR_FRAME } from '@/components/searchBar';
import { wideTileHeight } from '@/components/wideTile';
import { ReadingProgressProvider } from '@/contexts/ReadingProgressContext';
import { GitaLanguageProvider } from '@/data/gita/language';
import ReadingLibraryScreen from '../ReadingLibraryScreen';

const navigation = { navigate: jest.fn(), getParent: jest.fn() };
const route = { name: 'ReadingLibrary', key: 'library', params: undefined } as const;
let tree: TestRenderer.ReactTestRenderer;

async function mount() {
  await act(async () => {
    tree = TestRenderer.create(
      <SafeAreaInsetsContext.Provider value={{ top: 24, bottom: 16, left: 0, right: 0 }}>
        <GitaLanguageProvider initialLang="en">
          <ReadingProgressProvider>
            <ReadingLibraryScreen navigation={navigation as never} route={route} />
          </ReadingProgressProvider>
        </GitaLanguageProvider>
      </SafeAreaInsetsContext.Provider>,
    );
  });
}

const granthTiles = () => tree.root.findAll(node =>
  node.props.accessibilityRole === 'button' &&
  typeof node.props.onPress === 'function' &&
  node.props.testID?.startsWith('library-granth-'),
);

beforeEach(async () => { await AsyncStorage.clear(); navigation.navigate.mockClear(); });
afterEach(() => act(() => tree?.unmount()));

test('Pustakalay opens Katha Vachan from the landing page without a category screen', async () => {
  await mount();
  const book = granthTiles().find(card => card.props.testID === 'library-granth-katha-vachan')!;
  act(() => book.props.onPress());
  expect(navigation.navigate.mock.calls).toEqual([['KathaVachanChapters']]);
});

test('a Pustakalay Granth search result resumes the saved chapter and keeps the query', async () => {
  await AsyncStorage.setItem('@vedansh/reading-progress', JSON.stringify({
    'katha-vachan::1': { sourceId: 'katha-vachan', chapter: 1, verseIndex: 1, updatedAt: 100 },
  }));
  await mount();
  act(() => tree.root.findByType(SearchBarField).props.onChangeText('katha vachan'));
  const book = tree.root.findAllByType(LibraryCard).find(card => card.props.entry.id === 'katha-vachan')!;
  act(() => book.props.onPress());
  expect(navigation.navigate).not.toHaveBeenCalled();
  act(() => tree.root.findByType(ResumeReadingSheet).props.onResume());
  expect(navigation.navigate).toHaveBeenCalledWith('KathaVachanReader', { chapter: 1, initialIndex: 1 });
  expect(tree.root.findByType(SearchBarField).props.value).toBe('katha vachan');
});

test('every visible Granth uses the existing category launcher with a cover and complete title', async () => {
  await mount();
  const books = granthTiles();
  const entries = library.filter(entry => entry.category === 'granth' && !entry.hidden);
  expect(books.map(card => card.props.testID)).toEqual(entries.map(entry => `library-granth-${entry.id}`));
  const bhagavatam = books.find(card => card.props.testID === 'library-granth-srimad-bhagavatam')!;
  expect(bhagavatam.props.accessibilityLabel).toBe('Śrīmad Bhāgavatam. Tap to open.');
  expect(bhagavatam.findByType(LibraryThumbnail).props).toEqual({
    source: expect.anything(),
    borderRadius: radii.lg - 1,
  });
  const launcher = tree.root.findAll(node =>
    node.props.testID === 'library-granth-srimad-bhagavatam' && node.props.variant === 'launcher',
  )[0];
  expect(launcher.props.launcherHeight).toBe(wideTileHeight(launcher.parent?.props.style.width));
  expect(launcher.props.reserveLauncherLabelSpace).toBe(true);
  expect(tree.root.findAllByType(LibraryCard)).toHaveLength(0);
});

test('Vrat kathas uses the regular artwork shortcut and still opens Katha Library', async () => {
  await mount();
  const shortcut = tree.root.findAllByType(ListCard).find(card => card.props.testID === 'library-vrat-kathas')!;
  expect(shortcut.findByType(CardThumb).findByType(LibraryThumbnail).props.borderRadius).toBe(radii.md);
  act(() => shortcut.props.onPress());
  expect(navigation.navigate).toHaveBeenCalledWith('KathaLibrary');
});

test('Pustakalay search filters in place inside the Home search bar frame', async () => {
  await mount();
  const field = tree.root.findByType(SearchBarField);
  const frame = field.findAll(node => typeof node.type === 'string' && StyleSheet.flatten(node.props.style)?.borderRadius === 14)[0];
  expect(StyleSheet.flatten(frame.props.style)).toMatchObject(SEARCH_BAR_FRAME);
  expect(field.findByType(AppIcon).props).toMatchObject({ name: 'search', size: 24 });
  expect(field.findByType(TextInput).props.testID).toBe('reading-library-search');
  act(() => field.props.onChangeText('katha vachan'));
  expect(tree.root.findAllByType(LibraryCard).map(card => card.props.entry.id)).toContain('katha-vachan');
});
