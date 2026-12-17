/**
 * Multi-person Jyotish — the "whose chart is this" switcher (design.md §51a).
 *
 * These run against the REAL roster store (only navigation and the share
 * pipeline are mocked), because the behaviour worth pinning is the join between
 * the store and the screens: that a second person does not overwrite the first,
 * that switching person moves the chart AND the daily guidance, and that removing
 * one of several people lands on a survivor instead of the blank create form.
 */
import React from 'react';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import TestRenderer, { act } from 'react-test-renderer';
import { Alert, ScrollView, Text, type AlertButton } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { FontScaleProvider } from '@/contexts/FontScaleContext';
import { ThemeProvider } from '@/theme/ThemeContext';
import { GitaLanguageProvider, type Lang } from '@/data/gita/language';
import {
  computeKundali,
  RASHI_NAMES_EN,
  type KundaliChart,
} from '@/panchang/kundali';
import {
  addPerson,
  BIRTH_PROFILES_STORAGE_KEY,
  __resetBirthProfileStoreForTests,
} from '@/panchang/birthProfileStore';
import { MAX_PEOPLE, birthProfileToInput, type BirthProfile } from '@/panchang/birthProfiles';

const mockNavigation = { goBack: jest.fn(), navigate: jest.fn(), addListener: jest.fn(() => jest.fn()) };

jest.mock('@react-navigation/native', () => ({
  useFocusEffect: jest.fn(),
  useIsFocused: () => true,
  useNavigation: () => mockNavigation,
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

jest.mock('react-native-view-shot', () => ({
  captureRef: jest.fn(() => Promise.resolve('file://jyotish-share.png')),
}));

jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(() => Promise.resolve(true)),
  shareAsync: jest.fn(() => Promise.resolve()),
}));

const KundaliScreen = jest.requireActual<typeof import('../KundaliScreen')>('../KundaliScreen').default;
const RashifalScreen = jest.requireActual<typeof import('../RashifalScreen')>('../RashifalScreen').default;

const AARAV: BirthProfile = { name: 'Aarav', date: '1992-08-14', time: '05:42', cityId: 'ujjain' };
const MEERA: BirthProfile = { name: 'Meera', date: '1996-02-03', time: '19:10', cityId: 'jaipur' };

const moonSign = (profile: BirthProfile): string => {
  const chart: KundaliChart = computeKundali(birthProfileToInput(profile));
  const moon = chart.grahas.find((position) => position.graha === 'moon')!;
  return RASHI_NAMES_EN[moon.rashiIndex];
};

function render(node: React.ReactElement): TestRenderer.ReactTestRenderer {
  let tree!: TestRenderer.ReactTestRenderer;
  act(() => {
    tree = TestRenderer.create(
      <SafeAreaInsetsContext.Provider value={{ top: 44, bottom: 34, left: 0, right: 0 }}>
        <GitaLanguageProvider initialLang="en">{node}</GitaLanguageProvider>
      </SafeAreaInsetsContext.Provider>
    );
  });
  return tree;
}

function textOf(tree: TestRenderer.ReactTestRenderer): string {
  return tree.root
    .findAllByType(Text)
    .map((node) => node.props.children)
    .flat(Number.POSITIVE_INFINITY)
    .join(' ');
}

async function press(tree: TestRenderer.ReactTestRenderer, accessibilityLabel: string) {
  await act(async () => {
    tree.root.findByProps({ accessibilityLabel }).props.onPress();
  });
}

// Removal asks first; accept the dialog the way a person would.
async function removeAndConfirm(tree: TestRenderer.ReactTestRenderer) {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await press(tree, 'Remove saved birth details');
  const buttons = (alert.mock.calls.at(-1)?.[2] ?? []) as AlertButton[];
  alert.mockRestore();
  await act(async () => {
    buttons.find((button) => button.style === 'destructive')?.onPress?.();
  });
}

const kundaliScreen = (
  <KundaliScreen
    navigation={mockNavigation as never}
    route={{ key: 'Kundali-test', name: 'Kundali' } as never}
  />
);

const rashifalScreen = (
  <RashifalScreen
    navigation={mockNavigation as never}
    route={{ key: 'Rashifal-test', name: 'Rashifal', params: undefined } as never}
  />
);

beforeEach(async () => {
  await AsyncStorage.clear();
  __resetBirthProfileStoreForTests();
  mockNavigation.navigate.mockClear();
});

test('the two fixtures really have different Moon signs — otherwise the switch proves nothing', () => {
  expect(moonSign(AARAV)).not.toBe(moonSign(MEERA));
});

test('Kundali: the switcher lists every saved person and moves the chart between them', async () => {
  await addPerson(AARAV);
  await addPerson(MEERA); // adding selects, so Meera's chart is the one open

  const tree = render(kundaliScreen);
  expect(tree.root.findByProps({ accessibilityLabel: 'Person switcher' })).toBeTruthy();
  const meeraChip = tree.root.findByProps({ accessibilityLabel: 'Show Kundali for Meera' });
  expect(meeraChip.props.accessibilityState.selected).toBe(true);
  const firstChip = () => tree.root.findAll(n => n.props.onPress && /^Show Kundali for /.test(n.props.accessibilityLabel))[0];
  expect(firstChip().props.accessibilityLabel).toBe('Show Kundali for Meera');
  expect(textOf(tree)).toContain('Meera');

  await press(tree, 'Show Kundali for Aarav');
  expect(firstChip().props.accessibilityLabel).toBe('Show Kundali for Aarav');
  expect(
    tree.root.findByProps({ accessibilityLabel: 'Show Kundali for Aarav' }).props.accessibilityState
      .selected
  ).toBe(true);
  const body = textOf(tree);
  expect(body).toContain('Aarav');
  expect(body).toContain(moonSign(AARAV));
  act(() => tree.unmount());
});

test.each([1, 2])('Kundali with %i saved: Add stays beside the stamp, outside the scrolling names', async count => {
  await addPerson(AARAV);
  if (count > 1) await addPerson(MEERA);
  const tree = render(kundaliScreen);
  const row = tree.root.findByProps({ testID: 'kundali-stamp-row' });
  const add = { accessibilityLabel: 'Add another person' };
  expect(row.findByProps(add)).toBeTruthy();
  const names = row.findAllByType(ScrollView);
  expect(names).toHaveLength(1);
  expect(names[0].props.horizontal).toBe(true);
  expect(names[0].findAllByProps(add)).toHaveLength(0);
  if (count > 1) {
    expect(names[0].findByProps({ accessibilityLabel: 'Show Kundali for Meera' })).toBeTruthy();
  }
  act(() => tree.unmount());
});

test.each([
  { name: 'Radha Krishnan Sharma', label: 'Radha Krishnan Sharma' },
  { name: '', label: '14 Aug 1992' },
])('Kundali shows only $label on the chip and keeps identifying details in the picker', async ({ name, label }) => {
  await addPerson({ ...AARAV, name });
  const tree = render(kundaliScreen);
  const select = 'Show Kundali for ' + label;
  const chip = tree.root.findByProps({ accessibilityLabel: select });
  expect(chip.findAllByType(Text).map(t => t.props.children)).toEqual([label]);
  await press(tree, select);
  const row = tree.root.findByProps({ accessibilityLabel: 'Choose ' + label });
  expect(row.findAllByType(Text).map(t => t.props.children)).toEqual([
    label, name ? '14 Aug 1992 · 05:42 · Ujjain' : '05:42 · Ujjain',
  ]);
  expect(row.props.accessibilityState.selected).toBe(true);
  act(() => tree.unmount());
});

test('Kundali: the birth stamp opens the saved roster, supports dismissal and switches people', async () => {
  await addPerson(AARAV);
  await addPerson(MEERA);
  const tree = render(kundaliScreen);
  await press(tree, 'Show Kundali for Meera');
  expect(textOf(tree)).toContain('Whose chart');
  expect(tree.root.findByProps({ accessibilityLabel: 'Choose Meera' }).props.accessibilityState.selected).toBe(true);
  await press(tree, 'Close');
  expect(textOf(tree)).not.toContain('Whose chart');
  await press(tree, 'Show Kundali for Meera');
  await press(tree, 'Choose Aarav');
  expect(textOf(tree)).not.toContain('Whose chart');
  expect(tree.root.findByProps({ accessibilityLabel: 'Show Kundali for Aarav' }).props.accessibilityState.selected).toBe(true);
  expect(textOf(tree)).toContain(moonSign(AARAV));
  act(() => tree.unmount());
});

test('a failed roster write keeps the old chart and lets the person retry from either selector', async () => {
  await addPerson(AARAV);
  await addPerson(MEERA);
  const tree = render(kundaliScreen);
  const fail = () => jest.mocked(AsyncStorage.setItem).mockRejectedValueOnce(new Error('disk full'));
  const error = 'The person could not be switched. Please try again.';
  fail();
  await press(tree, 'Show Kundali for Aarav');
  expect(textOf(tree)).toContain(error);
  expect(textOf(tree)).toContain(moonSign(MEERA));
  await press(tree, 'Show Kundali for Meera');
  fail();
  await press(tree, 'Choose Aarav');
  expect(textOf(tree)).toContain(error);
  expect(tree.root.findByProps({ accessibilityLabel: 'Choose Meera' }).props.accessibilityState.selected).toBe(true);
  await press(tree, 'Choose Aarav');
  expect(textOf(tree)).not.toContain(error);
  expect(textOf(tree)).not.toContain('Whose chart');
  expect(textOf(tree)).toContain(moonSign(AARAV));
  act(() => tree.unmount());
});

test('Kundali: + Add opens a BLANK form beside the saved people and cancels back to the chart', async () => {
  await addPerson(AARAV);
  const tree = render(kundaliScreen);
  expect(textOf(tree)).toContain('Aarav');

  await press(tree, 'Add another person');
  const adding = textOf(tree);
  // Distinct copy: this is an additional chart, not a rewrite of the saved one.
  expect(adding).toContain('Add another Kundali');
  expect(adding).toContain('The charts you already saved stay as they are');
  // A blank form — the active person's details must not be copied in.
  expect(tree.root.findByProps({ testID: 'kundali-date-input' }).props.children).toBeTruthy();
  expect(tree.root.findByProps({ accessibilityLabel: 'Birth name' }).props.value).toBe('');
  // No selected chip while the draft belongs to nobody yet.
  expect(
    tree.root.findByProps({ accessibilityLabel: 'Show Kundali for Aarav' }).props.accessibilityState
      .selected
  ).toBe(false);
  // Removal is not offered for a person who does not exist yet.
  expect(tree.root.findAllByProps({ accessibilityLabel: 'Remove saved birth details' })).toHaveLength(0);

  await press(tree, 'Cancel editing');
  expect(textOf(tree)).toContain('Aarav');
  expect(
    tree.root.findByProps({ accessibilityLabel: 'Show Kundali for Aarav' }).props.accessibilityState
      .selected
  ).toBe(true);
  act(() => tree.unmount());
});

// The saved Ujjain fixture is the 05:42 IST Swiss-reference case. Selecting
// North Lakhimpur changes its rising sign even though both places use IST.
describe.each<Lang>(['hi', 'en', 'gu', 'kn'])('cancelled birth-place edit (%s)', (lang) => {
  test.each(['M', 'L'])('a later rename preserves the chart on reload at size %s', async (size) => {
    const saved = await addPerson(AARAV);
    await AsyncStorage.setItem('@vedansh/font-scale', size);
    const dimensions = jest.spyOn(require('react-native'), 'useWindowDimensions')
      .mockReturnValue({ width: 320, height: 640, scale: 2, fontScale: 1.8 });
    let tree!: TestRenderer.ReactTestRenderer;
    async function mount() {
      await act(async () => {
        tree = TestRenderer.create(
          <FontScaleProvider><ThemeProvider><GitaLanguageProvider initialLang={lang}>
            {kundaliScreen}
          </GitaLanguageProvider></ThemeProvider></FontScaleProvider>
        );
      });
    }
    const lagnaRow = () => tree.root.findByProps({ testID: 'kundali-summary-lagna' })
      .findAllByType(Text).map(node => node.props.children).join(' ');
    try {
      await mount();
      const originalLagna = lagnaRow();
      await press(tree, 'Edit birth details');
      await press(tree, 'Birth city, Ujjain');
      act(() => tree.root.findByProps({ testID: 'kundali-city-search' }).props.onChangeText('North Lakhimpur'));
      await press(tree, 'Select North Lakhimpur, Lakhimpur, Assam, pincode 787001 birth place');
      expect(tree.root.findByProps({ testID: 'kundali-city-button' }).props.accessibilityLabel)
        .toBe('Birth city, North Lakhimpur · 787001, Assam');
      await press(tree, 'Cancel editing');
      expect(lagnaRow()).toBe(originalLagna);

      await press(tree, 'Manage birth details');
      const reopenedCity = tree.root.findByProps({ testID: 'kundali-city-button' }).props.accessibilityLabel;
      act(() => tree.root.findByProps({ accessibilityLabel: 'Birth name' }).props.onChangeText('Renamed fixture'));
      await press(tree, 'Generate Kundali');
      act(() => tree.unmount());
      __resetBirthProfileStoreForTests();
      await mount();
      const roster = JSON.parse((await AsyncStorage.getItem(BIRTH_PROFILES_STORAGE_KEY))!);
      expect({ reopenedCity, roster, lagna: lagnaRow() }).toEqual({
        reopenedCity: 'Birth city, Ujjain',
        roster: { activeId: saved!.id, people: [{ ...saved, name: 'Renamed fixture' }] },
        lagna: originalLagna,
      });
    } finally {
      act(() => tree?.unmount());
      dimensions.mockRestore();
    }
  });
});

test('Kundali: removing one of two people lands on the survivor, not the blank form', async () => {
  await addPerson(AARAV);
  await addPerson(MEERA);
  const tree = render(kundaliScreen);

  await press(tree, 'Edit birth details');
  await removeAndConfirm(tree);

  const body = textOf(tree);
  expect(body).toContain('Aarav');
  expect(body).not.toContain('Create your Kundali');
  expect(tree.root.findAllByProps({ accessibilityLabel: 'Show Kundali for Meera' })).toHaveLength(0);
  expect(
    tree.root.findByProps({ accessibilityLabel: 'Show Kundali for Aarav' }).props.accessibilityState
      .selected
  ).toBe(true);
  act(() => tree.unmount());
});

test('Kundali: removing the LAST person returns the blank create form', async () => {
  await addPerson(AARAV);
  const tree = render(kundaliScreen);

  await press(tree, 'Edit birth details');
  await removeAndConfirm(tree);

  expect(textOf(tree)).toContain('Create your Kundali');
  // Nobody left to switch to, so the switcher disappears with them.
  expect(tree.root.findAllByProps({ accessibilityLabel: 'Person switcher' })).toHaveLength(0);
  act(() => tree.unmount());
});

test('Rashifal: switching person adopts THAT person’s natal Moon sign and says whose it is', async () => {
  await addPerson(AARAV);
  await addPerson(MEERA);

  const tree = render(rashifalScreen);
  let body = textOf(tree);
  expect(body).toContain('From Meera’s Kundali');
  expect(body).toContain(moonSign(MEERA));

  await press(tree, 'Show Rashifal for Aarav');
  body = textOf(tree);
  expect(body).toContain('From Aarav’s Kundali');
  expect(body).toContain(moonSign(AARAV));
  // Still guidance, never certainty — the shipped framing survives the switch.
  expect(body).toContain('not a certain prediction');
  act(() => tree.unmount());
});

test('Kundali: at the cap the add chip is replaced by a sentence, not a failing save', async () => {
  for (let index = 0; index < MAX_PEOPLE; index += 1) {
    await addPerson({ ...AARAV, name: `Person ${index + 1}` });
  }
  const tree = render(kundaliScreen);

  expect(tree.root.findAllByProps({ accessibilityLabel: 'Add another person' })).toHaveLength(0);
  expect(textOf(tree)).toContain(`Up to ${MAX_PEOPLE} people can be saved`);
  // Everyone saved is still reachable — the cap hides the door, not the roster.
  expect(tree.root.findByProps({ accessibilityLabel: 'Show Kundali for Person 1' })).toBeTruthy();
  expect(tree.root.findByProps({ accessibilityLabel: `Show Kundali for Person ${MAX_PEOPLE}` })).toBeTruthy();
  act(() => tree.unmount());
});

/**
 * PanchangScreen is not rendered under Jest (it is source-inspected in
 * KundaliExperience for the same reason — it pulls the whole panchang stack), so
 * the landing's switcher position is pinned structurally: the chips must sit
 * ABOVE the Rashifal block they change, not below it.
 */
/**
 * The SAVED branch of `JyotishLanding` alone. Scoping matters: since §51c the
 * guest and error branches render the same tile grid, so an unscoped
 * `indexOf('jyotishTileGrid')` finds the guest branch — which sits earlier in
 * the file than the saved branch's switcher and inverts the assertion.
 */
function savedLandingSource(): string {
  const fs = require('node:fs') as typeof import('node:fs');
  const path = require('node:path') as typeof import('node:path');
  const source = fs.readFileSync(path.resolve(__dirname, '..', 'PanchangScreen.tsx'), 'utf8');
  const start = source.indexOf("if (loadState === 'saved'");
  const end = source.indexOf('<JyotishShareSheet');
  expect(start).toBeGreaterThan(-1);
  expect(end).toBeGreaterThan(start);
  return source.slice(start, end);
}

test('Jyotish landing: the switcher renders above everything it changes', () => {
  const source = savedLandingSource();

  const switcher = source.indexOf('labelEn="Whose Jyotish"');
  const guidanceRows = source.indexOf('showContext="summary"');
  const gallery = require('node:fs').readFileSync(require('node:path').resolve(__dirname, '../../components/JyotishLandingGallery.tsx'), 'utf8');
  const childSlot = gallery.indexOf('{children}');
  const tileGrid = gallery.indexOf('testID="jyotish-gallery"');

  expect(switcher).toBeGreaterThan(-1);
  // Since §51c the chips govern the tile readings too, not just the card — so
  // they must precede BOTH, or a switch leaves stale readings on screen.
  expect(guidanceRows).toBeGreaterThan(switcher);
  expect(childSlot).toBeGreaterThan(-1);
  expect(tileGrid).toBeGreaterThan(childSlot);
});

test('Jyotish landing: + जोड़ें opens the blank add form, never the edit form', () => {
  const fs = require('node:fs') as typeof import('node:fs');
  const path = require('node:path') as typeof import('node:path');
  const source = fs.readFileSync(path.resolve(__dirname, '..', 'PanchangScreen.tsx'), 'utf8');
  expect(source).toContain("rootNav.navigate('Kundali', { newPerson: true })");
});

/**
 * §51c deleted the page header, the per-item section labels and the chart-glance
 * card. Each one was removed for a stated reason (a duplicated date, a label
 * introducing one item, four competing CTAs), so a re-introduction should fail
 * here rather than quietly re-grow the 1,645 dp scroll.
 */
test('Jyotish landing: the §51c chrome stays deleted', () => {
  const landing = savedLandingSource();

  // No page title and no date: the landing only ever shows today, and the card
  // eyebrow already says whose chart the reading came from.
  expect(landing).not.toContain('आज आपका ज्योतिष');
  expect(landing).not.toContain('formatFullDate');
  // No label introducing a single item. Matched as sectionLabel CALLS, not bare
  // strings — "आपकी कुंडली" also occurs inside the गोचर tile's fallback copy,
  // which is body text and must survive.
  for (const label of [
    "sectionLabel('आज का राशिफल'",
    "sectionLabel('आपकी कुंडली'",
    "sectionLabel('गोचर'",
    "sectionLabel('मिलान'",
  ]) {
    expect(landing).not.toContain(label);
  }
  // The chart glance and its competing CTAs are gone; Edit and the full reading
  // live on KundaliScreen, which already offers both.
  expect(landing).not.toContain('jyotishFactGrid');
  expect(landing).not.toContain('onEditKundali');
  expect(landing).not.toContain('onOpenReport');
});

test('Rashifal: with a single person the switcher is absent and the wording stays "your Kundali"', async () => {
  await addPerson(AARAV);
  const tree = render(rashifalScreen);
  expect(tree.root.findAllByProps({ accessibilityLabel: 'Person switcher' })).toHaveLength(0);
  const body = textOf(tree);
  expect(body).toContain('From your Kundali');
  expect(body).not.toContain('From Aarav’s Kundali');
  act(() => tree.unmount());
});
