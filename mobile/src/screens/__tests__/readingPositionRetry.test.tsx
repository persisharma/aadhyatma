import React, { useState } from 'react';
import { FlatList } from 'react-native';
import { NavigationContext } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import TestRenderer, { act } from 'react-test-renderer';
import { ReadingProgressProvider } from '@/contexts/ReadingProgressContext';
import { GitaLanguageProvider } from '@/data/gita/language';
import { ShareProvider } from '@/utils/shareVerse';
import CategoryListScreen from '../CategoryListScreen';
import LibraryCard from '@/components/LibraryCard';
import ResumeReadingSheet from '@/components/ResumeReadingSheet';
import ListingCard from '@/components/ListingCard';
import ReaderPageCounter from '@/components/ReaderPageCounter';
import type { GitaReaderParams } from '@/navigation/types';
import GitaChaptersIndexScreen from '../GitaChaptersIndexScreen';
import GitaReaderScreen from '../GitaReaderScreen';

const key = '@vedansh/reading-progress';
const checkpoints = {
  'bhagavad-gita::2': { sourceId: 'bhagavad-gita', chapter: 2, verseIndex: 11, updatedAt: 100 },
  'sundarkand::3': { sourceId: 'sundarkand', chapter: 3, verseIndex: 7, updatedAt: 90 },
};
const raw = JSON.stringify(checkpoints);

type TestRoute = { name: 'CategoryList' | 'GitaChapters' } | { name: 'GitaReader'; params: GitaReaderParams };

function ChaptersAndReader() {
  const [stack, setStack] = useState<TestRoute[]>([{ name: 'CategoryList' }]);
  const route = stack[stack.length - 1];
  const navigation = {
    navigate: (name: string, params: GitaReaderParams) => {
      if (name === 'GitaReader') setStack(old => [...old, { name, params }]);
      else if (name === 'GitaChapters') setStack(old => [...old, { name }]);
      else throw new Error(name);
    },
    goBack: () => setStack(old => old.slice(0, -1)),
    isFocused: () => true,
    addListener: () => () => {},
  };
  return <NavigationContext.Provider value={navigation as any}>
    {route.name === 'CategoryList' && <CategoryListScreen navigation={navigation as any}
      route={{ name: 'CategoryList', key: 'granth', params: { categoryId: 'granth' } }} />}
    {route.name === 'GitaChapters' && <GitaChaptersIndexScreen navigation={navigation as any}
      route={{ name: 'GitaChapters', key: 'chapters', params: undefined }} />}
    {route.name === 'GitaReader' && <GitaReaderScreen navigation={navigation as any}
      route={{ name: 'GitaReader', key: 'reader', params: route.params }} />}
  </NavigationContext.Provider>;
}

test('recover the saved map in the open chapter, then persist the next swipe', async () => {
  jest.useFakeTimers();
  let tree!: TestRenderer.ReactTestRenderer;
  const get = jest.mocked(AsyncStorage.getItem);
  const read = get.getMockImplementation()!;
  let available = false;
  let reads = 0;
  await AsyncStorage.setItem('@vedansh/read-coverage', '{}');
  await AsyncStorage.setItem(key, raw);
  jest.mocked(AsyncStorage.setItem).mockClear();
  get.mockImplementation(k => {
    if (k === key) {
      reads++;
      if (!available) return Promise.reject(new Error('storage unavailable'));
    }
    return read(k);
  });
  const mount = async () => {
    await act(async () => {
      tree = TestRenderer.create(<SafeAreaInsetsContext.Provider value={{ top: 24, bottom: 16, left: 0, right: 0 }}>
        <GitaLanguageProvider initialLang="en"><ReadingProgressProvider><ShareProvider>
          <ChaptersAndReader />
        </ShareProvider></ReadingProgressProvider></GitaLanguageProvider>
      </SafeAreaInsetsContext.Provider>);
    });
  };
  const openBook = () => act(() => tree.root.findAllByType(LibraryCard)
    .find(card => card.props.entry.id === 'bhagavad-gita')!.props.onPress!());
  const open = () => {
    expect(reads).toBe(3);
    act(() => tree.root.findAllByType(ListingCard)
      .find(card => card.props.testID === 'gita-chapter-2')!.props.onPress());
  };
  const page = () => tree.root.findByType(ReaderPageCounter).props.current;
  const swipe = (index: number) => {
    const list = tree.root.findByType(FlatList);
    act(() => list.props.onViewableItemsChanged({ viewableItems: [{ index, item: list.props.data[index] }] }));
  };
  const retry = () => tree.root.findAll(node => node.props.testID === 'reading-position-retry' && typeof node.props.onPress === 'function')[0];
  const writes = () => jest.mocked(AsyncStorage.setItem).mock.calls.filter(([k]) => k === key);
  try {
    await mount();
    openBook();
    expect(tree.root.findAllByType(ResumeReadingSheet)).toHaveLength(0);
    // The library allows the chapter list to open while automatic recovery
    // is pending. Opening a list must never start a reader or write a position.
    expect(tree.root.findAllByType(GitaChaptersIndexScreen)).toHaveLength(1);
    expect(tree.root.findAllByType(GitaReaderScreen)).toHaveLength(0);
    expect(writes()).toHaveLength(0);
    expect(retry()).toBeUndefined();
    await act(async () => { jest.advanceTimersByTime(1000); });
    expect(reads).toBe(2);
    expect(tree.root.findAllByType(GitaChaptersIndexScreen)).toHaveLength(1);
    expect(tree.root.findAllByType(GitaReaderScreen)).toHaveLength(0);
    expect(writes()).toHaveLength(0);
    await act(async () => { jest.advanceTimersByTime(3000); });
    expect(tree.root.findAllByType(GitaChaptersIndexScreen)).toHaveLength(1);
    open();
    expect(page()).toBe(1);
    expect(retry()).toBeDefined();
    available = true;
    await act(async () => { jest.advanceTimersByTime(60000); });
    swipe(3);
    expect(page()).toBe(3);
    expect(reads).toBe(3);
    expect(writes()).toHaveLength(0);
    expect(await read(key)).toBe(raw);
    expect(retry()).toBeDefined();
    await act(async () => retry().props.onPress());
    expect(reads).toBe(4);
    expect(retry()).toBeUndefined();
    expect(page()).toBe(3);
    expect(writes()).toHaveLength(0);
    expect(await read(key)).toBe(raw);
    swipe(4);
    expect(JSON.parse((await read(key))!)).toEqual({
      ...checkpoints, 'bhagavad-gita::2': { ...checkpoints['bhagavad-gita::2'], verseIndex: 3, updatedAt: Date.now() },
    });
    act(() => tree.root.findByType(GitaReaderScreen).props.navigation.goBack());
    act(() => tree.root.findByType(GitaChaptersIndexScreen).props.navigation.goBack());
    const resumeBook = () => {
      openBook();
      const sheet = tree.root.findByType(ResumeReadingSheet);
      expect(sheet.props.locationEn).toBe('Chapter 2 · Verse 4');
      act(() => sheet.props.onResume());
      expect(page()).toBe(4);
    };
    resumeBook();
    act(() => tree.unmount());
    await mount();
    resumeBook();
  } finally {
    if (tree) act(() => tree.unmount());
    get.mockImplementation(read);
    jest.useRealTimers();
  }
});
