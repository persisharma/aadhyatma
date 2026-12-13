import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import React, { useState } from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { AppState, FlatList, Modal, TextInput } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { StackRouter, StackActions, CommonActions } from '@react-navigation/routers';
import { GitaLanguageProvider } from '@/data/gita/language';
import { CitationVisit, ReadingProgressProvider, useReadingProgress } from '@/contexts/ReadingProgressContext';
import { BookmarksProvider, useBookmarks } from '@/contexts/BookmarksContext';
import { ShareProvider } from '@/utils/shareVerse';
import { __resetReadCoverageStore, useReadCoverage } from '@/utils/readCoverageStore';
import * as gita from '@/data/gita';
import { BHAGAVATAM_ID } from '@/data/bhagavatam';
import GitaReaderScreen from '../GitaReaderScreen';
import GitaVersePage from '@/components/GitaVersePage';

jest.mock('@/components/FocusedLightStatusBar', () => () => null);
jest.mock('react-native-view-shot', () => ({ captureRef: jest.fn(async () => null) }));
jest.mock('expo-sharing', () => ({ isAvailableAsync: jest.fn(async () => false), shareAsync: jest.fn() }));
jest.mock('expo-haptics', () => ({ ImpactFeedbackStyle: { Light: 'Light', Medium: 'Medium' }, impactAsync: jest.fn(async () => {}) }));
const mockStopSpeech = jest.fn();
const mockStopSlide = jest.fn();
jest.mock('../_useAutoSlide', () => ({ useReaderPlayback: () => ({
  readAloud: { visible: false, stop: mockStopSpeech },
  autoSlide: { visible: false, stop: mockStopSlide },
}) }));

let tree: TestRenderer.ReactTestRenderer;
let progress: ReturnType<typeof useReadingProgress>;
let saved: ReturnType<typeof useBookmarks>;
let coverage: ReturnType<typeof useReadCoverage>;
let stack: any;
const router = StackRouter({ initialRouteName: 'Search' });
const options = { routeNames: ['Search', 'GitaReader', 'BhagavatamReader'], routeParamList: {}, routeGetIdList: {} };
const replace = jest.fn();
function Probe() { saved = useBookmarks(); progress = useReadingProgress(); coverage = useReadCoverage(); return null; }
function Journey({ reader = 'GitaReader', citation = false }: { citation?: boolean; reader?: 'GitaReader' | 'BhagavatamReader' }) {
  const { isLoading } = useReadingProgress();
  const [state, setState] = useState(() => router.getRehydratedState({
    stale: true, routes: [{ name: 'Search', params: { query: 'action' } }, {
      name: reader,
      params: reader === 'BhagavatamReader' ? { chapter: 1, initialIndex: 0 } : { chapter: 2, initialIndex: citation ? 46 : 11 },
    }], index: 1,
  }, options));
  stack = state;
  const route = state.routes[state.index];
  const navigation = {
    replace: (name: string, params: object) => { replace(name, params); setState(old => router.getRehydratedState(router.getStateForAction(old, StackActions.replace(name, params), options) ?? old, options)); },
    goBack: () => setState(old => router.getRehydratedState(router.getStateForAction(old, CommonActions.goBack(), options) ?? old, options)),
    navigate: jest.fn(),
  };
  const page = !isLoading && route.name !== 'Search' && <GitaReaderScreen key={route.key} route={route as any} navigation={navigation as any} />;
  return <><Probe />{citation ? <CitationVisit>{page}</CitationVisit> : page}</>;
}
const press = (id: string) => act(() => tree.root.findAll(n => n.props.testID === id && typeof n.props.onPress === 'function')[0].props.onPress());
const type = (value: string) => act(() => tree.root.findByType(TextInput).props.onChangeText(value));
async function mountJourney(reader?: 'BhagavatamReader', citation = false) {
  await act(async () => {
    tree = TestRenderer.create(
      <SafeAreaInsetsContext.Provider value={{ top: 24, bottom: 16, left: 0, right: 0 }}>
        <GitaLanguageProvider initialLang="en">
          <BookmarksProvider>
            <ReadingProgressProvider>
              <ShareProvider><Journey reader={reader} citation={citation} /></ShareProvider>
            </ReadingProgressProvider>
          </BookmarksProvider>
        </GitaLanguageProvider>
      </SafeAreaInsetsContext.Provider>,
    );
  });
}
beforeEach(async () => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date('2026-11-13T10:00:00Z'));
  Object.defineProperty(AppState, 'currentState', { configurable: true, value: 'active' });
  await AsyncStorage.clear();
  __resetReadCoverageStore();
  replace.mockClear(); mockStopSpeech.mockClear(); mockStopSlide.mockClear();
  await mountJourney();
});
afterEach(() => { act(() => tree.unmount()); jest.useRealTimers(); jest.restoreAllMocks(); });

test('Bhāgavatam uses canonical numbers for sparse jumps and keeps its own bookmarks and progress', async () => {
  act(() => tree.unmount());
  await mountJourney('BhagavatamReader');
  press('gita-jump-trigger');
  expect(tree.root.findByType(TextInput).props.value).toBe('15');
  type('१६');
  const open = tree.root.findAll(n => n.props.testID === 'gita-jump-open' && typeof n.props.onPress === 'function')[0];
  expect(open.props.disabled).toBe(true);
  press('gita-jump-chapter');
  press('gita-jump-chapter-4');
  expect(tree.root.findByType(TextInput).props.value).toBe('54');
  type('૫૫');
  press('gita-jump-open');
  expect(replace).toHaveBeenCalledWith('BhagavatamReader', { chapter: 4, initialIndex: 1 });
  const page = tree.root.findAllByType(GitaVersePage).find(n => n.props.verse.scriptureRef === '4.8.55')!;
  expect(page.props.verse.meaningEn).toContain('Tulsi');
  act(() => page.props.topActions.props.children[0].props.onToggle());
  expect(saved.isBookmarked('srimad-bhagavatam:4:1')).toBe(true);
  expect(saved.isBookmarked('bhagavad-gita:4:1')).toBe(false);
  expect(progress.getChapterProgress(BHAGAVATAM_ID, 4)?.verseIndex).toBe(1);
  act(() => tree.root.findByType(GitaReaderScreen).props.navigation.goBack());
  expect(stack.routes[0].params).toEqual({ query: 'action' });
});

test('Sudāmā reading offers only 3, 5 and 9 and rejects verse 4', async () => {
  act(() => tree.unmount());
  await mountJourney('BhagavatamReader');
  press('gita-jump-trigger');
  press('gita-jump-chapter');
  press('gita-jump-chapter-3');
  for (const number of [3, 5, 9]) {
    expect(tree.root.findAll(n => n.props.testID === `gita-jump-verse-${number}`).length).toBeGreaterThan(0);
  }
  expect(tree.root.findAll(n => n.props.testID === 'gita-jump-verse-4')).toHaveLength(0);
  type('4');
  expect(tree.root.findAll(n => n.props.testID === 'gita-jump-open' && typeof n.props.onPress === 'function')[0].props.disabled).toBe(true);
  act(() => tree.root.findByType(TextInput).props.onSubmitEditing());
  expect(replace).not.toHaveBeenCalled();
  type('5');
  press('gita-jump-open');
  expect(replace).toHaveBeenCalledWith('BhagavatamReader', { chapter: 3, initialIndex: 1 });
  expect(progress.getChapterProgress(BHAGAVATAM_ID, 3)?.verseIndex).toBe(1);
  expect(progress.getChapterProgress('bhagavad-gita', 3)).toBeUndefined();
});

test('cancel preserves position, stored progress and Back stack; sheet time is not reading', async () => {
  const before = progress.getChapterProgress('bhagavad-gita', 2);
  press('gita-jump-trigger');
  expect(mockStopSpeech).toHaveBeenCalled(); expect(mockStopSlide).toHaveBeenCalled();
  expect(tree.root.findByType(FlatList).props.scrollEnabled).toBe(false);
  type('४७');
  act(() => jest.advanceTimersByTime(10_000));
  act(() => tree.root.findByType(Modal).props.onRequestClose());
  expect(progress.getChapterProgress('bhagavad-gita', 2)).toEqual(before);
  expect(coverage.getChapterCoverage('bhagavad-gita', 2)?.read ?? 0).toBe(0);
  expect(replace).not.toHaveBeenCalled();
  press('gita-jump-trigger');
  expect(tree.root.findByType(TextInput).props.value).toBe('12');
  press('gita-jump-cancel');
  act(() => tree.root.findByType(GitaReaderScreen).props.navigation.goBack());
  expect(stack.routes).toHaveLength(1);
  expect(stack.routes[0].params).toEqual({ query: 'action' });
});

test('2.12 → 2.47 opens exact content, persists only target, skips no coverage and retains bookmark/share actions', async () => {
  press('gita-jump-trigger'); type('૪૭'); press('gita-jump-open');
  await act(async () => {});
  expect(replace).toHaveBeenCalledWith('GitaReader', { chapter: 2, initialIndex: 46 });
  expect(stack.routes).toHaveLength(2);
  expect(progress.getChapterProgress('bhagavad-gita', 2)?.verseIndex).toBe(46);
  const page = tree.root.findAllByType(GitaVersePage).find(n => n.props.verse.number === 47)!;
  expect(page.props.showIllustration).toBe(false);
  expect(page.props.verse).toEqual(gita.getGitaChapter(2).verses[46]);
  expect(page.props.topActions.props.children).toHaveLength(2);
  act(() => page.props.topActions.props.children[0].props.onToggle());
  expect(saved.isBookmarked('bhagavad-gita:2:46')).toBe(true);
  expect(saved.bookmarks.find(item => item.id === 'bhagavad-gita:2:46')?.verseIndex).toBe(46);
  expect(coverage.getChapterCoverage('bhagavad-gita', 2)?.read ?? 0).toBe(0);
  act(() => jest.advanceTimersByTime(3100));
  act(() => tree.root.findByType(GitaReaderScreen).props.navigation.goBack());
  expect(coverage.isVerseRead('bhagavad-gita', 2, 46)).toBe(true);
  expect(coverage.isVerseRead('bhagavad-gita', 2, 45)).toBe(false);
  expect(coverage.getChapterCoverage('bhagavad-gita', 2)?.read ?? 0).toBe(1);
  const stored = JSON.parse((await AsyncStorage.getItem('@vedansh/reading-progress'))!);
  expect(stored['bhagavad-gita::2'].verseIndex).toBe(46);
});

test('cross-chapter jump only loads chosen chapter on Open; swiping and Back still work', async () => {
  const load = jest.spyOn(gita, 'getGitaChapter');
  press('gita-jump-trigger'); press('gita-jump-chapter'); press('gita-jump-chapter-18'); type('७८');
  expect(load).not.toHaveBeenCalledWith(18);
  press('gita-jump-open');
  expect(replace).toHaveBeenCalledWith('GitaReader', { chapter: 18, initialIndex: 77 });
  expect(tree.root.findByType(FlatList).props.initialScrollIndex).toBe(78);
  const list = tree.root.findByType(FlatList);
  act(() => list.props.onViewableItemsChanged({ viewableItems: [{ index: 77, item: list.props.data[77] }] }));
  expect(progress.getChapterProgress('bhagavad-gita', 18)?.verseIndex).toBe(76);
  expect(progress.getChapterProgress('bhagavad-gita', 2)?.verseIndex).toBe(11);
  expect(coverage.getSourceCoverage('bhagavad-gita')?.read ?? 0).toBe(0);
  act(() => tree.root.findByType(GitaReaderScreen).props.navigation.goBack());
  expect(stack.routes[0].name).toBe('Search');
});

test('chapter load failure leaves original reader and draft intact for retry', () => {
  press('gita-jump-trigger'); type('47');
  jest.spyOn(gita, 'getGitaChapter').mockImplementationOnce(() => { throw new Error('load failed'); });
  press('gita-jump-open');
  expect(replace).not.toHaveBeenCalled();
  expect(progress.getChapterProgress('bhagavad-gita', 2)?.verseIndex).toBe(11);
  expect(tree.root.findByType(TextInput).props.value).toBe('47');
  press('gita-jump-open');
  expect(replace).toHaveBeenCalledTimes(1);
});

test('pending transition cannot navigate after reader unmount', () => {
  const list = tree.root.findByType(FlatList);
  const index = list.props.data.length - 1;
  act(() => list.props.onViewableItemsChanged({ viewableItems: [{ index, item: list.props.data[index] }] }));
  act(() => tree.root.findByType(GitaReaderScreen).props.navigation.goBack());
  act(() => jest.advanceTimersByTime(500));
  expect(replace).not.toHaveBeenCalled();
});


test('stale pager callbacks do not move or trigger chapter transitions while choosing', () => {
  const list = tree.root.findByType(FlatList);
  press('gita-jump-trigger');
  const index = list.props.data.length - 1;
  act(() => {
    list.props.onViewableItemsChanged({ viewableItems: [{ index, item: list.props.data[index] }] });
    list.props.onScroll({ nativeEvent: { contentOffset: { x: 9999 } } });
    jest.advanceTimersByTime(500);
  });
  expect(replace).not.toHaveBeenCalled();
  expect(progress.getChapterProgress('bhagavad-gita', 2)?.verseIndex).toBe(11);
  press('gita-jump-cancel');
  expect(tree.root.findByType(FlatList).props.scrollEnabled).toBe(true);
});

test('visiting the 2.47 citation and backing out preserves resume, activity timestamp and read coverage', async () => {
  const before = progress.getChapterProgress('bhagavad-gita', 2);
  expect(before?.verseIndex).toBe(11);
  act(() => tree.unmount());
  await mountJourney(undefined, true);
  expect(tree.root.findByType(GitaReaderScreen).props.route.params.initialIndex).toBe(46);
  act(() => jest.advanceTimersByTime(10_000));
  act(() => tree.root.findByType(GitaReaderScreen).props.navigation.goBack());
  expect(progress.getChapterProgress('bhagavad-gita', 2)).toEqual(before);
  expect(coverage.isVerseRead('bhagavad-gita', 2, 46)).toBe(false);
});

test('reader heart leaves unreadable storage intact and toggles after recovery', async () => {
  act(() => tree.unmount());
  const key = '@vedansh/bookmarks';
  await AsyncStorage.setItem(key, '{}');
  await mountJourney();
  const heart = () => tree.root.findAllByType(GitaVersePage)[0].props.topActions.props.children[0];
  await act(async () => heart().props.onToggle());
  expect(await AsyncStorage.getItem(key)).toBe('{}');
  expect(heart().props.isBookmarked).toBe(false);
  await AsyncStorage.setItem(key, '[]');
  await act(async () => saved.retry());
  await act(async () => heart().props.onToggle());
  expect(heart().props.isBookmarked).toBe(true);
  await act(async () => heart().props.onToggle());
  expect(await AsyncStorage.getItem(key)).toBe('[]');
});

test.each([false, true])('opening chapter two during recovery preserves both checkpoints (advance before Back = %s)', async advance => {
  act(() => tree.unmount());
  const key = '@vedansh/reading-progress';
  const checkpoints = {
    'bhagavad-gita::2': { sourceId: 'bhagavad-gita', chapter: 2, verseIndex: 11, updatedAt: Date.now() },
    'sundarkand::3': { sourceId: 'sundarkand', chapter: 3, verseIndex: 7, updatedAt: Date.now() },
  };
  const raw = JSON.stringify(checkpoints);
  await AsyncStorage.setItem(key, raw);
  const read = jest.mocked(AsyncStorage.getItem).getMockImplementation()!;
  let available = false;
  jest.spyOn(AsyncStorage, 'getItem').mockImplementation(k =>
    k === key && !available ? Promise.reject(new Error('read unavailable')) : read(k));
  const write = jest.spyOn(AsyncStorage, 'setItem');
  write.mockClear();
  const progressWrites = () => write.mock.calls.filter(([k]) => k === key);
  const { GitaStyleChapters } = require('../GitaChaptersIndexScreen');
  const Card = require('@/components/ListingCard').default;
  function ChaptersJourney() {
    const [params, open] = useState<{chapter: number; initialIndex?: number}>();
    return params
      ? <GitaReaderScreen navigation={{ goBack: () => open(undefined) } as any}
          route={{ name: 'GitaReader', params } as any} />
      : <GitaStyleChapters onBack={() => {}} onOpenChapter={open} />;
  }
  await act(async () => {
    tree = TestRenderer.create(<SafeAreaInsetsContext.Provider value={{top: 24, bottom: 16, left: 0, right: 0}}>
      <GitaLanguageProvider initialLang="en"><ReadingProgressProvider>
        <ShareProvider><ChaptersJourney /></ShareProvider>
      </ReadingProgressProvider></GitaLanguageProvider>
    </SafeAreaInsetsContext.Provider>);
  });
  const open = () => act(() => tree.root.findAllByType(Card).find(n => n.props.testID === 'gita-chapter-2')!.props.onPress());
  const reader = () => tree.root.findByType(GitaReaderScreen);
  open();
  expect(reader().props.route.params.initialIndex).toBe(0);
  expect(progressWrites()).toHaveLength(0);
  await act(async () => { jest.advanceTimersByTime(1000); });
  expect(progressWrites()).toHaveLength(0);
  available = true;
  await act(async () => { jest.advanceTimersByTime(5000); });
  expect(await read(key)).toBe(raw);
  expect(reader().props.route.params.initialIndex).toBe(0);
  if (advance) {
    const list = tree.root.findByType(FlatList);
    act(() => list.props.onViewableItemsChanged({ viewableItems: [{ index: 2, item: list.props.data[2] }] }));
    expect(JSON.parse((await read(key))!)).toEqual({
      ...checkpoints, 'bhagavad-gita::2': { ...checkpoints['bhagavad-gita::2'], verseIndex: 1, updatedAt: Date.now() },
    });
  }
  // A separate visit resumes at the recovered or intentionally advanced checkpoint.
  act(() => reader().props.navigation.goBack());
  open();
  expect(reader().props.route.params.initialIndex).toBe(advance ? 1 : 11);
  const list = tree.root.findByType(FlatList);
  act(() => list.props.onViewableItemsChanged({ viewableItems: [{ index: 13, item: list.props.data[13] }] }));
  expect(JSON.parse((await read(key))!)).toEqual({
    ...checkpoints, 'bhagavad-gita::2': { ...checkpoints['bhagavad-gita::2'], verseIndex: 12, updatedAt: Date.now() },
  });
});

test('Sundarkand chapter tap before recovery and native reader mount after recovery preserve the checkpoint', async () => {
  act(() => tree.unmount());
  const Chapters = require('../SundarkandChaptersScreen').default;
  const Reader = require('../SundarkandReaderScreen').default;
  const Card = require('@/components/ListingCard').default;
  const key = '@vedansh/reading-progress';
  const raw = JSON.stringify({
    'sundarkand::3': { sourceId: 'sundarkand', chapter: 3, verseIndex: 7, updatedAt: Date.now() },
    'bhagavad-gita::2': { sourceId: 'bhagavad-gita', chapter: 2, verseIndex: 11, updatedAt: Date.now() },
  });
  await AsyncStorage.setItem(key, raw);
  const read = jest.mocked(AsyncStorage.getItem).getMockImplementation()!;
  let available = false;
  jest.spyOn(AsyncStorage, 'getItem').mockImplementation(k =>
    k === key && !available ? Promise.reject(new Error('busy')) : read(k));
  const navigate = jest.fn();
  const render = (child: React.ReactNode) => (
    <SafeAreaInsetsContext.Provider value={{ top: 24, bottom: 16, left: 0, right: 0 }}>
      <GitaLanguageProvider initialLang="en"><ReadingProgressProvider>
        <ShareProvider>{child}</ShareProvider>
      </ReadingProgressProvider></GitaLanguageProvider>
    </SafeAreaInsetsContext.Provider>
  );
  await act(async () => { tree = TestRenderer.create(render(<Chapters navigation={{ navigate }} />)); });
  act(() => tree.root.findAllByType(Card).find(n => n.props.testID === 'sundarkand-chapter-3')!.props.onPress());
  const [name, params] = navigate.mock.calls[0];
  expect(params.initialIndex).toBe(0);
  available = true;
  await act(async () => { jest.advanceTimersByTime(1000); });
  act(() => tree.update(render(<Reader route={{ name, params }} navigation={{ navigate }} />)));
  expect(tree.root.findByType(FlatList).props.initialScrollIndex).toBe(1); // preceding chapter transition
  expect(await read(key)).toBe(raw);
});
