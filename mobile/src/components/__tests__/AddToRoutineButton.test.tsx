import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { Text } from 'react-native';
import { ThemeProvider } from '@/theme/ThemeContext';
import { GitaLanguageProvider, type Lang } from '@/data/gita/language';
import AddToRoutineButton from '@/components/AddToRoutineButton';
import ShareButton from '@/components/ShareButton';

const mockOpen = jest.fn();
jest.mock('@/contexts/RoutineSheetContext', () => ({ useRoutineSheet: () => ({ openAddToRoutine: mockOpen }) }));

function render(lang: Lang, node: React.ReactElement) {
  let tree!: TestRenderer.ReactTestRenderer;
  act(() => {
    tree = TestRenderer.create(<ThemeProvider><GitaLanguageProvider initialLang={lang}>{node}</GitaLanguageProvider></ThemeProvider>);
  });
  return tree;
}
const words = (tree: TestRenderer.ReactTestRenderer) => tree.root.findAllByType(Text).map((t) => t.props.children);

test.each([
  ['hi', 'साधना', 'साधना में जोड़ें'], ['en', 'Routine', 'Add to routine'], ['gu', 'સાધના', 'સાધનામાં ઉમેરો'],
  ['kn', 'ಸಾಧನೆ', 'ಸಾಧನೆಗೆ ಸೇರಿಸಿ'], ['mr', 'साधना', 'साधनेत जोडा'], ['te', 'సాధన', 'సాధనకు జోడించండి'],
] as [Lang, string, string][])('%s: the plus carries a visible word and a localized label', (lang, word, label) => {
  const tree = render(lang, <AddToRoutineButton sourceId="gita" chapter={2} />);
  expect(words(tree)).toEqual(['＋', word]);
  const button = tree.root.findByProps({ testID: 'add-to-routine-button' });
  expect(button.props.accessibilityLabel).toBe(label);
  act(() => button.props.onPress());
  expect(mockOpen).toHaveBeenLastCalledWith('gita', 2);
  act(() => tree.unmount());
});

test('compact keeps the icon-only form for constrained slots, still labelled', () => {
  const tree = render('en', <AddToRoutineButton compact sourceId="vidhi" />);
  expect(words(tree)).toEqual(['＋']);
  expect(tree.root.findByProps({ accessibilityLabel: 'Add to routine' })).toBeTruthy();
  act(() => tree.unmount());
});

test('ShareButton announces no long-press it does not implement', () => {
  const tree = render('en', <ShareButton onPress={() => {}} />);
  const button = tree.root.findByProps({ accessibilityLabel: 'Share verse' });
  expect(button.props.accessibilityHint).toBeUndefined();
  act(() => tree.unmount());
});
