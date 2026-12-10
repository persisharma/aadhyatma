import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import ReaderControlRow from '../ReaderControlRow';

let tree: ReactTestRenderer;
afterEach(() => { act(() => tree.unmount()); });
function mount() {
  act(() => { tree = create(<ReaderControlRow trailing={<Text>Listen</Text>}><Text>Language and routine</Text></ReaderControlRow>); });
}
function node(id: string) { return tree.root.findAllByType(View).find(n => n.props.testID === id)!; }
function layout(id: string, width: number) {
  act(() => node(id).props.onLayout({ nativeEvent: { layout: { width } } }));
}
function position() { return StyleSheet.flatten(node('reader-control-trailing').props.style).position; }

test('starts safely stacked and uses a single row only with room for touch targets', () => {
  mount();
  expect(position()).toBeUndefined();
  layout('reader-control-row', 390); layout('reader-control-group', 160); layout('reader-control-trailing', 72);
  expect(position()).toBe('absolute');
  layout('reader-control-row', 320);
  expect(position()).toBeUndefined();
  expect(StyleSheet.flatten(node('reader-control-trailing').props.style).marginTop).toBe(24);
  layout('reader-control-row', 390);
  expect(position()).toBe('absolute');
});

test('reflows when larger fonts or a longer locale label expand either group', () => {
  mount();
  layout('reader-control-row', 390); layout('reader-control-group', 160); layout('reader-control-trailing', 72);
  layout('reader-control-trailing', 100);
  expect(position()).toBeUndefined();
  layout('reader-control-trailing', 72); layout('reader-control-group', 210);
  expect(position()).toBeUndefined();
  expect(tree.root.findAllByType(Text).map(n => n.props.children)).toEqual(['Language and routine', 'Listen']);
});

test('a leading control is measured too, so the centred group clears both edges', () => {
  act(() => { tree = create(<ReaderControlRow leading={<Text>Auto</Text>} trailing={<Text>Listen</Text>}><Text>Language and routine</Text></ReaderControlRow>); });
  const leading = () => StyleSheet.flatten(node('reader-control-leading').props.style);
  layout('reader-control-row', 390); layout('reader-control-group', 160); layout('reader-control-trailing', 60);
  layout('reader-control-leading', 60);
  expect(position()).toBe('absolute');
  expect(leading().top).toBe(6);
  // A wider leading pill (a longer locale label) no longer fits beside the group.
  layout('reader-control-leading', 96);
  expect(position()).toBeUndefined();
  expect(leading().top).toBeUndefined();
  expect(leading().bottom).toBe(12);
  // A leading control that renders nothing must not hold the row stacked.
  layout('reader-control-leading', 0);
  expect(position()).toBe('absolute');
});

test('at 360dp a labelled routine pill stacks the edge controls instead of overlapping', () => {
  act(() => { tree = create(<ReaderControlRow leading={<Text>Auto</Text>} trailing={<Text>Listen</Text>}><Text>Language and routine</Text></ReaderControlRow>); });
  layout('reader-control-row', 360); layout('reader-control-group', 236); layout('reader-control-trailing', 78);
  layout('reader-control-leading', 74);
  expect(position()).toBeUndefined();
});
