import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
let mockLang = 'hi';
let mockLarge = false;
const mockScroll = jest.fn();
const mockShare = jest.fn();
jest.mock('react-native', () => {
  const React = require('react');
  return {
    Pressable: 'Pressable', ScrollView: 'ScrollView', Text: 'Text', View: 'View', Image: 'Image',
    StyleSheet: { create: (x: unknown) => x, absoluteFillObject: {} },
    Platform: { OS: 'ios', select: (options: Record<string, unknown>) => options.ios ?? options.default },
    useWindowDimensions: () => ({ width: 390, height: 844 }),
    FlatList: React.forwardRef(function MockList(props: any, ref: any) {
      React.useImperativeHandle(ref, () => ({ scrollToIndex: mockScroll }));
      return React.createElement('FlatList', props, props.ListHeaderComponent, props.data.map((item: any, index: number) =>
        React.createElement(React.Fragment, { key: props.keyExtractor(item) }, props.renderItem({ item, index }))));
    }),
  };
});
jest.mock('react-native-safe-area-context', () => ({ SafeAreaView: 'SafeAreaView' }));
jest.mock('expo-linear-gradient', () => ({ LinearGradient: 'LinearGradient' }));
jest.mock('@/components/ReaderHeader', () => ({ __esModule: true, default: (props: any) => {
  const React = require('react'); return React.createElement('ReaderHeader', props, props.right);
} }));
jest.mock('@/components/ShareButton', () => ({ __esModule: true, default: 'ShareButton' }));
jest.mock('@/components/ReaderPageCounter', () => ({ __esModule: true, default: 'ReaderPageCounter' }));
// Auto-slide is covered by its own hook/button; these suites replace react-native
// wholesale, so stub it like the other reader controls.
jest.mock('@/components/AutoSlideButton', () => ({ __esModule: true, default: 'AutoSlideButton' }));
jest.mock('@/screens/_useAutoSlide', () => ({
  useAutoSlide: () => ({ visible: false, playing: false, toggle: jest.fn(), stop: jest.fn(), cycleSpeed: jest.fn() }),
}));
jest.mock('@/utils/shareVerse', () => ({ useShare: () => ({ share: mockShare, busy: false }) }));
jest.mock('@/components/ReadingProgressBar', () => ({ __esModule: true, default: 'ReadingProgressBar' }));
jest.mock('@/components/LanguageToggle', () => ({ __esModule: true, default: 'LanguageToggle' }));
jest.mock('@/components/ComicPage', () => ({ __esModule: true, default: 'ComicPage' }));
jest.mock('@/components/ComicArt', () => ({ __esModule: true, default: 'ComicArt' }));
jest.mock('@/data/gita/language', () => ({ useGitaLanguage: () => ({ lang: mockLang }) }));
jest.mock('@/theme/ThemeContext', () => ({ useTheme: () => ({
  colors: {}, spacing: { readingGutter: 22, md: 12, sm: 8 }, radii: { lg: 18, sm: 10 }, elevation: { raised: {} },
  typography: { ...require('@/theme/typography').typography, meaning: { fontSize: mockLarge ? 23 : 20 } },
}) }));
const Screen = require('../ComicReaderScreen').default;
const Shelf = require('../ComicChaptersScreen').default;
const { getComicBook, comicPages, comicPageIndex } = require('@/data/comicBooks');
const book = getComicBook('balakanda-v1');
const trees: TestRenderer.ReactTestRenderer[] = [];
function mount(params: any = { comicId: 'balakanda-v1' }, Component = Screen) {
  const navigation = { goBack: jest.fn(), navigate: jest.fn() };
  const props = { navigation, route: { params } };
  let tree!: TestRenderer.ReactTestRenderer;
  act(() => { tree = TestRenderer.create(<Component {...props} />); });
  trees.push(tree);
  return { tree, props, navigation, find: (testID: string) => tree.root.findByProps({ testID }) };
}
afterEach(() => { trees.splice(0).forEach(tree => act(() => tree.unmount())); mockLang = 'hi'; mockLarge = false; });
test('29 native episode cards open the selected scene in the reader', () => {
  const { tree, find, navigation } = mount(undefined, Shelf);
  expect(find('comic-episodes').props.data).toHaveLength(29);
  act(() => tree.root.find(node => node.type === ('Pressable' as any) && node.props.testID === 'comic-episode-bk-06').props.onPress());
  expect(navigation.navigate).toHaveBeenCalledWith('ComicReader', { comicId: 'balakanda-v1', episodeId: 'bk-06' });
  expect(tree.root.findAllByType('WebView' as any)).toHaveLength(0);
});
test('each prasang card shows its curated key scene, filled into the shared listing thumb', () => {
  const { comicEpisodeCovers } = require('@/data/comicBooks/episodeCovers');
  const { tree, find } = mount(undefined, Shelf);
  const arts = tree.root.findAllByType('ComicArt' as any);
  expect(arts).toHaveLength(29);
  book.episodes.forEach((episode: any, index: number) => {
    const cover = comicEpisodeCovers[episode.id];
    expect(cover).toBeTruthy();
    expect(episode.panels.map((panel: any) => panel.id)).toContain(cover.panelId);
    expect(arts[index].props.panel.id).toBe(cover.panelId);
    expect(arts[index].props.fill).toBe(true);
  });
  const visible = tree.root.findAllByType('Text' as any).map(node => [].concat(node.props.children).join(''));
  expect(visible).toContain('प्रसंग 1');
  expect(visible).toContain(book.episodes[0].hi.title);
  expect(visible).not.toContain(book.episodes[0].en.title);
  expect(visible).toContain(`${book.episodes[0].panels.length} पृष्ठ`);
  expect(find('comic-episodes').props.ListHeaderComponent.props.children.startsWith('29 प्रसंग · ')).toBe(true);
});
test('the episode index sends all 29 titles to the listing share picker', () => {
  const { tree } = mount(undefined, Shelf);
  act(() => tree.root.findByType('ShareButton' as any).props.onPress());
  const content = mockShare.mock.calls.at(-1)?.[0];
  expect(content.scopes.flatMap((scope: any) => scope.prepared.en.pages)
    .flatMap((page: any) => page.blocks.filter((block: any) => block.kind === 'heading'))).toHaveLength(29);
});
test('62 grouped pages use swipe paging and unrestricted vertical scrolling without source/web controls', () => {
  const { tree, find } = mount();
  expect(find('comic-pager').props.data).toHaveLength(62);
  expect(find('comic-pager').props.horizontal).toBe(true);
  expect(find('comic-pager').props.pagingEnabled).toBe(true);
  expect(find('comic-native-reader').props.edges).toEqual(['top', 'left', 'right']);
  expect(tree.root.findAllByType('ComicPage' as any)).toHaveLength(62);
  expect(tree.root.findAllByType('WebView' as any)).toHaveLength(0);
  expect(tree.root.findAllByType('Pressable' as any)).toHaveLength(0);
});
test('swiping, language/size changes, rotation and route changes keep the intended scene', () => {
  const { tree, props, find } = mount({ comicId: 'balakanda-v1', panelId: 'bk-06-03' });
  const start = comicPageIndex(book, undefined, 'bk-06-03');
  expect(find('comic-progress').props.current).toBe(start + 1);
  act(() => find('comic-pager').props.onMomentumScrollEnd({ nativeEvent: { contentOffset: { x: (start + 1) * 390 } } }));
  for (const lang of ['en', 'gu', 'kn', 'hi']) {
    mockLang = lang; mockLarge = true;
    act(() => tree.update(<Screen {...props} />));
    expect(find('comic-progress').props.current).toBe(start + 2);
    expect(find('comic-pager').props.extraData.typography.meaning.fontSize).toBe(23);
  }
  const viewport = tree.root.findAllByType('View' as any).find(node => node.props.onLayout)!;
  act(() => viewport.props.onLayout({ nativeEvent: { layout: { width: 768 } } }));
  expect(find('comic-pager').props.initialScrollIndex).toBe(start + 1);
  expect(find('comic-pager').props.getItemLayout(null, 3).offset).toBe(2304);
  const next = { ...props, route: { params: { comicId: 'balakanda-v1', episodeId: 'bk-29' } } };
  act(() => tree.update(<Screen {...next} />));
  expect(find('comic-progress').props.current).toBe(comicPageIndex(book, 'bk-29') + 1);
});
test('unknown comic is handled and authored regional text preserves app language', () => {
  expect(mount({ comicId: 'missing' }).find('comic-reader-error')).toBeTruthy();
  mockLang = 'gu';
  const { tree, find } = mount();
  expect(tree.root.findAllByProps({testID:'comic-language-fallback'})).toHaveLength(0);
  expect(tree.root.findAllByType('ComicPage' as any).every(node => node.props.language === 'gu')).toBe(true);
  expect(mockLang).toBe('gu');
});
test('the counter jumps straight to a chosen page', () => {
  const { find } = mount({ comicId: 'balakanda-v1' });
  act(() => find('comic-progress').props.onJump(40));
  expect(find('comic-progress').props.current).toBe(40);
  expect(mockScroll).toHaveBeenLastCalledWith(expect.objectContaining({ index: 39 }));
});

test.each(['balakanda-v1', 'ayodhyakanda-v1'])('a deliberate jump stores a durable panel in %s', async comicId => {
  const storage = require('@react-native-async-storage/async-storage');
  await storage.clear();
  const { find } = mount({ comicId });
  const key = 'ramayana:reading-position:' + comicId;
  expect(await storage.getItem(key)).toBeNull();
  act(() => find('comic-progress').props.onJump(5));
  await act(async () => {});
  const page = comicPages(getComicBook(comicId))[4];
  expect(JSON.parse(await storage.getItem(key))).toEqual({ comicId, episodeId: page.episode.id, panelId: page.panel.id });
});

const storage = require('@react-native-async-storage/async-storage');
const comicId = 'balakanda-v1';
const positionKey = 'ramayana:reading-position:' + comicId;

test('Back and cold reopen resume the last swipe, while direct links and episode starts retain their targets', async () => {
  storage.clear();
  const reader = mount({ comicId });
  const pages = comicPages(book);
  for (const index of [2, 4, 6]) {
    act(() => {
      reader.find('comic-pager').props.onScrollBeginDrag();
      reader.find('comic-pager').props.onMomentumScrollEnd({ nativeEvent: { contentOffset: { x: index * 390 } } });
    });
  }
  act(() => reader.tree.root.findByType('ReaderHeader' as any).props.onBack());
  expect(reader.navigation.goBack).toHaveBeenCalled();
  const expected = { comicId, episodeId: pages[6].episode.id, panelId: pages[6].panel.id };
  const shelf = mount({ comicId }, Shelf);
  await act(async () => {});
  act(() => shelf.find('comic-resume').props.onPress());
  expect(shelf.navigation.navigate).toHaveBeenCalledWith('ComicReader', expected);
  expect(mount(expected).find('comic-progress').props.current).toBe(7);
  for (const params of [{ comicId, episodeId: 'bk-01' }, { comicId, panelId: pages[8].panel.id }]) {
    const linked = mount(params);
    expect(linked.find('comic-progress').props.current).toBe(comicPageIndex(book, params.episodeId, params.panelId) + 1);
    await act(async () => {});
    expect(JSON.parse(await storage.getItem(positionKey))).toEqual(expected);
  }
});

test.each(['missing', 'stale', 'unreadable'])('%s bookmark keeps the episode listing usable', async state => {
  await storage.clear();
  if (state === 'stale') await storage.setItem(positionKey, JSON.stringify({ comicId, episodeId: 'bk-01', panelId: 'retired' }));
  if (state === 'unreadable') storage.getItem.mockRejectedValueOnce(new Error('unavailable'));
  const shelf = mount({ comicId }, Shelf);
  await act(async () => {});
  expect(shelf.tree.root.findAllByProps({ testID: 'comic-resume' })).toHaveLength(0);
  expect(shelf.find('comic-episodes').props.data).toHaveLength(29);
});

test.each(['hi', 'en', 'gu', 'kn', 'mr', 'te'])('resume action renders in %s at each reading size', async lang => {
  mockLang = lang;
  const page = comicPages(book)[4];
  await storage.setItem(positionKey, JSON.stringify({ comicId, episodeId: page.episode.id, panelId: page.panel.id }));
  for (const large of [false, true]) {
    mockLarge = large;
    const shelf = mount({ comicId }, Shelf);
    await act(async () => {});
    const label = shelf.find('comic-resume').findByType('Text' as any);
    expect(label.props.children).toBe(({ hi: 'आगे पढ़ें', en: 'Resume reading', gu: 'આગળ વાંચો', kn: 'ಓದುವುದನ್ನು ಮುಂದುವರಿಸಿ', mr: 'पुढे वाचा', te: 'చదవడం కొనసాగించండి' } as Record<string,string>)[lang]);
    expect(label.props.numberOfLines).toBeUndefined();
  }
});

test('a failed Bala save preserves both books and a later jump saves the new Bala panel', async () => {
  await storage.clear();
  const otherId = 'ayodhyakanda-v1';
  const otherKey = 'ramayana:reading-position:' + otherId;
  const other = mount({ comicId: otherId });
  const bala = mount({ comicId });
  act(() => other.find('comic-progress').props.onJump(5));
  act(() => bala.find('comic-progress').props.onJump(3));
  await act(async () => {});
  const otherSaved = await storage.getItem(otherKey);
  const balaSaved = await storage.getItem(positionKey);
  expect(JSON.parse(otherSaved).comicId).toBe(otherId);
  expect(JSON.parse(balaSaved).panelId).toBe(comicPages(book)[2].panel.id);
  storage.setItem.mockRejectedValueOnce(new Error('temporarily unavailable'));
  act(() => bala.find('comic-progress').props.onJump(6));
  await act(async () => {});
  expect(await storage.getItem(positionKey)).toBe(balaSaved);
  expect(await storage.getItem(otherKey)).toBe(otherSaved);
  act(() => bala.find('comic-progress').props.onJump(7));
  await act(async () => {});
  const page = comicPages(book)[6];
  expect(JSON.parse(await storage.getItem(positionKey))).toEqual({ comicId, episodeId: page.episode.id, panelId: page.panel.id });
  expect(await storage.getItem(otherKey)).toBe(otherSaved);
});
