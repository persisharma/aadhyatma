import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { FlatList } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { ReadingProgressProvider, useReadingProgress } from '@/contexts/ReadingProgressContext';
import { GitaLanguageProvider } from '@/data/gita/language';
import { ThemeProvider } from '@/theme/ThemeContext';
import ResumeReadingSheet from '@/components/ResumeReadingSheet';
import ListingCard from '@/components/ListingCard';
import { useStoryResume } from '../_useStoryResume';
import { comicEpisodeProgressId, comicEpisodeSpans, kathaProgressId, kidsStoryProgressId } from '@/data/storyProgress';
import { getComicBook } from '@/data/comicBooks';
import { getKidsStory, storiesForDeity } from '@/data/kidsStories';
import { getKathaContent } from '@/panchang/kathaContent';
import KidsStoryReaderScreen from '../KidsStoryReaderScreen';
import KidsStoryDeityScreen from '../KidsStoryDeityScreen';
import ComicReaderScreen from '../ComicReaderScreen';
import ComicChaptersScreen from '../ComicChaptersScreen';
import VratKathaReaderScreen from '../VratKathaReaderScreen';

jest.mock('expo-haptics', () => ({ ImpactFeedbackStyle: { Light: 'Light' }, impactAsync: jest.fn(() => Promise.resolve()) }));
jest.mock('expo-linear-gradient', () => ({ LinearGradient: ({ children }: React.PropsWithChildren) => children ?? null }));
jest.mock('@/utils/shareVerse', () => ({ useShare: () => ({ share: jest.fn(), busy: false }) }));
jest.mock('@/utils/listingShare', () => ({ buildListingShare: () => null }));
jest.mock('@/components/KidsStoryArt', () => ({ __esModule: true, default: () => null }));
jest.mock('@/components/ComicPage', () => ({ __esModule: true, default: () => null }));
jest.mock('@/components/ComicArt', () => ({ __esModule: true, default: () => null }));
jest.mock('@/components/ComicLanguageNotice', () => ({ __esModule: true, default: () => null }));
jest.mock('@/components/KathaSectionPage', () => ({ __esModule: true, default: () => null }));
jest.mock('@/components/BackgroundLayer', () => ({ __esModule: true, default: () => null }));
jest.mock('@/components/AutoSlideButton', () => ({ __esModule: true, default: () => null }));
jest.mock('@/components/readAloud/ReadAloudButton', () => ({ __esModule: true, default: () => null }));
jest.mock('@/components/ShareButton', () => ({ __esModule: true, default: () => null }));
jest.mock('@/screens/_useAutoSlide', () => {
  const control = { visible: false, playing: false, toggle: jest.fn(), stop: jest.fn(), cycleSpeed: jest.fn(), Cell: undefined };
  return {
    useAutoSlide: () => control,
    useReaderPlayback: () => ({ readAloud: { stop: jest.fn() }, autoSlide: control }),
  };
});

const KEY = '@vedansh/reading-progress';
const ACTIVITY_KEY = '@vedansh/user-activity';
const stored = async () => JSON.parse((await AsyncStorage.getItem(KEY)) ?? '{}');
const flush = () => act(async () => { await Promise.resolve(); await Promise.resolve(); });
const trees: TestRenderer.ReactTestRenderer[] = [];
function wrap(node: React.ReactNode, provider = true) {
  const inner = <SafeAreaInsetsContext.Provider value={{ top: 0, bottom: 0, left: 0, right: 0 }}>
    <GitaLanguageProvider initialLang="en"><ThemeProvider>{node}</ThemeProvider></GitaLanguageProvider>
  </SafeAreaInsetsContext.Provider>;
  return provider ? <ReadingProgressProvider>{inner}</ReadingProgressProvider> : inner;
}
async function render(node: React.ReactNode, { provider = true } = {}) {
  let tree!: TestRenderer.ReactTestRenderer;
  await act(async () => { tree = TestRenderer.create(wrap(node, provider)); });
  await flush();
  trees.push(tree);
  return tree;
}
beforeEach(async () => { await AsyncStorage.clear(); jest.clearAllMocks(); });
afterEach(() => { act(() => trees.splice(0).forEach(tree => tree.unmount())); jest.restoreAllMocks(); });

// ── The hook ────────────────────────────────────────────────────────────────

type ProbeProps = { sourceId?: string; index: number; pageCount: number; skip?: boolean; openKey?: string };
let probe: ReturnType<typeof useStoryResume>;
const onResume = jest.fn();
function Probe({ sourceId = 'kids-story:test', index, pageCount, skip, openKey = 'visit' }: ProbeProps) {
  probe = useStoryResume({ openKey, sourceId, index, pageCount, skip, onResume });
  return null;
}
const setItems = () => (AsyncStorage.setItem as jest.Mock).mock.calls.filter(call => call[0] === KEY);

describe('useStoryResume', () => {
  test('opening a story writes nothing; turning a page saves it under the story id without a read-activity entry', async () => {
    const tree = await render(<Probe index={0} pageCount={8} />);
    expect(probe.ask).toBeNull();
    expect(setItems()).toHaveLength(0);
    await act(async () => { tree.update(wrap(<Probe index={3} pageCount={8} />)); });
    await flush();
    const map = await stored();
    expect(Object.keys(map)).toEqual(['kids-story:test']);
    expect(map['kids-story:test']).toMatchObject({ sourceId: 'kids-story:test', verseIndex: 3 });
    expect(Object.keys(map['kids-story:test']).sort()).toEqual(['sourceId', 'updatedAt', 'verseIndex']);
    expect(await AsyncStorage.getItem(ACTIVITY_KEY)).toBeNull();
  });

  test('reopening asks; Resume jumps to the saved page and keeps it', async () => {
    await AsyncStorage.setItem(KEY, JSON.stringify({ 'kids-story:test': { sourceId: 'kids-story:test', verseIndex: 4, updatedAt: 100 } }));
    await render(<Probe index={0} pageCount={8} />);
    expect(probe.ask).toBe(4);
    expect(setItems()).toHaveLength(1); // the fixture only
    act(() => probe.resume());
    expect(onResume).toHaveBeenCalledWith(4);
    expect(probe.ask).toBeNull();
    expect((await stored())['kids-story:test'].verseIndex).toBe(4);
  });

  test('Start over clears only this story; dismissing keeps the saved page', async () => {
    const other = { sourceId: 'bhagavad-gita', chapter: 2, verseIndex: 46, updatedAt: 90 };
    const seed = { 'kids-story:test': { sourceId: 'kids-story:test', verseIndex: 4, updatedAt: 100 }, 'bhagavad-gita::2': other };
    await AsyncStorage.setItem(KEY, JSON.stringify(seed));
    await render(<Probe index={0} pageCount={8} />);
    act(() => probe.dismiss());
    expect(probe.ask).toBeNull();
    expect(await stored()).toEqual(seed);
    act(() => trees.splice(0).forEach(tree => tree.unmount()));

    await render(<Probe index={0} pageCount={8} />);
    expect(probe.ask).toBe(4);
    act(() => probe.startOver());
    await flush();
    expect(onResume).not.toHaveBeenCalled();
    expect(await stored()).toEqual({ 'bhagavad-gita::2': other });
  });

  test.each([
    ['an explicit page was asked for', { verseIndex: 4 }, { skip: true }],
    ['the story was finished', { verseIndex: 7 }, {}],
    ['the saved page is the first', { verseIndex: 0 }, {}],
    ['the saved page is beyond the story (an older, longer edition)', { verseIndex: 40 }, {}],
    ['the saved page is not an integer', { verseIndex: 2.5 }, {}],
    ['the saved page is negative', { verseIndex: -3 }, {}],
  ])('does not ask when %s, and opens safely', async (_name, entry, props) => {
    const seed = { 'kids-story:test': { sourceId: 'kids-story:test', updatedAt: 100, ...entry } };
    await AsyncStorage.setItem(KEY, JSON.stringify(seed));
    await render(<Probe index={0} pageCount={8} {...props} />);
    expect(probe.ask).toBeNull();
    expect(onResume).not.toHaveBeenCalled();
    expect(setItems()).toHaveLength(1);
  });

  test('nothing is written while the saved map is unread or after its read failed', async () => {
    const raw = '{not json';
    await AsyncStorage.setItem(KEY, raw);
    const tree = await render(<Probe index={0} pageCount={8} />);
    await act(async () => { tree.update(wrap(<Probe index={5} pageCount={8} />)); });
    await flush();
    expect(probe.ask).toBeNull();
    expect(await AsyncStorage.getItem(KEY)).toBe(raw);
    expect(setItems()).toHaveLength(1);
  });

  test('existing library positions load unchanged beside a story position', async () => {
    const seed = {
      'bhagavad-gita::2': { sourceId: 'bhagavad-gita', chapter: 2, verseIndex: 46, updatedAt: 90 },
      'hanuman-chalisa': { sourceId: 'hanuman-chalisa', verseIndex: 12, updatedAt: 80 },
    };
    await AsyncStorage.setItem(KEY, JSON.stringify(seed));
    const tree = await render(<Probe index={0} pageCount={8} />);
    await act(async () => { tree.update(wrap(<Probe index={2} pageCount={8} />)); });
    await flush();
    const map = await stored();
    expect(map['bhagavad-gita::2']).toEqual(seed['bhagavad-gita::2']);
    expect(map['hanuman-chalisa']).toEqual(seed['hanuman-chalisa']);
    // …and a map holding story entries reads back through the provider's validation.
    act(() => trees.splice(0).forEach(t => t.unmount()));
    let state!: ReturnType<typeof useReadingProgress>;
    function Reader() { state = useReadingProgress(); return null; }
    await render(<Reader />);
    expect(state.loadState).toBe('ready');
    expect(state.getChapterProgress('kids-story:test')?.verseIndex).toBe(2);
    expect(state.getProgress('bhagavad-gita')?.verseIndex).toBe(46);
  });

  test('a route re-targeted in place is a new visit', async () => {
    await AsyncStorage.setItem(KEY, JSON.stringify({
      'kids-story:b': { sourceId: 'kids-story:b', verseIndex: 2, updatedAt: 100 },
    }));
    const tree = await render(<Probe sourceId="kids-story:a" openKey="a" index={0} pageCount={5} />);
    expect(probe.ask).toBeNull();
    await act(async () => { tree.update(wrap(<Probe sourceId="kids-story:b" openKey="b" index={0} pageCount={5} />)); });
    await flush();
    expect(probe.ask).toBe(2);
    expect((await stored())['kids-story:a']).toBeUndefined();
  });

  test('without a provider (default context) it neither asks nor throws', async () => {
    await render(<Probe index={3} pageCount={8} />, { provider: false });
    expect(probe.ask).toBeNull();
    expect(setItems()).toHaveLength(0);
  });
});

// ── The three readers ───────────────────────────────────────────────────────

const navigation = { goBack: jest.fn(), navigate: jest.fn(), replace: jest.fn() } as never;
const pager = (tree: TestRenderer.ReactTestRenderer) => tree.root.findByType(FlatList);
const sheet = (tree: TestRenderer.ReactTestRenderer) => tree.root.findAllByType(ResumeReadingSheet);
const counter = (tree: TestRenderer.ReactTestRenderer, testID: string) =>
  tree.root.findAll(node => node.props.testID === testID && typeof node.props.accessibilityLabel === 'string')[0]?.props.accessibilityLabel
    ?? tree.root.findAll(node => node.props.testID === testID)[0];

describe('Kids story reader', () => {
  const story = getKidsStory('krishna-janma')!;
  const id = kidsStoryProgressId(story.id);
  const route = (pageId?: string) => ({ key: 'k', name: 'KidsStoryReader', params: { storyId: story.id, pageId } }) as never;

  test('saves the page turned to, then reopens with Resume / Start over', async () => {
    const first = await render(<KidsStoryReaderScreen navigation={navigation} route={route()} />);
    expect(sheet(first)).toHaveLength(0);
    const width = 750; // the jest preset's window width
    act(() => pager(first).props.onMomentumScrollEnd({ nativeEvent: { contentOffset: { x: width * 2 } } }));
    await flush();
    expect((await stored())[id]).toMatchObject({ sourceId: id, verseIndex: 2 });
    act(() => trees.splice(0).forEach(tree => tree.unmount()));

    const second = await render(<KidsStoryReaderScreen navigation={navigation} route={route()} />);
    const ask = sheet(second)[0];
    expect(ask.props).toMatchObject({ visible: true, titleEn: story.title.en, locationEn: `Page 3 of ${story.pages.length}` });
    act(() => ask.props.onResume());
    await flush();
    expect(sheet(second)).toHaveLength(0);
    expect(counter(second, 'story-progress')).toBe(`3 / ${story.pages.length}`);

    act(() => trees.splice(0).forEach(tree => tree.unmount()));
    const third = await render(<KidsStoryReaderScreen navigation={navigation} route={route()} />);
    act(() => sheet(third)[0].props.onStartOver());
    await flush();
    expect(counter(third, 'story-progress')).toBe(`1 / ${story.pages.length}`);
    expect((await stored())[id]).toBeUndefined();
  });

  test('a shared-page link keeps its page, and a saved page beyond the story opens at the start', async () => {
    await AsyncStorage.setItem(KEY, JSON.stringify({ [id]: { sourceId: id, verseIndex: 2, updatedAt: 100 } }));
    const linked = await render(<KidsStoryReaderScreen navigation={navigation} route={route(story.pages[1].id)} />);
    expect(sheet(linked)).toHaveLength(0);
    expect(counter(linked, 'story-progress')).toBe(`2 / ${story.pages.length}`);
    act(() => trees.splice(0).forEach(tree => tree.unmount()));

    await AsyncStorage.setItem(KEY, JSON.stringify({ [id]: { sourceId: id, verseIndex: 999, updatedAt: 100 } }));
    const stale = await render(<KidsStoryReaderScreen navigation={navigation} route={route()} />);
    expect(sheet(stale)).toHaveLength(0);
    expect(counter(stale, 'story-progress')).toBe(`1 / ${story.pages.length}`);
  });

  test('the shelf card shows the story’s progress', async () => {
    const shelf = storiesForDeity('krishna');
    await AsyncStorage.setItem(KEY, JSON.stringify({ [id]: { sourceId: id, verseIndex: 1, updatedAt: 100 } }));
    const tree = await render(<KidsStoryDeityScreen navigation={navigation} route={{ key: 'd', name: 'KidsStoryDeity', params: { deityId: 'krishna' } } as never} />);
    const cards = tree.root.findAllByType(ListingCard);
    const card = cards.find(c => c.props.testID === `kids-story-${story.id}`)!;
    expect(card.props.progress).toBeCloseTo(2 / story.pages.length);
    const untouched = cards.filter(c => c.props.testID !== `kids-story-${story.id}`);
    expect(untouched).toHaveLength(shelf.length - 1);
    for (const c of untouched) expect(c.props.progress).toBeUndefined();
  });
});

describe('Ramayan comic reader', () => {
  const comicId = 'balakanda-v1';
  const book = getComicBook(comicId)!;
  const spans = comicEpisodeSpans(book);
  const span = spans.find(s => s.count >= 3)!;
  const next = spans[spans.indexOf(span) + 1];
  const id = comicEpisodeProgressId(comicId, span.episodeId);
  const route = (params: object) => ({ key: 'c', name: 'ComicReader', params: { comicId, ...params } }) as never;
  const swipeTo = (tree: TestRenderer.ReactTestRenderer, page: number) =>
    act(() => pager(tree).props.onMomentumScrollEnd({ nativeEvent: { contentOffset: { x: 750 * page } } }));

  test('remembers the page per episode and offers to resume when the episode is reopened', async () => {
    const first = await render(<ComicReaderScreen navigation={navigation} route={route({ episodeId: span.episodeId })} />);
    expect(sheet(first)).toHaveLength(0);
    swipeTo(first, span.start + 1);
    await flush();
    expect((await stored())[id]).toMatchObject({ sourceId: id, verseIndex: 1 });
    // Swiping on into the next episode saves under that episode, at its first page.
    if (next) {
      swipeTo(first, next.start);
      await flush();
      const map = await stored();
      expect(map[comicEpisodeProgressId(comicId, next.episodeId)]).toMatchObject({ verseIndex: 0 });
      expect(map[id].verseIndex).toBe(1);
    }
    act(() => trees.splice(0).forEach(tree => tree.unmount()));

    const second = await render(<ComicReaderScreen navigation={navigation} route={route({ episodeId: span.episodeId })} />);
    const ask = sheet(second)[0];
    expect(ask.props).toMatchObject({ locationEn: `Page 2 of ${span.count}`, titleEn: book.episodes.find(e => e.id === span.episodeId)!.en.title });
    act(() => ask.props.onResume());
    await flush();
    expect(counter(second, 'comic-progress')).toBe(`${span.start + 2} / ${book.pages.length}`);
  });

  test('a panel link keeps its panel; the episode card shows progress', async () => {
    await AsyncStorage.setItem(KEY, JSON.stringify({ [id]: { sourceId: id, verseIndex: 1, updatedAt: 100 } }));
    const panelId = book.episodes.find(e => e.id === span.episodeId)!.panels[0].id;
    const linked = await render(<ComicReaderScreen navigation={navigation} route={route({ panelId })} />);
    expect(sheet(linked)).toHaveLength(0);
    act(() => trees.splice(0).forEach(tree => tree.unmount()));

    const shelf = await render(<ComicChaptersScreen navigation={navigation} route={{ key: 's', name: 'ComicChapters', params: { comicId } } as never} />);
    const cards = shelf.root.findAllByType(ListingCard);
    const card = cards.find(c => c.props.testID === `comic-episode-${span.episodeId}`);
    if (card) expect(card.props.progress).toBeCloseTo(2 / span.count);
    for (const c of cards.filter(c => c.props.testID !== `comic-episode-${span.episodeId}`)) expect(c.props.progress).toBeUndefined();
  });
});

describe('Vrat katha reader', () => {
  const kathaId = 'satyanarayana-vrat-katha';
  const katha = getKathaContent(kathaId)!;
  const id = kathaProgressId(kathaId);
  const route = { key: 'v', name: 'VratKathaReader', params: { kathaId } } as never;

  test('saves the part scrolled to and reopens with Resume / Start over', async () => {
    expect(katha.sections.length).toBeGreaterThan(2);
    const first = await render(<VratKathaReaderScreen navigation={navigation} route={route} />);
    expect(sheet(first)).toHaveLength(0);
    act(() => pager(first).props.onScroll({ nativeEvent: { contentOffset: { x: 750 } } }));
    await flush();
    expect((await stored())[id]).toMatchObject({ sourceId: id, verseIndex: 1 });
    act(() => trees.splice(0).forEach(tree => tree.unmount()));

    const second = await render(<VratKathaReaderScreen navigation={navigation} route={route} />);
    const ask = sheet(second)[0];
    expect(ask.props).toMatchObject({ titleEn: katha.titleEn, locationEn: `Part 2 of ${katha.sections.length}` });
    act(() => ask.props.onResume());
    await flush();
    expect(sheet(second)).toHaveLength(0);
    expect(counter(second, 'reader-page-counter')).toBe(`2 / ${katha.sections.length}`);
  });
});
