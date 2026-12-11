import React from 'react';
import { TextInput } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { ShareProvider } from '@/utils/shareVerse';
import type { Lang } from '@/data/gita/language';

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: { getItem: jest.fn(async () => null), setItem: jest.fn(async () => undefined) },
}));
jest.mock('expo-linear-gradient', () => ({ LinearGradient: ({ children }: React.PropsWithChildren) => children }));
jest.mock('react-native-safe-area-context', () => {
  const { View } = jest.requireActual('react-native');
  return { SafeAreaView: View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});
jest.mock('@/ask/useAsk', () => ({
  useAsk: () => ({ ready: false, ask: () => null, looksLikeQuestion: () => false, examples: [] }),
}));
jest.mock('@/contexts/NewContentContext', () => ({
  useNewContent: () => ({ isNew: () => false, hasNewInCategory: () => false, markSeen: () => {} }),
}));
jest.mock('@/components/LanguagePickerSheet', () => {
  const { View } = jest.requireActual('react-native');
  return { __esModule: true, default: (props: object) => <View testID="language-sheet" {...props} /> };
});
jest.mock('@/components/ReadingSizePickerSheet', () => {
  const { View } = jest.requireActual('react-native');
  return { __esModule: true, default: (props: object) => <View testID="reading-size-sheet" {...props} /> };
});
let mockIndex: unknown = null;
jest.mock('../_useSearchIndex', () => ({ useSearchIndex: () => mockIndex }));

const { GitaLanguageProvider } = jest.requireActual<typeof import('@/data/gita/language')>('@/data/gita/language');
const SearchScreen = jest.requireActual<typeof import('../SearchScreen')>('../SearchScreen').default;
const { EMPTY_SEARCH_INDEX, getSearchIndex } = jest.requireActual<typeof import('@/data/searchIndex')>('@/data/searchIndex');

async function searchFor(query: string, lang: Lang = 'en') {
  const tabs = { navigate: jest.fn() };
  const navigation = { navigate: jest.fn(), push: jest.fn(), goBack: jest.fn(), setParams: jest.fn(), getParent: () => tabs };
  let tree!: TestRenderer.ReactTestRenderer;
  await act(async () => {
    tree = TestRenderer.create(
      <GitaLanguageProvider initialLang={lang}><ShareProvider>
        <SearchScreen navigation={navigation as any} route={{ key: 'Search', name: 'Search', params: {} } as any} />
      </ShareProvider></GitaLanguageProvider>
    );
  });
  await act(async () => { tree.root.findByType(TextInput).props.onChangeText(query); });
  return { tree, navigation, tabs };
}
const doorRow = (tree: TestRenderer.ReactTestRenderer, id: string) =>
  tree.root.findAll((n) => n.props.testID === `feature-door-${id}` && typeof n.props.onPress === 'function')[0];
const text = (t: TestRenderer.ReactTestRenderer) =>
  t.root.findAll((n) => (n.type as unknown) === 'Text')
    .flatMap((n) => n.children.filter((c): c is string => typeof c === 'string')).join(' | ');

let tree: TestRenderer.ReactTestRenderer | undefined;
afterEach(async () => { await act(async () => { tree?.unmount(); }); tree = undefined; });

it.each([
  ['guna milan', 'guna-milan', 'PanchangTab', { screen: 'GunaMilan', params: undefined, initial: false }],
  ['namkaran', 'namkaran', 'PanchangTab', { screen: 'Namkaran', params: undefined, initial: false }],
  ['alarm', 'japam-alarms', 'MoreTab', { screen: 'JapamAlarms', params: undefined, initial: false }],
  ['reminder', 'reminders', 'MoreTab', { screen: 'Reminders', params: undefined, initial: false }],
  ['widget', 'widgets', 'MoreTab', { screen: 'WidgetGallery', params: undefined, initial: false }],
] as const)('typing "%s" shows a door that opens the tool with its stack root kept', async (query, id, tab, target) => {
  // No index yet: doors come from the registry, not the verse index.
  mockIndex = null;
  const r = await searchFor(query);
  tree = r.tree;
  const row = doorRow(r.tree, id);
  expect(row).toBeTruthy();
  expect(r.tree.root.findAllByProps({ testID: 'search-preparing' })).toHaveLength(0);
  await act(async () => { row.props.onPress(); });
  expect(r.tabs.navigate).toHaveBeenCalledWith(tab, target);
  expect(r.navigation.navigate).not.toHaveBeenCalled();
});

it.each(['Rashifal', 'राशिफल'])('typing "%s" opens Daily Rashifal in place on the Home stack, so Back returns to Search', async (query) => {
  mockIndex = null;
  const r = await searchFor(query);
  tree = r.tree;
  await act(async () => { doorRow(r.tree, 'rashifal').props.onPress(); });
  expect(r.navigation.navigate).toHaveBeenCalledWith('Rashifal', undefined);
  expect(r.tabs.navigate).not.toHaveBeenCalled();
});

it('a settings door for language and reading size opens its sheet in place', async () => {
  mockIndex = EMPTY_SEARCH_INDEX;
  const r = await searchFor('language');
  tree = r.tree;
  expect(text(r.tree)).not.toContain('No matches found');
  await act(async () => { doorRow(r.tree, 'language').props.onPress(); });
  await act(async () => {});
  expect(r.tree.root.findAllByProps({ testID: 'language-sheet' }).length).toBeGreaterThan(0);
  await act(async () => { r.tree.root.findAllByProps({ testID: 'language-sheet' })[0].props.onClose(); });
  expect(r.tree.root.findAllByProps({ testID: 'language-sheet' })).toHaveLength(0);
  await act(async () => { r.tree.root.findByType(TextInput).props.onChangeText('reading size'); });
  await act(async () => { doorRow(r.tree, 'reading-size').props.onPress(); });
  await act(async () => {});
  expect(r.tree.root.findAllByProps({ testID: 'reading-size-sheet' }).length).toBeGreaterThan(0);
  expect(r.tabs.navigate).not.toHaveBeenCalled();
});

it('door labels follow the reading language and the screen-reader label is localized', async () => {
  mockIndex = EMPTY_SEARCH_INDEX;
  const r = await searchFor('rashifal', 'hi');
  tree = r.tree;
  expect(doorRow(r.tree, 'rashifal').props.accessibilityLabel).toBe('खोलें राशिफल');
  expect(text(r.tree)).toContain('सुविधाएँ');
});

it('a query with no door still shows the ordinary zero state', async () => {
  mockIndex = EMPTY_SEARCH_INDEX;
  const r = await searchFor('zzzqqq');
  tree = r.tree;
  expect(r.tree.root.findAllByProps({ testID: 'search-feature-doors' })).toHaveLength(0);
  expect(text(r.tree)).toContain('No matches found');
});

it('a deity hit opens the same full page browsing opens', async () => {
  mockIndex = getSearchIndex();
  const r = await searchFor('Hanuman');
  tree = r.tree;
  const row = r.tree.root.findAll((n) =>
    typeof n.props.onPress === 'function' && n.props.accessibilityRole === 'button' &&
    /^Open (Lord |Shri |Śrī )?Hanum/.test(n.props.accessibilityLabel ?? '') &&
    n.findAll((c) => (c.type as unknown) === 'Text' && c.children.includes('Deity')).length > 0)[0];
  expect(row).toBeTruthy();
  await act(async () => { row.props.onPress(); });
  expect(r.navigation.navigate).toHaveBeenCalledWith('DeityDetail', { deityId: 'hanuman' });
}, 60000);
