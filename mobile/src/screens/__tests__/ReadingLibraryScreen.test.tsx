import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import TestRenderer, { act } from 'react-test-renderer';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import LibraryCard from '@/components/LibraryCard';
import LibraryThumbnail from '@/components/LibraryThumbnail';
import ListCard, { CardThumb } from '@/components/ListCard';
import { library } from '@/data/texts';
import { radii } from '@/theme/spacing';
import ResumeReadingSheet from '@/components/ResumeReadingSheet';
import TextField from '@/components/TextField';
import { ReadingProgressProvider } from '@/contexts/ReadingProgressContext';
import { GitaLanguageProvider } from '@/data/gita/language';
import ReadingLibraryScreen from '../ReadingLibraryScreen';

// All-features-only rows that need a NavigationContainer; not under test here.
jest.mock('@/components/TodayRecommendationsRow', () => ({ __esModule: true, default: () => null }));
jest.mock('@/components/DeityDayLinks', () => ({ __esModule: true, default: () => null }));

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
  act(() => tree.root.findByType(TextField).props.onChangeText('katha vachan'));
  const book = tree.root.findAllByType(LibraryCard).find(card => card.props.entry.id === 'katha-vachan')!;
  act(() => book.props.onPress());
  expect(navigation.navigate).not.toHaveBeenCalled();
  act(() => tree.root.findByType(ResumeReadingSheet).props.onResume());
  expect(navigation.navigate).toHaveBeenCalledWith('KathaVachanReader', { chapter: 1, initialIndex: 1 });
  expect(tree.root.findByType(TextField).props.value).toBe('katha vachan');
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
  expect(launcher.props.launcherHeight).toBe(launcher.parent?.props.style.width);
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

test('All features renders the shared feature-door registry and its doors open through it', async () => {
  const { FEATURE_TOOL_DOORS } = jest.requireActual<typeof import('@/navigation/featureDoors')>('@/navigation/featureDoors');
  const tabs = { navigate: jest.fn() };
  navigation.getParent.mockReturnValue(tabs);
  await act(async () => {
    tree = TestRenderer.create(
      <SafeAreaInsetsContext.Provider value={{ top: 24, bottom: 16, left: 0, right: 0 }}>
        <GitaLanguageProvider initialLang="en">
          <ReadingProgressProvider>
            <ReadingLibraryScreen navigation={navigation as never} route={{ ...route, params: { features: true } } as never} />
          </ReadingProgressProvider>
        </GitaLanguageProvider>
      </SafeAreaInsetsContext.Provider>,
    );
  });
  const tiles = tree.root.findAll(node =>
    node.props.variant === 'launcher' && node.props.testID?.startsWith('feature-door-'));
  expect(tiles.map(tile => tile.props.testID)).toEqual(FEATURE_TOOL_DOORS.map(door => `feature-door-${door.id}`));
  act(() => tiles.find(tile => tile.props.testID === 'feature-door-rashifal')!.props.onPress());
  expect(tabs.navigate).toHaveBeenCalledWith('PanchangTab', { screen: 'Rashifal', params: undefined, initial: false });
  act(() => tiles.find(tile => tile.props.testID === 'feature-door-widgets')!.props.onPress());
  expect(tabs.navigate).toHaveBeenCalledWith('MoreTab', { screen: 'WidgetGallery', params: undefined, initial: false });
  // Typing a tool name in the features search finds the same door.
  act(() => tree.root.findByType(TextField).props.onChangeText('guna'));
  expect(tree.root.findAll(node => node.props.title === 'Guna Milan').length).toBeGreaterThan(0);
});

test('the Library has a Saved verses door that pushes the list on the Home stack', async () => {
  await mount();
  const door = tree.root.findAllByType(ListCard).find(card => card.props.testID === 'library-saved-verses')!;
  act(() => door.props.onPress());
  expect(navigation.navigate).toHaveBeenCalledWith('Wishlist');
});
