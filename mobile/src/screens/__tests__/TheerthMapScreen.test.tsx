import assert from 'node:assert/strict';
import React, * as mockReact from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import TheerthPin from '@/components/TheerthPin';
import { temples, templesInGroup } from '@/data/theerth/temples';
import { ImageBackground, Text } from 'react-native';

jest.mock('expo-haptics', () => ({
  ImpactFeedbackStyle: { Light: 'Light' },
  impactAsync: jest.fn(() => Promise.resolve()),
}));
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(() => Promise.resolve(null)),
  setItem: jest.fn(() => Promise.resolve()),
}));
jest.mock('expo-linear-gradient', () => ({
  LinearGradient: ({ children, ...props }: React.PropsWithChildren<Record<string, unknown>>) =>
    mockReact.createElement(require('react-native').View, props, children),
}));
jest.mock('react-native-safe-area-context', () => {
  const ReactLib = require('react');
  const { View } = require('react-native');
  return {
    SafeAreaView: ({ children, ...p }: React.PropsWithChildren<Record<string, unknown>>) =>
      ReactLib.createElement(View, p, children),
    SafeAreaProvider: ({ children }: React.PropsWithChildren) => children,
    useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  };
});
jest.mock('react-native-svg', () => {
  const ReactLib = require('react');
  const { View } = require('react-native');
  const mk = () => (props: Record<string, unknown>) =>
    ReactLib.createElement(View, props, props.children as React.ReactNode);
  const Svg = mk();
  return { __esModule: true, default: Svg, Svg, Path: mk(), G: mk() };
});

const { GitaLanguageProvider } = jest.requireActual<typeof import('@/data/gita/language')>(
  '@/data/gita/language',
);
const TheerthMapScreen = jest.requireActual<typeof import('../TheerthMapScreen')>(
  '../TheerthMapScreen',
).default;

type Props = React.ComponentProps<typeof TheerthMapScreen>;

function makeNav() {
  const push = jest.fn();
  const navigate = jest.fn();
  const navigation = { push, navigate, goBack: jest.fn() } as unknown as Props['navigation'];
  return { navigation, push, navigate };
}

function render(navigation: Props['navigation'], params: object | undefined, lang: 'hi' | 'en' | 'gu' | 'kn' = 'hi') {
  const route = { key: 'TheerthMap', name: 'TheerthMap', params } as Props['route'];
  let tree!: TestRenderer.ReactTestRenderer;
  act(() => {
    tree = TestRenderer.create(
      <GitaLanguageProvider initialLang={lang}>
        <TheerthMapScreen navigation={navigation} route={route} />
      </GitaLanguageProvider>,
    );
  });
  return tree;
}

const allText = (tree: TestRenderer.ReactTestRenderer) =>
  tree.root.findAllByType(Text).map((n) => n.props.children).flat(Number.POSITIVE_INFINITY).join(' ');

const tappable = (tree: TestRenderer.ReactTestRenderer, label: string) =>
  tree.root.findAll((n) => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function');

// view-mode radios carry no accessibilityLabel (language radios do)
const viewRadios = (tree: TestRenderer.ReactTestRenderer) =>
  tree.root.findAll(
    (n) =>
      n.props.accessibilityRole === 'radio' &&
      typeof n.props.onPress === 'function' &&
      n.props.accessibilityLabel === undefined,
  );

// ─── Listing mode (no params) ─────────────────────────────────────────────────

test('listing shows the title and a By State / By Category toggle', () => {
  const { navigation } = makeNav();
  const tree = render(navigation, {}, 'en');
  assert.match(allText(tree), /Theerth/);
  assert.equal(viewRadios(tree).length, 2);
  assert.match(allText(tree), /By State/);
  assert.match(allText(tree), /By Category/);
});

test('listing has no add-to-routine / filter chips', () => {
  const { navigation } = makeNav();
  const tree = render(navigation, {}, 'en');
  const filterish = tree.root.findAll(
    (n) =>
      typeof n.props.accessibilityLabel === 'string' &&
      (n.props.accessibilityLabel.startsWith('filter-') || /add .* to a routine/i.test(n.props.accessibilityLabel)),
  );
  assert.equal(filterish.length, 0);
});

test('listing By-Category card drills into that group', () => {
  const { navigation, push } = makeNav();
  const tree = render(navigation, {}, 'hi'); // default mode = category
  const card = tappable(tree, 'द्वादश ज्योतिर्लिङ्ग')[0];
  act(() => card.props.onPress());
  const call = push.mock.calls.at(-1) as [string, { group: string }];
  assert.equal(call[0], 'TheerthMap');
  assert.equal(call[1].group, 'jyotirlinga');
});

test('listing By-State card drills into that state', () => {
  const { navigation, push } = makeNav();
  const tree = render(navigation, {}, 'en');
  act(() => viewRadios(tree)[0].props.onPress()); // By State (first option)
  const card = tappable(tree, 'Gujarat')[0];
  act(() => card.props.onPress());
  const call = push.mock.calls.at(-1) as [string, { stateEn: string }];
  assert.equal(call[0], 'TheerthMap');
  assert.equal(call[1].stateEn, 'Gujarat');
});

// ─── Drill-in mode (group / state) ────────────────────────────────────────────

test('group drill-in lists only that category and a row navigates to detail', () => {
  const { navigation, navigate } = makeNav();
  const tree = render(navigation, { group: 'jyotirlinga' }, 'hi');
  assert.match(allText(tree), /द्वादश ज्योतिर्लिङ्ग/); // title
  // Char Dham / Chota Char Dham are NOT shown as section headers here (flat list)
  assert.doesNotMatch(allText(tree), /छोटा चार धाम/);
  const row = tappable(tree, 'सोमनाथ')[0];
  act(() => row.props.onPress());
  const call = navigate.mock.calls.at(-1) as [string, { templeId: string }];
  assert.equal(call[0], 'TheerthDetail');
  assert.equal(call[1].templeId, 'somnath');
});

test('state drill-in lists temples of that state', () => {
  const { navigation, navigate } = makeNav();
  const tree = render(navigation, { stateEn: 'Gujarat' }, 'en');
  const text = allText(tree);
  assert.match(text, /Somnath/);
  assert.match(text, /Dwarkadhish/);
  const row = tappable(tree, 'Nageshwar')[0];
  act(() => row.props.onPress());
  const call = navigate.mock.calls.at(-1) as [string, { templeId: string }];
  assert.equal(call[0], 'TheerthDetail');
  assert.equal(call[1].templeId, 'nageshwar');
});

// ─── Card icon ────────────────────────────────────────────────────────────────

const withTestId = (tree: TestRenderer.ReactTestRenderer, id: string) =>
  tree.root.findAll((n) => n.props.testID === id);

test('grouping cards show the temple icon; temple rows + pins show the deity glyph', () => {
  const { navigation } = makeNav();
  // Listing (By Category): grouping rows span many deities → temple miniature.
  const listing = render(navigation, {}, 'en');
  assert.ok(withTestId(listing, 'storybook-theerth').length > 0, 'category cards render the temple icon');
  assert.doesNotMatch(allText(listing), /॥|ॐ/, 'old ॥/ॐ marker glyphs are gone');
  // Drill-in (all 12 Jyotirlinga are Shiva): temple rows + map pins render the
  // Shiva deity glyph (trishul) — not the generic temple icon, not a text glyph.
  const drill = render(navigation, { group: 'jyotirlinga' }, 'en');
  assert.ok(withTestId(drill, 'deity-glyph-trishul').length >= 12, 'temple rows + pins render the deity glyph');
  assert.equal(withTestId(drill, 'storybook-theerth').length, 0, 'temple rows do not use the generic temple icon');
  assert.doesNotMatch(allText(drill), /॥|ॐ/, 'old ॥/ॐ marker glyphs are gone in drill-in');
});

// ─── Backdrop ─────────────────────────────────────────────────────────────────

test('renders no decorative image backdrop (flat parchment only) in either mode', () => {
  const { navigation } = makeNav();
  const listing = render(navigation, {}, 'en');
  assert.equal(listing.root.findAllByType(ImageBackground).length, 0, 'listing has no image backdrop');
  const drill = render(navigation, { stateEn: 'Gujarat' }, 'en');
  assert.equal(drill.root.findAllByType(ImageBackground).length, 0, 'drill-in has no image backdrop');
});

test.each([
  [{ stateEn: 'Andhra Pradesh' }, { Mallikarjuna: 'mallikarjuna', Bhramaramba: 'bhramaramba' }],
  [{ stateEn: 'Uttar Pradesh' }, { 'Kashi Vishwanath': 'kashi-vishwanath', Vishalakshi: 'vishalakshi' }],
  [{ group: 'chota-char-dham' }, { Kedarnath: 'kedarnath', Badrinath: 'badrinath', Gangotri: 'gangotri', Yamunotri: 'yamunotri' }],
] as const)('grouped marker opens each real detail for %j', (params, names) => {
  const { navigation, navigate, push } = makeNav();
  const listing = render(navigation, {}, 'en');
  if ('stateEn' in params) act(() => viewRadios(listing)[0].props.onPress());
  const entry = 'stateEn' in params ? params.stateEn : 'Chota Char Dham';
  act(() => tappable(listing, entry)[0].props.onPress());
  expect(push).toHaveBeenLastCalledWith('TheerthMap', params);
  const tree = render(navigation, push.mock.calls[0][1], 'en');
  const markers = tree.root.findAllByType(TheerthPin);
  const source = 'stateEn' in params ? temples.filter(t => t.stateEn === params.stateEn) : templesInGroup(params.group);
  const reachable: string[] = [];
  for (const marker of markers) {
    act(() => tappable(tree, marker.props.label)[0].props.onPress());
    if (marker.props.count) {
      const modal = tree.root.findAll(n => n.props.presentationStyle === 'pageSheet')[0];
      const rows = modal.findAllByType(require('@/components/ListCard').default);
      expect(rows).toHaveLength(marker.props.count);
      for (const row of rows) reachable.push(row.props.accessibilityLabel);
      act(() => modal.props.onRequestClose());
    } else {
      const temple = source.find(t => t.nameEn === marker.props.label)!;
      expect(navigate).toHaveBeenLastCalledWith('TheerthDetail', { templeId: temple.id });
      reachable.push(marker.props.label);
    }
  }
  expect(reachable.sort()).toEqual(source.map(t => t.nameEn).sort());
  for (const [name, id] of Object.entries(names)) {
    let found = false;
    for (const marker of markers.filter(m => m.props.count)) {
      act(() => tappable(tree, marker.props.label)[0].props.onPress());
      const modal = tree.root.findAll(n => n.props.presentationStyle === 'pageSheet' && typeof n.props.onRequestClose === 'function')[0];
      assert.ok(modal.findAll(n => n.props.accessibilityViewIsModal === true).length);
      const row = modal.findAll(n => n.props.accessibilityLabel === name && typeof n.props.onPress === 'function')[0];
      if (row) {
        act(() => row.props.onPress());
        expect(navigate).toHaveBeenLastCalledWith('TheerthDetail', { templeId: id });
        found = true;
        break;
      }
      act(() => modal.props.onRequestClose());
    }
    assert.ok(found, name);
  }
  act(() => tappable(tree, 'Back')[0].props.onPress());
  expect(navigation.goBack).toHaveBeenCalled();
});

test.each([
  ['en', 'Choose a temple', 390, 1],
  ['hi', 'तीर्थ चुनें', 320, 2],
  ['gu', 'તીર્થ પસંદ કરો', 390, 2],
  ['kn', 'ತೀರ್ಥವನ್ನು ಆರಿಸಿ', 320, 1],
] as const)('chooser announces its action in %s and dismisses to the same drill', (lang, title, width, fontScale) => {
  const dimensions = jest.spyOn(require('react-native'), 'useWindowDimensions')
    .mockReturnValue({ width, height: 720, scale: 2, fontScale });
  try {
    const { navigation, navigate } = makeNav();
    const tree = render(navigation, { group: 'chota-char-dham' }, lang);
    const button = tree.root.findAll(n => n.props.accessibilityRole === 'button' &&
      n.props.accessibilityLabel?.startsWith(title) && typeof n.props.onPress === 'function')[0];
    assert.match(button.props.accessibilityLabel, /4/);
    act(() => button.props.onPress());
    assert.ok(tree.root.findAll(n => n.props.accessibilityRole === 'header' && n.props.children === title).length);
    const modal = tree.root.findAll(n => typeof n.props.onRequestClose === 'function')[0];
    act(() => modal.props.onRequestClose());
    expect(navigate).not.toHaveBeenCalled();
    assert.equal(tree.root.findAll(n => n.props.accessibilityViewIsModal === true).length, 0);
  } finally {
    dimensions.mockRestore();
  }
});

test('changing the drill clears the chooser and an isolated marker opens its exact detail', () => {
  const { navigation, navigate } = makeNav();
  const tree = render(navigation, { stateEn: 'Andhra Pradesh' }, 'en');
  const group = tree.root.findAllByType(TheerthPin).find(pin => pin.props.count)!;
  act(() => tappable(tree, group.props.label)[0].props.onPress());
  const route = { key: 'TheerthMap', name: 'TheerthMap', params: { stateEn: 'Jammu & Kashmir' } } as Props['route'];
  act(() => tree.update(<GitaLanguageProvider initialLang="en">
    <TheerthMapScreen navigation={navigation} route={route} />
  </GitaLanguageProvider>));
  assert.equal(tree.root.findAll(n => n.props.accessibilityViewIsModal === true).length, 0);
  const isolated = tree.root.findByType(TheerthPin);
  assert.equal(isolated.props.count, undefined);
  act(() => tappable(tree, isolated.props.label)[0].props.onPress());
  expect(navigate).toHaveBeenLastCalledWith('TheerthDetail', { templeId: 'vaishno-devi' });
});
