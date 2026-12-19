import React from 'react';
import { ShareProvider } from '@/utils/shareVerse';
import { getGitaChapter } from '@/data/gita';
import type { Lang } from '@/data/gita/language';
import { verseLinesByLang } from '@/utils/localize';
import { TextInput } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';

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
let mockIndex: unknown = null;
jest.mock('../_useSearchIndex', () => ({ useSearchIndex: () => mockIndex }));

const { GitaLanguageProvider } = jest.requireActual<typeof import('@/data/gita/language')>(
  '@/data/gita/language'
);
const SearchScreen = jest.requireActual<typeof import('../SearchScreen')>('../SearchScreen').default;
const { EMPTY_SEARCH_INDEX, getSearchIndex } = jest.requireActual<typeof import('@/data/searchIndex')>('@/data/searchIndex');

async function searchFor(query: string, lang: Lang = 'en') {
  const tabs = { navigate: jest.fn() };
  const navigation = { getParent: () => tabs, navigate: jest.fn(), push: jest.fn(), goBack: jest.fn(), setParams: jest.fn() };
  let tree!: TestRenderer.ReactTestRenderer;
  await act(async () => {
    tree = TestRenderer.create(
      <GitaLanguageProvider initialLang={lang}><ShareProvider>
        <SearchScreen navigation={navigation as any} route={{ key: 'Search', name: 'Search', params: {} } as any} />
      </ShareProvider></GitaLanguageProvider>
    );
  });
  await act(async () => {
    tree.root.findByType(TextInput).props.onChangeText(query);
  });
  return { tree, navigation, tabs };
}

// Every string rendered inside a <Text>, joined — the tree itself has circular props.
const text = (t: TestRenderer.ReactTestRenderer) =>
  t.root
    // Host <Text> nodes: their children are the actual strings.
    .findAll((n) => (n.type as unknown) === 'Text')
    .flatMap((n) => n.children.filter((c): c is string => typeof c === 'string'))
    .join(' | ');

it('while the index is still building, a query shows "preparing" — never "no matches"', async () => {
  mockIndex = null;
  const { tree } = await searchFor('hanuman');
  expect(tree.root.findAllByProps({ testID: 'search-preparing' }).length).toBeGreaterThan(0);
  expect(text(tree)).not.toContain('No matches found');
  expect(tree.root.findAll(node => /^Open .*Hanum/i.test(node.props.accessibilityLabel ?? '')).length)
    .toBeGreaterThan(0);
  await act(async () => { tree.unmount(); });
});

it.each([
  ['gu', 'કબીરના ભક્તિભર્યા દોહા', '4 પસંદ કરેલા દોહા · ભક્તિ અને સુવિચાર'],
  ['kn', 'ಕಬೀರರ ಭಕ್ತಿಯ ದೋಹಾಗಳು', '4 ಆಯ್ದ ದೋಹಾಗಳು · ಭಕ್ತಿ ಮತ್ತು ಚಿಂತನೆ'],
  ['mr', 'कबीरांचे भक्तिपर दोहे', '4 निवडक दोहे · भक्ती आणि सुविचार'],
  ['te', 'కబీరు భక్తి దోహాలు', '4 ఎంపిక చేసిన దోహాలు · భక్తి, సువిచారాలు'],
] as const)('finds and displays the library title and subtitle in %s before verses arrive', async (lang, title, subtitle) => {
  mockIndex = null;
  const { tree } = await searchFor(title, lang);
  try {
    expect(text(tree)).toContain(title);
    expect(text(tree)).toContain(subtitle);
    expect(text(tree)).not.toContain('4 चयनित दोहे');
    expect(tree.root.findAll(node =>
      node.props.accessibilityLabel === title && node.props.accessibilityHint === subtitle &&
      typeof node.props.onPress === 'function').length).toBeGreaterThan(0);
    await act(async () => tree.root.findByType(TextInput).props.onChangeText(subtitle));
    expect(text(tree)).toContain(title);
    expect(text(tree)).toContain(subtitle);
  } finally {
    await act(async () => tree.unmount());
  }
});

it('partial results do not show an empty library for an unmatched query', async () => {
  mockIndex = { ...EMPTY_SEARCH_INDEX, partial: true };
  const { tree } = await searchFor('zzzqqq');
  expect(tree.root.findAllByProps({ testID: 'search-preparing' }).length).toBeGreaterThan(0);
  expect(text(tree)).not.toContain('No matches found');
  await act(async () => { tree.unmount(); });
});

it('once the index is ready, a query with no hits says "no matches" as before', async () => {
  mockIndex = EMPTY_SEARCH_INDEX;
  const { tree } = await searchFor('zzzqqq');
  expect(tree.root.findAllByProps({ testID: 'search-preparing' })).toHaveLength(0);
  expect(text(tree)).toContain('No matches found');
});

// Chapter, verse, displayed line (zero based). Includes lines following speaker introductions,
// interior and closing lines, plus both destinations for a repeated line.
const readerFixtures = [
  [2, 1, 1], [1, 1, 1], [2, 47, 0], [3, 35, 0], [4, 7, 1],
  [5, 10, 0], [6, 5, 1], [7, 7, 0], [8, 5, 1], [9, 34, 0],
  [10, 20, 0], [11, 32, 3], [12, 13, 1], [13, 2, 1], [14, 26, 0],
  [15, 1, 1], [16, 21, 1], [17, 3, 0], [18, 65, 0], [18, 78, 1],
] as const;

it.each(['hi', 'en', 'gu', 'kn'] as const)(
  'searches pasted %s reader lines and opens the matching pages',
  async lang => {
    mockIndex = getSearchIndex();
    const { tree, navigation } = await searchFor('', lang);
    try {
      for (const [i, [chapter, number, line]] of readerFixtures.entries()) {
        const verses = getGitaChapter(chapter).verses;
        const index = verses.findIndex(v => v.number === number);
        const verse = verses[index];
        const ref = verse.scriptureRef ?? `${chapter}.${number}`;
        const displayed = verseLinesByLang(lang, verse.sanskrit, verse.transliteration, ref)[line];
        const query = i % 4 === 3 ? `  ${displayed.replace(/[।॥.,]/gu, ' ')}!  ` : displayed;
        await act(async () => { tree.root.findByType(TextInput).props.onChangeText(query); });
        const rows = tree.root.findAllByProps({ accessibilityRole: 'button' }).filter(row =>
          typeof row.props.onPress === 'function' && /^Open /.test(row.props.accessibilityLabel ?? ''));
        const hit = rows.slice(0, 3).find(row =>
          row.props.accessibilityLabel === `Open Bhagavad Gītā Verse ${ref}`);
        expect({ ref, found: Boolean(hit) }).toEqual({ ref, found: true });
        navigation.navigate.mockClear();
        await act(async () => { hit!.props.onPress(); });
        expect(navigation.navigate).toHaveBeenCalledWith('GitaReader', { chapter, initialIndex: index });
      }
    } finally {
      await act(async () => { tree.unmount(); });
    }
  },
  60000
);

it('opens Somnath itself from each named temple result', async () => {
  mockIndex = getSearchIndex();
  const { tree, navigation } = await searchFor('Somnath');
  try {
    const rows = tree.root.findAll(node =>
      typeof node.props.onPress === 'function' &&
      node.props.accessibilityRole === 'button' &&
      /^Open .* Somnath$/.test(node.props.accessibilityLabel ?? '')
    );
    const byLabel = new Map(rows.map(row => [row.props.accessibilityLabel, row]));
    expect([...byLabel.keys()].sort()).toEqual([
      'Open Dvādaśa Jyotirlinga Somnath',
      'Open Famous Theerths Somnath',
    ]);
    for (const row of byLabel.values()) {
      await act(async () => { row.props.onPress(); });
      expect(navigation.navigate).toHaveBeenLastCalledWith('TheerthDetail', { templeId: 'somnath' });
    }
    await act(async () => { tree.root.findByType(TextInput).props.onChangeText('Jyotirlinga'); });
    const collection = tree.root.findAllByProps({ accessibilityLabel: 'Open Dvādaśa Jyotirlinga' })
      .find(node => typeof node.props.onPress === 'function');
    expect(collection).toBeDefined();
    await act(async () => { collection!.props.onPress(); });
    expect(navigation.navigate).toHaveBeenLastCalledWith('TheerthMap', { group: 'jyotirlinga' });
  } finally {
    await act(async () => { tree.unmount(); });
  }
});

it.each([
  ['bookmarks', 'Saved verses', 'Wishlist'],
  ['dincharya', 'My routines', 'RoutineList'],
  ['sankalpa', 'Sankalp', 'SadhanaPrograms'],
])('opens an existing tool for %s before the verse index is ready', async (query, title, target) => {
  mockIndex = { ...EMPTY_SEARCH_INDEX, partial: true };
  const { tree, navigation } = await searchFor(query);
  const button = tree.root.findAll(n => n.props.accessibilityLabel === 'Open ' + title && n.props.onPress)[0];
  act(() => button.props.onPress());
  expect(navigation.navigate).toHaveBeenCalledWith(target);
  await act(async () => tree.unmount());
});

it.each([
  ['backup', 'Backup and restore', 'MoreTab', 'Backup'],
  ['reminders', 'Reminder centre', 'MoreTab', 'Reminders'],
  ['mere vrat', 'My Vrat', 'VratTab', 'MyVrat'],
])('opens %s in the correct tab', async (query, title, tab, screen) => {
  mockIndex = { ...EMPTY_SEARCH_INDEX, partial: true };
  const { tree, tabs } = await searchFor(query);
  try {
    const button = tree.root.findAll(n => n.props.accessibilityLabel === 'Open ' + title && n.props.onPress)[0];
    act(() => button.props.onPress());
    expect(tabs.navigate).toHaveBeenCalledWith(tab, expect.objectContaining({ screen, initial: false }));
  } finally {
    await act(async () => tree.unmount());
  }
});

it.each([
  ['gu', 'બીજો શબ્દ કે પાઠનું નામ લખીને શોધો.'],
  ['kn', 'ಬೇರೊಂದು ಪದ ಅಥವಾ ಪಾಠದ ಹೆಸರನ್ನು ಹುಡುಕಿ.'],
  ['mr', 'दुसरा शब्द किंवा पाठाचे नाव शोधून पाहा.'],
  ['te', 'మరో పదంతో లేదా పాఠం పేరుతో వెతకండి.'],
] as const)('invites another search in %s without requiring Devanagari', async (lang, hint) => {
  mockIndex = EMPTY_SEARCH_INDEX;
  const { tree } = await searchFor('zzzqqq', lang);
  try {
    expect(text(tree)).toContain(hint);
  } finally {
    await act(async () => tree.unmount());
  }
});
