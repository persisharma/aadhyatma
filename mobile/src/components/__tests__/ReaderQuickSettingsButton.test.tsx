import React from 'react';
import { Modal, Text } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { ThemeProvider } from '@/theme/ThemeContext';
import { GitaLanguageProvider, type Lang } from '@/data/gita/language';
import ReaderQuickSettingsButton from '@/components/ReaderQuickSettingsButton';
import ReaderControlRow from '@/components/ReaderControlRow';

/**
 * Reader quick settings (W14): text size and read-aloud voice are reachable from
 * the reader, through the sheets More already uses, and cost nothing until opened.
 */
const mockSize = jest.fn();
const mockVoice = jest.fn();
jest.mock('@/components/ReadingSizePickerSheet', () => ({
  __esModule: true,
  default: (props: { visible: boolean; onClose: () => void }) => { mockSize(props); return null; },
}));
jest.mock('@/components/ReadAloudSettingsSheet', () => ({
  __esModule: true,
  default: (props: { visible: boolean; onClose: () => void }) => { mockVoice(props); return null; },
}));

function render(lang: Lang = 'en', node: React.ReactElement = <ReaderQuickSettingsButton />) {
  let tree!: TestRenderer.ReactTestRenderer;
  act(() => {
    tree = TestRenderer.create(<ThemeProvider><GitaLanguageProvider initialLang={lang}>{node}</GitaLanguageProvider></ThemeProvider>);
  });
  return tree;
}
const byId = (tree: TestRenderer.ReactTestRenderer, id: string) =>
  tree.root.findAll((n) => n.props.testID === id && typeof n.props.onPress === 'function')[0];

beforeEach(() => { jest.useFakeTimers(); mockSize.mockClear(); mockVoice.mockClear(); });
afterEach(() => { jest.useRealTimers(); });

test('nothing is mounted until the reader opens it', () => {
  const tree = render();
  expect(tree.root.findAllByType(Modal)).toHaveLength(0);
  expect(mockSize).not.toHaveBeenCalled();
  expect(mockVoice).not.toHaveBeenCalled();
  act(() => tree.unmount());
});

test.each([['size', mockSize, mockVoice], ['voice', mockVoice, mockSize]] as const)(
  'the menu opens the existing %s sheet after it has dismissed, one modal at a time',
  (which, opened, other) => {
    const tree = render();
    act(() => byId(tree, 'reader-settings-button').props.onPress());
    expect(tree.root.findAllByType(Modal)).toHaveLength(1);
    act(() => byId(tree, `reader-settings-${which}`).props.onPress());
    expect(tree.root.findAllByType(Modal)).toHaveLength(0);
    expect(opened).not.toHaveBeenCalled();
    act(() => { jest.advanceTimersByTime(350); });
    expect(opened).toHaveBeenCalled();
    expect(opened.mock.calls[0][0].visible).toBe(true);
    expect(other).not.toHaveBeenCalled();
    act(() => opened.mock.calls[0][0].onClose());
    opened.mockClear();
    act(() => { jest.advanceTimersByTime(1000); });
    expect(opened).not.toHaveBeenCalled();
    act(() => tree.unmount());
  },
);

test('leaving the reader while the menu is dismissing opens nothing and leaves no timer', () => {
  const tree = render();
  act(() => byId(tree, 'reader-settings-button').props.onPress());
  act(() => byId(tree, 'reader-settings-size').props.onPress());
  act(() => tree.unmount());
  expect(jest.getTimerCount()).toBe(0);
  act(() => { jest.advanceTimersByTime(1000); });
  expect(mockSize).not.toHaveBeenCalled();
});

test.each([
  ['hi', 'पाठ सेटिंग'], ['en', 'Reader settings'], ['gu', 'વાંચન સેટિંગ'],
  ['kn', 'ಓದುವ ಸೆಟ್ಟಿಂಗ್'], ['mr', 'वाचन सेटिंग'], ['te', 'పఠన సెట్టింగ్‌లు'],
] as [Lang, string][])('%s: the control is labelled in the reading language', (lang, label) => {
  const tree = render(lang);
  expect(byId(tree, 'reader-settings-button').props.accessibilityLabel).toBe(label);
  act(() => tree.unmount());
});

test('ReaderControlRow adds the control to the centred group only when asked', () => {
  const off = render('en', <ReaderControlRow trailing={<Text>Listen</Text>}><Text>Group</Text></ReaderControlRow>);
  expect(byId(off, 'reader-settings-button')).toBeUndefined();
  act(() => off.unmount());
  const on = render('en', <ReaderControlRow quickSettings trailing={<Text>Listen</Text>}><Text>Group</Text></ReaderControlRow>);
  expect(byId(on, 'reader-settings-button')).toBeDefined();
  act(() => on.unmount());
});
