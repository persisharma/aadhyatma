import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import TestRenderer, { act } from 'react-test-renderer';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import LibraryCard from '@/components/LibraryCard';
import ResumeReadingSheet from '@/components/ResumeReadingSheet';
import TextField from '@/components/TextField';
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

beforeEach(async () => { await AsyncStorage.clear(); navigation.navigate.mockClear(); });
afterEach(() => act(() => tree?.unmount()));

test('Pustakalay opens Katha Vachan from the landing page without a category screen', async () => {
  await mount();
  const book = tree.root.findAllByType(LibraryCard).find(card => card.props.entry.id === 'katha-vachan')!;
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
