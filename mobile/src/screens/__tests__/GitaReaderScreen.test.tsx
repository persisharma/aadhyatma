import assert from 'node:assert/strict';
import { commentaryByLang, meaningByLang, verseLinesByLang } from '@/utils/localize';
import React, * as mockReact from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { Text, View as mockView } from 'react-native';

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

const { getGitaChapter } = jest.requireActual<typeof import('@/data/gita')>('@/data/gita');
const { GitaLanguageProvider } = jest.requireActual<typeof import('@/data/gita/language')>(
  '@/data/gita/language'
);
const { ShareProvider } = jest.requireActual<typeof import('@/utils/shareVerse')>(
  '@/utils/shareVerse'
);
const GitaReaderScreen = jest.requireActual<typeof import('../GitaReaderScreen')>(
  '../GitaReaderScreen'
).default;

type ReaderProps = React.ComponentProps<typeof GitaReaderScreen>;

const chapter = getGitaChapter(1);
const firstVerse = chapter.verses[0];

const navigation = {} as ReaderProps['navigation'];
navigation.goBack = () => undefined;
navigation.navigate = (() => undefined) as ReaderProps['navigation']['navigate'];
navigation.replace = (() => undefined) as ReaderProps['navigation']['replace'];

const route = {
  key: 'GitaReader-test',
  name: 'GitaReader',
  params: { chapter: 1, initialIndex: 0 },
} as ReaderProps['route'];

test.each(['hi', 'en', 'gu', 'kn'] as const)('renders Gita 1.1 with its meaning and commentary in %s', (lang) => {
  let tree: TestRenderer.ReactTestRenderer | undefined;

  act(() => {
    tree = TestRenderer.create(
      <GitaLanguageProvider initialLang={lang}>
        <ShareProvider>
          <GitaReaderScreen navigation={navigation} route={route} />
        </ShareProvider>
      </GitaLanguageProvider>
    );
  });

  const renderedText = tree!
    .root.findAllByType(Text)
    .map((node) => node.props.children)
    .flat(Number.POSITIVE_INFINITY)
    .join(' ');

  const verseLine = verseLinesByLang(lang, firstVerse.sanskrit, firstVerse.transliteration, '1.1')[0];
  const meaning = meaningByLang(lang, 'धृतराष्ट्र बोले - हे संजय! धर्मभूमि', firstVerse.meaningEn);
  const [commentary] = commentaryByLang(lang, ['कौरव और पाण्डव दोनों आ जाते हैं।'], firstVerse.commentaryEn);
  assert.ok(renderedText.includes(verseLine));
  assert.ok(renderedText.includes(meaning));
  assert.ok(renderedText.includes(commentary));
  assert.doesNotMatch(renderedText, /\(टिप्पणी प0 \d+(?:\.\d+)?\)/);
  act(() => tree!.unmount());
});

test('continuous reading and focus retain the visible verse when returning to pages',async()=>{
 let tree!:TestRenderer.ReactTestRenderer;
 await act(async()=>{tree=TestRenderer.create(<GitaLanguageProvider initialLang="en"><ShareProvider><GitaReaderScreen navigation={navigation} route={route}/></ShareProvider></GitaLanguageProvider>)});
 const press=(id:string)=>act(()=>tree.root.findByProps({testID:id}).props.onPress());
 const mode=(index:number)=>act(()=>tree.root.findAll(n=>n.props.items?.[0]==='Paged'&&typeof n.props.choose==='function')[0].props.choose(index));
 press('reading-options');
 mode(1);
 press('reader-focus');
 const list=tree.root.findByProps({testID:'continuous-verses'});
 act(()=>list.props.onViewableItemsChanged({viewableItems:[{index:3}]}));
 press('exit-focus');
 expect(tree.root.findByProps({testID:'gita-jump-trigger'}).props.current).toBe(4);
 press('reading-options');
 mode(0);
 press('reader-focus');
 press('exit-focus');
 expect(tree.root.findByProps({testID:'gita-jump-trigger'}).props.current).toBe(4);
 act(()=>tree.unmount());
});
