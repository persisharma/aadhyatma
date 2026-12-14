import assert from 'node:assert/strict';
import React, * as mockReact from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { FlatList, Text, View as mockView } from 'react-native';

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

const getActualData = jest.requireActual<typeof import('@/data/ramcharitmanas')>('@/data/ramcharitmanas');
const { GitaLanguageProvider } = jest.requireActual<typeof import('@/data/gita/language')>(
  '@/data/gita/language'
);
const { ShareProvider } = jest.requireActual<typeof import('@/utils/shareVerse')>(
  '@/utils/shareVerse'
);
const RamcharitmanasReaderScreen = jest.requireActual<typeof import('../RamcharitmanasReaderScreen')>(
  '../RamcharitmanasReaderScreen'
).default;

type ReaderProps = React.ComponentProps<typeof RamcharitmanasReaderScreen>;

const source = getActualData.getRamcharitmanasChapter(1);
const firstVerse = source.verses[0];

const navigation = {} as ReaderProps['navigation'];
navigation.goBack = () => undefined;
navigation.navigate = (() => undefined) as ReaderProps['navigation']['navigate'];
navigation.replace = (() => undefined) as ReaderProps['navigation']['replace'];

const route = {
  key: 'RamcharitmanasReader-test',
  name: 'RamcharitmanasReader',
  params: { chapter: 1, initialIndex: 0 },
} as ReaderProps['route'];

test('renders the first Ramcharitmanas verse without throwing', () => {
  let tree: TestRenderer.ReactTestRenderer | undefined;

  act(() => {
    tree = TestRenderer.create(
      <GitaLanguageProvider initialLang="hi">
        <ShareProvider>
          <RamcharitmanasReaderScreen navigation={navigation} route={route} />
        </ShareProvider>
      </GitaLanguageProvider>
    );
  });

  const renderedText = tree!
    .root.findAllByType(Text)
    .map((node) => node.props.children)
    .flat(Number.POSITIVE_INFINITY)
    .join(' ');

  assert.ok(renderedText.includes(firstVerse.lines[0]));
});

test('reaches the final Uttar Kand shloka with its meaning and no next transition', () => {
  const last = getActualData.getRamcharitmanasChapter(109);
  const page = last.verses[last.verseCount - 1];
  const finalRoute = { ...route, params: { chapter: 109, initialIndex: last.verseCount - 1 } };
  let tree!: TestRenderer.ReactTestRenderer;
  act(() => {
    tree = TestRenderer.create(
      <GitaLanguageProvider initialLang="hi">
        <ShareProvider><RamcharitmanasReaderScreen navigation={navigation} route={finalRoute} /></ShareProvider>
      </GitaLanguageProvider>,
    );
  });
  const list = tree.root.findByType(FlatList);
  expect(list.props.data.at(-1)).toBe(page);
  expect(list.props.initialScrollIndex).toBe(last.verseCount);
  expect(list.props.data[0]).toMatchObject({ prevChapter: 108 });
  const rendered = tree.root.findAllByType(Text).flatMap(n => n.props.children).join(' ');
  expect(rendered).toContain(page.lines[0]);
  expect(rendered).toContain(page.meaningHi.slice(0, 24));
  act(() => tree.unmount());
});
