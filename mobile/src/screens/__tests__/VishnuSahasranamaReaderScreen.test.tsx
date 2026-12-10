import assert from 'node:assert/strict';
import React, * as mockReact from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { Text, View as mockView } from 'react-native';

const trees: TestRenderer.ReactTestRenderer[] = [];
function createReader(element: React.ReactElement) {
  const tree = TestRenderer.create(element); trees.push(tree); return tree;
}
afterEach(() => { act(() => { for (const tree of trees.splice(0)) tree.unmount(); }); });

jest.mock('expo-haptics', () => ({
  ImpactFeedbackStyle: { Light: 'Light', Medium: 'Medium' },
  impactAsync: jest.fn(() => Promise.resolve()),
}));

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(() => Promise.resolve(null)),
  setItem: jest.fn(() => Promise.resolve()),
}));

jest.mock('react-native-view-shot', () => ({
  captureRef: jest.fn(() => Promise.resolve(null)),
}));

jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(() => Promise.resolve(false)),
  shareAsync: jest.fn(() => Promise.resolve()),
}));

jest.mock('expo-linear-gradient', () => {
  return {
    LinearGradient: ({
      children,
      ...props
    }: React.PropsWithChildren<Record<string, unknown>>) =>
      mockReact.createElement(mockView, props, children),
  };
});

const getActualData = jest.requireActual<typeof import('@/data/vishnu-sahasranama')>('@/data/vishnu-sahasranama');
const { GitaLanguageProvider } = jest.requireActual<typeof import('@/data/gita/language')>(
  '@/data/gita/language'
);
const { ShareProvider } = jest.requireActual<typeof import('@/utils/shareVerse')>(
  '@/utils/shareVerse'
);
const VishnuSahasranamaReaderScreen = jest.requireActual<typeof import('../VishnuSahasranamaReaderScreen')>(
  '../VishnuSahasranamaReaderScreen'
).default;

type ReaderProps = React.ComponentProps<typeof VishnuSahasranamaReaderScreen>;

const source = getActualData.getVishnuSahasranamaChapter(1);
const firstVerse = source.verses[0];

const navigation = {} as ReaderProps['navigation'];
navigation.goBack = () => undefined;
navigation.navigate = (() => undefined) as ReaderProps['navigation']['navigate'];
navigation.replace = (() => undefined) as ReaderProps['navigation']['replace'];

const route = {
  key: 'VishnuSahasranamaReader-test',
  name: 'VishnuSahasranamaReader',
  params: { chapter: 1, initialIndex: 0 },
} as ReaderProps['route'];

test('renders the first Vishnu Sahasranama verse without throwing', () => {
  let tree: TestRenderer.ReactTestRenderer | undefined;

  act(() => {
    tree = createReader(
      <GitaLanguageProvider initialLang="hi">
        <ShareProvider>
          <VishnuSahasranamaReaderScreen navigation={navigation} route={route} />
        </ShareProvider>
      </GitaLanguageProvider>
    );
  });

  const renderedText = tree!
    .root.findAllByType(Text)
    .map((node) => node.props.children)
    .flat(Number.POSITIVE_INFINITY)
    .join(' ');

  assert.ok(renderedText.includes(firstVerse.sanskrit[0]));
});

describe.each([31,107,108])('full Vishnu unit %s', position => {
 test.each(['hi','en','gu','kn'] as const)('renders the restored page in %s', lang => {
  const payload=getActualData.getVishnuSahasranamaChapter(3);
  let tree: TestRenderer.ReactTestRenderer;
  act(()=>{tree=createReader(<GitaLanguageProvider initialLang={lang}><ShareProvider>
   <VishnuSahasranamaReaderScreen navigation={navigation} route={{...route,params:{chapter:3,initialIndex:position}}}/>
  </ShareProvider></GitaLanguageProvider>);});
  const text=tree!.root.findAllByType(Text).map(node=>node.props.children).flat(Infinity).join(' ');
  const { contentByLang }=jest.requireActual<typeof import('@/utils/localize')>('@/utils/localize');
  expect(text).toContain(contentByLang(lang,payload.verses[position].meaningHi,payload.verses[position].meaningEn));
 });
});

describe('restored recitation and existing saved slots', () => {
  const cases = [
    [1, 0, 0], [1, 23, 23], [1, 26, 26],
    [4, 0, 0], [4, 17, 9], [4, 9, 10], [4, 11, 23], [4, 33, 33],
  ] as const;

  test.each(['hi', 'en', 'gu', 'kn'] as const)('opens the requested saved slot in %s', lang => {
    const { contentByLang } = jest.requireActual<typeof import('@/utils/localize')>('@/utils/localize');
    for (const [chapter, slot, readingPosition] of cases) {
      const payload = getActualData.getVishnuSahasranamaChapter(chapter);
      const expected = payload.verses[slot];
      expect(expected.number).toBe(readingPosition);
      let tree: TestRenderer.ReactTestRenderer;
      act(() => {
        tree = createReader(<GitaLanguageProvider initialLang={lang}><ShareProvider>
          <VishnuSahasranamaReaderScreen navigation={navigation} route={{ ...route, params: { chapter, initialIndex: slot } }}/>
        </ShareProvider></GitaLanguageProvider>);
      });
      const page = tree!.root.findAllByType(Text).flatMap(node => node.props.children).flat(Infinity).join(' ');
      expect(page).toContain(contentByLang(lang, expected.meaningHi, expected.meaningEn));
    }
  });

  test('old slots retain their IDs and each printed closing verse has one position', () => {
    const verses = getActualData.getVishnuSahasranamaChapter(4).verses;
    expect(verses.map(v => v.id)).toEqual(verses.map((_, slot) => `vs-4-${slot}`));
    expect(verses.map(v => v.number).sort((a, b) => a - b)).toEqual(Array.from({ length: 34 }, (_, i) => i));
    expect(verses[9].sanskrit[0]).toContain('वासुदेवाश्रयो');
    expect(verses[11].sanskrit[1]).toContain('पद्मपत्रविशालाक्ष');
    expect(verses[17].sanskrit[0]).toContain('दुर्गाण्यतितरत्याशु');
    expect(verses[33].sanskrit.at(-1)).toContain('ॐ तत् सत्');
  });
});
