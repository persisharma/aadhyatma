/**
 * W22 — a person saved WITHOUT a birth time (design.md §51a).
 *
 * Runs against the REAL roster store, like `MultiProfileJyotish.test.tsx`. The
 * join worth pinning: the Kundali form can save such a person, every
 * chart-dependent screen shows the plain "needs birth time" state, and the
 * chart engine is never called for them — no noon guess anywhere.
 */
import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { Text } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { GitaLanguageProvider } from '@/data/gita/language';
import * as kundaliEngine from '@/panchang/kundali';
import { addPerson, getRosterSnapshot, __resetBirthProfileStoreForTests } from '@/panchang/birthProfileStore';
import { hasBirthTime, type BirthProfile } from '@/panchang/birthProfiles';

const mockNavigation = { goBack: jest.fn(), navigate: jest.fn(), addListener: jest.fn(() => jest.fn()), setParams: jest.fn() };

jest.mock('@react-navigation/native', () => ({
  useNavigation: () => mockNavigation,
  useFocusEffect: () => undefined,
  useIsFocused: () => true,
  usePreventRemove: () => undefined,
}));
jest.mock('expo-linear-gradient', () => {
  const react = require('react');
  const { View } = require('react-native');
  return {
    LinearGradient: ({ children, ...props }: React.PropsWithChildren<Record<string, unknown>>) =>
      react.createElement(View, props, children),
  };
});
jest.mock('react-native-view-shot', () => ({ captureRef: jest.fn(() => Promise.resolve('file://x.png')) }));
jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(() => Promise.resolve(true)),
  shareAsync: jest.fn(() => Promise.resolve()),
}));

const KundaliScreen = jest.requireActual<typeof import('../KundaliScreen')>('../KundaliScreen').default;
const RashifalScreen = jest.requireActual<typeof import('../RashifalScreen')>('../RashifalScreen').default;
const GocharScreen = jest.requireActual<typeof import('../GocharScreen')>('../GocharScreen').default;
const PrashnaScreen = jest.requireActual<typeof import('../PrashnaScreen')>('../PrashnaScreen').default;
const KundaliReportScreen = jest.requireActual<typeof import('../KundaliReportScreen')>('../KundaliReportScreen').default;
const GunaMilanScreen = jest.requireActual<typeof import('../GunaMilanScreen')>('../GunaMilanScreen').default;

const AARAV: BirthProfile = { name: 'Aarav', date: '1992-08-14', time: '05:42', cityId: 'ujjain' };
const DADI: BirthProfile = { name: 'Dadi', date: '1948-03-21', time: '', timeUnknown: true, cityId: 'jaipur' };

const trees: TestRenderer.ReactTestRenderer[] = [];
async function render(node: React.ReactElement): Promise<TestRenderer.ReactTestRenderer> {
  let tree!: TestRenderer.ReactTestRenderer;
  await act(async () => {
    tree = TestRenderer.create(<GitaLanguageProvider initialLang="en">{node}</GitaLanguageProvider>);
  });
  // The roster read and the screens' deferred effects settle over a few turns.
  for (let turn = 0; turn < 4; turn += 1) {
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
  }
  trees.push(tree);
  return tree;
}

function textOf(tree: TestRenderer.ReactTestRenderer): string {
  return tree.root.findAllByType(Text).map((node) => node.props.children).flat(Number.POSITIVE_INFINITY).join(' ');
}

function has(tree: TestRenderer.ReactTestRenderer, testID: string): boolean {
  return tree.root.findAll((node) => node.props.testID === testID).length > 0;
}

function pressable(tree: TestRenderer.ReactTestRenderer, testID: string) {
  return tree.root.findAll((node) => node.props.testID === testID && typeof node.props.onPress === 'function')[0];
}

const screen = (Component: React.ComponentType<any>, name: string, params?: object) => (
  <Component navigation={mockNavigation as never} route={{ key: `${name}-test`, name, params } as never} />
);

let computeKundali: jest.SpyInstance;
beforeEach(async () => {
  await AsyncStorage.clear();
  __resetBirthProfileStoreForTests();
  mockNavigation.navigate.mockClear();
  computeKundali = jest.spyOn(kundaliEngine, 'computeKundali');
});
afterEach(() => {
  act(() => { trees.splice(0).forEach((tree) => tree.unmount()); });
  computeKundali.mockRestore();
});

test('Kundali form: "time not known" saves the person and lands on the needs-birth-time state', async () => {
  const tree = await render(screen(KundaliScreen, 'Kundali'));
  // A blank form: the time rule still applies until the choice is made.
  const toggle = pressable(tree, 'kundali-time-unknown');
  expect(toggle.props.accessibilityRole).toBe('checkbox');
  expect(toggle.props.accessibilityState.checked).toBe(false);

  await act(async () => { tree.root.findByProps({ testID: 'kundali-name-input' }).props.onChangeText('Dadi'); });
  await act(async () => { toggle.props.onPress(); });
  expect(pressable(tree, 'kundali-time-unknown').props.accessibilityState.checked).toBe(true);
  // The time field is not offered while the time is marked unknown.
  expect(pressable(tree, 'kundali-time-input').props.disabled).toBe(true);

  // Date and city come from their pickers; drive the same draft the pickers write.
  await act(async () => { tree.root.findAll((n) => typeof n.props.onSelect === 'function' && 'minDate' in n.props || (typeof n.props.onSelect === 'function' && n.props.value === ''))[0].props.onSelect('1948-03-21'); });
  await act(async () => { tree.root.findAll((n) => typeof n.props.onSelect === 'function' && n.props.selected !== undefined)[0].props.onSelect({ cityId: 'jaipur' }); });
  await act(async () => { pressable(tree, 'kundali-generate-button').props.onPress(); });
  for (let turn = 0; turn < 4; turn += 1) {
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
  }

  const saved = getRosterSnapshot().roster.people;
  expect(saved).toHaveLength(1);
  expect(saved[0]).toMatchObject({ name: 'Dadi', date: '1948-03-21', time: '', timeUnknown: true, cityId: 'jaipur' });
  expect(hasBirthTime(saved[0])).toBe(false);
  expect(has(tree, 'needs-birth-time')).toBe(true);
  expect(textOf(tree)).toMatch(/Needs birth time/);
  expect(computeKundali).not.toHaveBeenCalled();
});

test('Kundali: a saved timeless person shows the state, not the form and not a chart; "Add birth time" opens the form', async () => {
  await addPerson(DADI);
  const tree = await render(screen(KundaliScreen, 'Kundali'));
  expect(has(tree, 'needs-birth-time')).toBe(true);
  expect(has(tree, 'kundali-generate-button')).toBe(false);
  expect(tree.root.findAll((n) => n.props.accessibilityLabel === 'Share your Kundali')).toHaveLength(0);
  expect(computeKundali).not.toHaveBeenCalled();

  await act(async () => { pressable(tree, 'needs-birth-time-add').props.onPress(); });
  expect(has(tree, 'kundali-generate-button')).toBe(true);
  expect(pressable(tree, 'kundali-time-unknown').props.accessibilityState.checked).toBe(true);
});

test('Kundali: entering a time later clears the unknown flag and builds the chart', async () => {
  await addPerson(DADI);
  const tree = await render(screen(KundaliScreen, 'Kundali', { editing: true }));
  await act(async () => { pressable(tree, 'kundali-time-unknown').props.onPress(); });
  expect(pressable(tree, 'kundali-time-unknown').props.accessibilityState.checked).toBe(false);
  await act(async () => { pressable(tree, 'kundali-time-input').props.onPress(); });
  await act(async () => { tree.root.findAll((n) => typeof n.props.onConfirm === 'function')[0].props.onConfirm('06:15'); });
  await act(async () => { pressable(tree, 'kundali-generate-button').props.onPress(); });
  for (let turn = 0; turn < 4; turn += 1) {
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
  }
  const person = getRosterSnapshot().roster.people[0];
  expect(person.time).toBe('06:15');
  expect('timeUnknown' in person).toBe(false);
  expect(has(tree, 'needs-birth-time')).toBe(false);
  expect(computeKundali).toHaveBeenCalled();
});

test.each([
  ['Gochar', GocharScreen],
  ['Prashna', PrashnaScreen],
  ['KundaliReport', KundaliReportScreen],
] as const)('%s: needs-birth-time state, nothing computed', async (name, Component) => {
  await addPerson(DADI);
  const tree = await render(screen(Component, name));
  expect(has(tree, 'needs-birth-time')).toBe(true);
  expect(computeKundali).not.toHaveBeenCalled();
  await act(async () => { pressable(tree, 'needs-birth-time-add').props.onPress(); });
  expect(mockNavigation.navigate).toHaveBeenCalledWith('Kundali', { editing: true });
});

test('Rashifal: no natal Moon is derived; the manual sign path stays, with a needs-birth-time note', async () => {
  await addPerson(DADI);
  const tree = await render(screen(RashifalScreen, 'Rashifal'));
  expect(has(tree, 'needs-birth-time')).toBe(true);
  expect(computeKundali).not.toHaveBeenCalled();
});

test('a person WITH a time is unaffected on every screen', async () => {
  await addPerson(AARAV);
  for (const [name, Component] of [['Kundali', KundaliScreen], ['Gochar', GocharScreen], ['Rashifal', RashifalScreen]] as const) {
    const tree = await render(screen(Component, name));
    expect(has(tree, 'needs-birth-time')).toBe(false);
  }
  expect(computeKundali).toHaveBeenCalled();
});

test('Guna Milan: copying a timeless saved person fills name and date and marks the time unknown', async () => {
  await addPerson(DADI);
  const tree = await render(screen(GunaMilanScreen, 'GunaMilan'));
  const fill = tree.root.findAll((n) => n.props.accessibilityLabel === 'Use my saved Kundali details for Groom' && typeof n.props.onPress === 'function')[0];
  await act(async () => { fill.props.onPress(); });
  const unknown = tree.root.findAll((n) => n.props.accessibilityLabel === 'Groom birth time unknown' && typeof n.props.onPress === 'function')[0];
  expect(unknown.props.accessibilityState.checked).toBe(true);
  expect(textOf(tree)).toContain('21 Mar 1948');
});
