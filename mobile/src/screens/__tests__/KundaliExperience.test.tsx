import assert from 'node:assert/strict';
import { ShareProvider } from '@/utils/shareVerse';
import fs from 'node:fs';
import path from 'node:path';
import React, * as mockReact from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { Modal, StyleSheet, Text, View as mockView } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import CalendarDatePicker from '@/components/CalendarDatePicker';
import TextField from '@/components/TextField';

import { GitaLanguageProvider } from '@/data/gita/language';
import { library } from '@/data/texts';
import { buildEntryStartTarget } from '@/navigation/entryRoutes';
import {
  computeKundali,
  getCurrentDasha,
  GRAHA_NAMES_EN,
  RASHI_NAMES_EN,
  RASHI_NAMES_WESTERN,
} from '@/panchang/kundali';
import {
  birthProfileToInput,
  parseStoredBirthProfile,
  validateBirthProfile,
} from '@/panchang/useKundali';
import { GRAHA_BEEJ_JAPA_ID } from '@/data/japam/grahaBeej';

const mockNavigation = {
  goBack: jest.fn(),
  navigate: jest.fn(),
};

const mockProfile = {
  name: 'Aarav',
  date: '1992-08-14',
  time: '05:42',
  cityId: 'ujjain',
};

let mockChart = computeKundali({
  date: new Date('1992-08-14T00:12:00.000Z'),
  latitude: 23.1765,
  longitude: 75.7885,
  elevation: 500,
  timezone: 'Asia/Kolkata',
});

// Opening a share mounts the provider's festival-tag resolver; it reads the panchang engine this suite mocks.
jest.mock('@/components/TimelyTagsResolver', () => ({ __esModule: true, default: () => null }));
// The unsaved-changes guard reaches Back through usePreventRemove: capture what
// each render registers so a test can play a Back press against it.
let mockPrevent: { enabled: boolean; onBack: (event: { data: { action: unknown } }) => void } = {
  enabled: false,
  onBack: () => undefined,
};
jest.mock('@react-navigation/native', () => ({
  useFocusEffect: jest.fn(),
  useIsFocused: () => true,
  useNavigation: () => mockNavigation,
  usePreventRemove: (enabled: boolean, onBack: (event: { data: { action: unknown } }) => void) => {
    mockPrevent = { enabled, onBack };
  },
}));

jest.mock('expo-linear-gradient', () => ({
  LinearGradient: ({ children, ...props }: React.PropsWithChildren<Record<string, unknown>>) =>
    mockReact.createElement(mockView, props, children),
}));

jest.mock('react-native-view-shot', () => ({
  captureRef: jest.fn(() => Promise.resolve('file://jyotish-share.png')),
}));

jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(() => Promise.resolve(true)),
  shareAsync: jest.fn(() => Promise.resolve()),
}));

// One saved person — the shipped single-profile shape, now expressed as a
// one-entry roster. The multi-person behaviour is covered by
// MultiProfileJyotish.test.tsx against the real store.
const mockPerson = { id: 'p-test-1', ...mockProfile };
const mockAddPerson = jest.fn().mockResolvedValue(true);
const mockSaveProfile = jest.fn(() => Promise.resolve());

jest.mock('@/panchang/useKundali', () => ({
  ...jest.requireActual('@/panchang/useKundali'),
  useKundali: () => ({
    profile: mockPerson,
    chart: mockChart,
    hydrated: true,
    loadState: 'saved',
    people: [mockPerson],
    activeId: mockPerson.id,
    activePerson: mockPerson,
    canAddPerson: true,
    saveProfile: mockSaveProfile,
    clearProfile: jest.fn(),
    reloadProfile: jest.fn(),
    selectPerson: jest.fn(),
    addPerson: mockAddPerson,
    updatePerson: jest.fn(),
    removePerson: jest.fn(),
  }),
}));

const KundaliScreen = jest.requireActual<typeof import('../KundaliScreen')>(
  '../KundaliScreen'
).default;
const RashifalScreen = jest.requireActual<typeof import('../RashifalScreen')>(
  '../RashifalScreen'
).default;

const renderedTrees: TestRenderer.ReactTestRenderer[] = [];
afterEach(() => {
  act(() => renderedTrees.splice(0).forEach((tree) => tree.unmount()));
  jest.useRealTimers();
});

function render(node: React.ReactElement, lang: 'en' | 'gu' | 'kn' | 'mr' | 'te' = 'en'): TestRenderer.ReactTestRenderer {
  let tree!: TestRenderer.ReactTestRenderer;
  act(() => {
    tree = TestRenderer.create(
      <SafeAreaInsetsContext.Provider value={{top:0,bottom:0,left:0,right:0}}>
        <GitaLanguageProvider initialLang={lang}><ShareProvider>{node}</ShareProvider></GitaLanguageProvider>
      </SafeAreaInsetsContext.Provider>
    );
  });
  renderedTrees.push(tree);
  return tree;
}

function periodDate(date: Date): string {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

test('city search stays inside a padded host and still filters, selects and dismisses', () => {
  const tree = render(<KundaliScreen navigation={mockNavigation as any} route={{ key: 'city-layout', name: 'Kundali', params: { editing: true } } as any} />);
  act(() => tree.root.findByProps({ testID: 'kundali-city-button' }).props.onPress());
  const input = tree.root.findAllByType(TextField).find(node => node.props.testID === 'kundali-city-search')!;
  // Search geometry belongs to a host; a 100%-wide TextField must not carry
  // extra outer margins (which clipped its trailing edge in the native sheet).
  expect(StyleSheet.flatten(input.props.style).marginHorizontal).toBeUndefined();
  expect(StyleSheet.flatten(input.parent!.props.style).paddingHorizontal).toBe(24);
  act(() => input.props.onChangeText('Ujjain'));
  const result = tree.root.findByProps({ accessibilityLabel: 'Select Ujjain birth city' });
  act(() => result.props.onPress());
  expect(tree.root.findAllByType(Modal).some(node => node.props.visible && node.props.accessibilityViewIsModal)).toBe(false);
  expect(tree.root.findByProps({ testID: 'kundali-city-button' }).props.accessibilityLabel).toContain('Ujjain');
});

test('the birth-place sheet finds a town the city list never had, and saves it with its own coordinates', async () => {
  // Reported Nov 2026: North Lakhimpur (Assam) was findable as the Panchang location
  // but not as a Kundali birth place — this sheet searched the 394 bundled cities only.
  mockSaveProfile.mockClear();
  const tree = render(<KundaliScreen navigation={mockNavigation as any} route={{ key: 'town', name: 'Kundali', params: { editing: true } } as any} />);
  act(() => tree.root.findByProps({ testID: 'kundali-city-button' }).props.onPress());
  const input = tree.root.findAllByType(TextField).find(node => node.props.testID === 'kundali-city-search')!;
  act(() => input.props.onChangeText('North Lakhimpur'));
  const town = tree.root.findByProps({ accessibilityLabel: 'Select North Lakhimpur, Lakhimpur, Assam, pincode 787001 birth place' });
  act(() => town.props.onPress());
  expect(tree.root.findByProps({ testID: 'kundali-city-button' }).props.accessibilityLabel)
    .toBe('Birth city, North Lakhimpur · 787001, Assam');

  // Re-opening marks the town as selected, and its bare pincode row too (one pin- id).
  act(() => tree.root.findByProps({ testID: 'kundali-city-button' }).props.onPress());
  const reopened = tree.root.findAllByType(TextField).find(node => node.props.testID === 'kundali-city-search')!;
  act(() => reopened.props.onChangeText('North Lakhimpur'));
  expect(tree.root.findByProps({ accessibilityLabel: 'Select North Lakhimpur, Lakhimpur, Assam, pincode 787001 birth place' })
    .props.accessibilityState).toEqual({ selected: true });
  act(() => reopened.props.onChangeText('787001'));
  const pincodeRow = tree.root.findAllByProps({ accessibilityRole: 'radio' })
    .find(node => typeof node.props.accessibilityLabel === 'string' && node.props.accessibilityLabel.startsWith('Select pincode 787001, Lakhimpur'))!;
  expect(pincodeRow.props.accessibilityState).toEqual({ selected: true });
  act(() => tree.root.findByProps({ accessibilityLabel: 'Close city picker' }).props.onPress());

  await act(async () => {
    await tree.root.findByProps({ testID: 'kundali-generate-button' }).props.onPress();
  });
  expect(mockSaveProfile).toHaveBeenCalledTimes(1);
  const saved = (mockSaveProfile.mock.calls[0] as unknown[])[0] as { cityId: string; place?: { latitude: number; longitude: number } };
  expect(saved.cityId).toBe('pin-787001');
  expect(saved.place?.latitude).toBeCloseTo(27.24, 1);
  expect(saved.place?.longitude).toBeCloseTo(94.12, 1);
});

test('the birth-place sheet answers an unmatched name instead of showing an empty list', () => {
  const tree = render(<KundaliScreen navigation={mockNavigation as any} route={{ key: 'town-miss', name: 'Kundali', params: { editing: true } } as any} />);
  act(() => tree.root.findByProps({ testID: 'kundali-city-button' }).props.onPress());
  const input = tree.root.findAllByType(TextField).find(node => node.props.testID === 'kundali-city-search')!;
  act(() => input.props.onChangeText('N Lakhimpur'));
  expect(textOf(tree)).toContain('No place found — check the spelling, try a nearby town, or type the pincode.');
});

function textOf(tree: TestRenderer.ReactTestRenderer): string {
  return tree.root
    .findAllByType(Text)
    .map((node) => node.props.children)
    .flat(Number.POSITIVE_INFINITY)
    .join(' ');
}

test.each(['gu', 'kn', 'mr', 'te'] as const)('shows regional Dasha dates, both progress bars and the placement in %s', lang => {
  const tree = render(
    <KundaliScreen navigation={mockNavigation as any} route={{ key: 'Kundali-test', name: 'Kundali' } as any} />,
    lang
  );
  act(() => tree.root.findByProps({ testID: 'kundali-tab-dasha' }).props.onPress());
  const copy = textOf(tree);
  const phrase = {
    gu: 'આ સમયગાળાના વિષયો આ સ્થાનને આધારે',
    kn: 'ಈ ಅವಧಿಯ ವಿಷಯಗಳನ್ನು ಅರ್ಥೈಸುವುದು',
    mr: 'या काळातील विषयांचा विचार करतात',
    te: 'ఈ కాలానికి సంబంధించిన అంశాలను అర్థం చేసుకుంటారు',
  }[lang];
  expect(copy).toContain(phrase);
  expect(copy).toContain({ gu: 'ભાવમાં (', kn: 'ಭಾವದಲ್ಲಿ (', mr: 'भावात (', te: 'భావంలో (' }[lang]);
  const current = getCurrentDasha(mockChart, new Date())!;
  const { regionalPeriods } = jest.requireActual<typeof import('@/utils/regionalPeriods')>('@/utils/regionalPeriods');
  const periods = regionalPeriods(lang, mockChart);
  for (const p of [current.maha, current.antar!]) {
    expect(copy).toContain(periods.date(p.start));
    expect(copy).toContain(periods.date(p.end));
  }
  expect(copy).not.toMatch(/\b\d+ [ymd]\b/);
  for (const level of ['maha', 'antar']) {
    assert.ok(tree.root.findByProps({ testID: 'dasha-progress-' + level }));
  }
  const door = tree.root.findByProps({ testID: 'dasha-guide-door' });
  expect(door.props.accessibilityLabel).toBe(periods.openGuide(current.maha.lord));
  act(() => door.props.onPress());
  expect(mockNavigation.navigate).toHaveBeenCalledWith('DashaGuide', { lord: current.maha.lord });
});

test('chart planet opens the same adult detail without switching tabs or clearing the selected view', () => {
  const navigation = { ...mockNavigation, push: jest.fn() };
  const tree = render(<KundaliScreen navigation={navigation as any} route={{ key: 'glance', name: 'Kundali' } as any} />);
  const press = (testID: string) => act(() => tree.root.findByProps({ testID }).props.onPress());
  const selection = ['kundali-tab-chart', 'kundali-origin-sun', 'kundali-view-south', 'kundali-glance-houses'];
  selection.forEach(press);
  press('kundali-glance-birth-moon');
  expect(navigation.push).toHaveBeenCalledWith('KundaliDetail', { personId: mockPerson.id, view: 'graha', graha: 'moon' });
  for (const testID of selection) expect(tree.root.findByProps({ testID }).props.accessibilityState.selected).toBe(true);
});

test('Kundali result leads with plain-language insights and exposes all expert tabs', () => {
  const tree = render(
    <KundaliScreen
      navigation={mockNavigation as any}
      route={{ key: 'Kundali-test', name: 'Kundali' } as any}
    />
  );

  let text = textOf(tree);
  assert.ok(text.includes('Your three birth signs'));
  assert.ok(text.includes('Aarav'));
  for (const label of ['Overview tab', 'Chart tab', 'Grahas tab', 'Dasha tab']) assert.ok(tree.root.findByProps({ accessibilityLabel: label }));
  for (const anchor of ['lagna', 'moon', 'nakshatra']) assert.ok(tree.root.findByProps({ testID: `kundali-summary-${anchor}` }));
  act(() => tree.root.findByProps({ accessibilityLabel: 'Chart tab' }).props.onPress());
  assert.equal(tree.root.findByProps({ testID: 'kundali-view-picture' }).props.accessibilityState.selected, true);
  act(() => tree.root.findByProps({ testID: 'kundali-view-topics' }).props.onPress());
  act(() => tree.root.findByProps({ accessibilityLabel: 'Grahas tab' }).props.onPress());
  assert.ok(textOf(tree).includes('Your nine grahas'));
  for (const position of mockChart.grahas) assert.ok(tree.root.findByProps({ testID: `kundali-graha-${position.graha}` }));
  act(() => tree.root.findByProps({ accessibilityLabel: 'Chart tab' }).props.onPress());
  assert.equal(tree.root.findByProps({ testID: 'kundali-view-picture' }).props.accessibilityState.selected, true);

  act(() => {
    tree.root.findByProps({ accessibilityLabel: 'Dasha tab' }).props.onPress();
  });
  text = textOf(tree);
  assert.ok(text.includes('Vimshottari Dasha'));
  assert.ok(text.includes('Explore the current period, its progress, and the timeline ahead.'));
  assert.ok(!text.includes('not an event guarantee'));
  // The Mahadasha lord's beej mantra opens its japam counter.
  const mahaLord = getCurrentDasha(mockChart, new Date())!.maha.lord;
  mockNavigation.navigate.mockClear();
  act(() => {
    tree.root.findByProps({ testID: 'dasha-beej-japa' }).props.onPress();
  });
  expect(mockNavigation.navigate).toHaveBeenCalledWith('HomeTab', {
    screen: 'JapamCounter',
    params: { mantraId: GRAHA_BEEJ_JAPA_ID[mahaLord] },
  });
  // The running Mahadasha's guide door (design.md §51e) replaces any inline upay.
  assert.equal(tree.root.findAllByProps({ testID: 'dasha-practice' }).length, 0);
  const door = tree.root.findByProps({ testID: 'dasha-guide-door' });
  assert.equal(door.props.accessibilityLabel, `Understand the ${GRAHA_NAMES_EN[mahaLord]} Mahadasha: what it means, what to do, and why`);
  assert.ok(text.includes('Understand this Mahadasha'));
  mockNavigation.navigate.mockClear();
  act(() => door.props.onPress());
  expect(mockNavigation.navigate).toHaveBeenCalledWith('DashaGuide', { lord: mahaLord });
  // The running and every upcoming Mahadasha open their guide from the
  // timeline; a period that has ended offers no action.
  const rightNow = Date.now();
  const endedPeriods = mockChart.vimshottari.filter((period) => period.end.getTime() <= rightNow);
  const openPeriods = mockChart.vimshottari.filter((period) => period.end.getTime() > rightNow);
  assert.ok(endedPeriods.length > 0 && openPeriods.length > 1, 'fixture has ended, running and upcoming Mahadashas');
  for (const period of endedPeriods) {
    assert.equal(tree.root.findAllByProps({ testID: `dasha-timeline-guide-${period.lord}` }).length, 0, `${period.lord} has ended`);
  }
  for (const period of openPeriods) {
    assert.ok(tree.root.findByProps({ testID: `dasha-timeline-guide-${period.lord}` }), `${period.lord} is running or ahead`);
  }
  const nextLord = openPeriods.find((period) => period.lord !== mahaLord)!.lord;
  mockNavigation.navigate.mockClear();
  act(() => tree.root.findByProps({ testID: `dasha-timeline-guide-${nextLord}` }).props.onPress());
  expect(mockNavigation.navigate).toHaveBeenCalledWith('DashaGuide', { lord: nextLord });
  // PRD-20 Phase 4: the period reading sits above the timeline, structural only.
  assert.ok(text.includes('Reading this period'));
  assert.ok(text.includes('Tradition links'));
  assert.ok(text.includes('tradition reads this period’s themes through that placement'));
  assert.ok(text.includes('CURRENT PERIOD'));
  assert.ok(text.includes('elapsed'));
  assert.ok(text.includes('left'));
  assert.ok(text.includes('Now'));
  // Two levels are both "Now" at once (e.g. Rahu chip inside a Mercury
  // Mahadasha row), so each level must be visibly named or the pair reads
  // as a contradiction.
  assert.ok(text.includes('The nine Antardashas within this Mahadasha'));
  assert.ok(text.includes('MAHADASHA TIMELINE'));
  assert.ok(tree.root.findByProps({ testID: 'dasha-progress-maha' }));
  assert.ok(tree.root.findByProps({ testID: 'dasha-progress-antar' }));
  assert.ok(tree.root.findByProps({ accessibilityLabel: 'Full Mahadasha timeline' }));
  const currentDashaLabel = tree.root.findAll((node) =>
    typeof node.props.accessibilityLabel === 'string'
    && node.props.accessibilityLabel.startsWith('Current Dasha,')
  );
  assert.ok(currentDashaLabel.length > 0);

  // Both nested periods run at once, so the card shows each with its own
  // dates and progress — a Rahu Antardasha once read as the full 17-year
  // Mercury window because a single unlabelled bar tracked the Mahadasha.
  const dasha = getCurrentDasha(mockChart, new Date())!;
  assert.ok(dasha.antar);
  const label = currentDashaLabel[0].props.accessibilityLabel as string;
  assert.ok(
    label.includes(
      `Mahadasha ${periodDate(dasha.maha.start)} to ${periodDate(dasha.maha.end)}`
    )
  );
  assert.ok(
    label.includes(
      `Antardasha ${periodDate(dasha.antar!.start)} to ${periodDate(dasha.antar!.end)}`
    )
  );
  assert.ok(text.includes(periodDate(dasha.antar!.end)));

  const spanOf = (period: { start: Date; end: Date }) =>
    (Date.now() - period.start.getTime()) / (period.end.getTime() - period.start.getTime());
  const barValue = (testID: string) =>
    tree.root.findByProps({ testID }).props.accessibilityValue.now as number;
  assert.ok(Math.abs(barValue('dasha-progress-maha') - Math.round(spanOf(dasha.maha) * 100)) <= 1);
  assert.ok(Math.abs(barValue('dasha-progress-antar') - Math.round(spanOf(dasha.antar!) * 100)) <= 1);
  // A Mahadasha always spans all nine of its Antardashas, so the two bars are
  // genuinely different measurements — each must track its own window.
  assert.ok(
    dasha.antar!.end.getTime() - dasha.antar!.start.getTime()
    < dasha.maha.end.getTime() - dasha.maha.start.getTime()
  );

  act(() => {
    tree.root.findByProps({ accessibilityLabel: 'Share your Kundali' }).props.onPress();
  });
  assert.ok(tree.root.findByProps({ accessibilityLabel: 'Share your Kundali image preview' }));
  assert.ok(textOf(tree).includes('Review it before sharing'));
});

test('compact Kundali tabs stay on one scrollable line and reveal a linked Gochar tab', () => {
  const native = jest.requireActual<typeof import('react-native')>('react-native');
  const dimensions = jest.spyOn(native, 'useWindowDimensions').mockReturnValue({ width: 320, height: 640, scale: 2, fontScale: 1.8 });
  try {
    const tree = render(<KundaliScreen navigation={mockNavigation as any} route={{ key: 'tabs', name: 'Kundali' } as any} />);
    const rail = tree.root.findByProps({ testID: 'kundali-result-tabs' });
    expect(rail.props.horizontal).toBe(true);
    const tab = (id: string) => tree.root.findByProps({ testID: 'kundali-tab-' + id });
    const scrollTo = jest.spyOn(rail.instance, 'scrollTo');
    const layout = (x: number, width: number) => ({ nativeEvent: { layout: { x, width } } });
    act(() => {
      rail.props.onLayout(layout(0, 280));
      rail.props.onContentSizeChange(430, 48);
      tab('overview').props.onLayout(layout(0, 100));
      tab('gochar').props.onLayout(layout(340, 90));
    });
    expect(StyleSheet.flatten(tab('gochar').props.style).flexShrink).toBe(0);
    // The native mock shares scrollTo across the outer page and both horizontal rows.
    scrollTo.mockClear();
    act(() => tree.root.findByProps({ testID: 'gochar-teaser' }).props.onPress());
    expect(scrollTo).toHaveBeenCalledWith({ x: 150, animated: false });
    scrollTo.mockClear();
    act(() => rail.props.onLayout(layout(0, 320)));
    expect(scrollTo).toHaveBeenCalledWith({ x: 110, animated: false });
    scrollTo.mockClear();
    act(() => tab('overview').props.onPress());
    expect(scrollTo).toHaveBeenCalledWith({ x: 0, animated: false });
  } finally { dimensions.mockRestore(); }
});

test('compact enlarged-text Dasha keeps both progress captions within the card', () => {
  const native = jest.requireActual<typeof import('react-native')>('react-native');
  const dimensions = jest.spyOn(native, 'useWindowDimensions').mockReturnValue({ width: 320, height: 640, scale: 2, fontScale: 1.8 });
  try {
    const tree = render(<KundaliScreen navigation={mockNavigation as any} route={{ key: 'Kundali-compact', name: 'Kundali' } as any} />);
    act(() => tree.root.findByProps({ accessibilityLabel: 'Dasha tab' }).props.onPress());
    for (const key of ['maha', 'antar']) {
      const row = tree.root.findByProps({ testID: `dasha-progress-labels-${key}` });
      assert.equal(native.StyleSheet.flatten(row.props.style).flexDirection, 'column');
    }
  } finally { dimensions.mockRestore(); }
});

test('Daily Rashifal uses the saved Moon sign and remains guidance, not certainty', () => {
  const tree = render(
    <RashifalScreen
      navigation={mockNavigation as any}
      route={{ key: 'Rashifal-test', name: 'Rashifal', params: undefined } as any}
    />
  );

  const moon = mockChart.grahas.find((position) => position.graha === 'moon')!;
  act(() => {
    tree.root.findByProps({ accessibilityLabel: 'Change Moon sign' }).props.onPress();
  });
  const selected = tree.root.findByProps({
    accessibilityLabel: `${RASHI_NAMES_EN[moon.rashiIndex]}, ${RASHI_NAMES_WESTERN[moon.rashiIndex]} Moon sign`,
  });
  assert.equal(selected.props.accessibilityState.selected, true);

  act(() => tree.root.findByProps({ testID: 'rashifal-summary-toggle' }).props.onPress());
  const text = textOf(tree);
  assert.ok(text.includes('not a certain prediction'));
  assert.ok(text.includes('Favour'));
  assert.ok(text.includes('Pause'));
  assert.ok(text.includes('Reflect'));
  assert.ok(text.includes('bhava'));
  assert.ok(text.includes('Aquarius') || text.includes('Aries') || text.includes('Taurus')
    || text.includes('Gemini') || text.includes('Cancer') || text.includes('Leo')
    || text.includes('Virgo') || text.includes('Libra') || text.includes('Scorpio')
    || text.includes('Sagittarius') || text.includes('Capricorn') || text.includes('Pisces'));

  act(() => {
    tree.root.findByProps({ accessibilityLabel: 'Share today’s Rashifal' }).props.onPress();
  });
  assert.ok(
    tree.root.findAll((node) =>
      typeof node.props.accessibilityLabel === 'string'
      && node.props.accessibilityLabel.endsWith('Rashifal image preview')
    ).length > 0
  );
  assert.ok(textOf(tree).includes('No name or birth details are included'));
});

test('personal reading layers only on the natal Moon sign, never on a manual pick', () => {
  const tree = render(
    <RashifalScreen
      navigation={mockNavigation as any}
      route={{ key: 'Rashifal-test', name: 'Rashifal', params: undefined } as any}
    />
  );

  const moon = mockChart.grahas.find((position) => position.graha === 'moon')!;
  act(() => tree.root.findByProps({ testID: 'rashifal-summary-toggle' }).props.onPress());
  let text = textOf(tree);
  assert.ok(text.includes('Personal reading'), 'natal selection carries the personal chip');
  assert.ok(text.includes('Tara bala'), 'natal selection shows tara bala');
  assert.ok(text.includes('from Lagna'), 'natal selection shows dual house context');

  // Pick a different sign manually — every personal extra must disappear.
  act(() => {
    tree.root.findByProps({ accessibilityLabel: 'Change Moon sign' }).props.onPress();
  });
  const otherIndex = (moon.rashiIndex + 1) % 12;
  act(() => {
    tree.root
      .findByProps({
        accessibilityLabel: `${RASHI_NAMES_EN[otherIndex]}, ${RASHI_NAMES_WESTERN[otherIndex]} Moon sign`,
      })
      .props.onPress();
  });
  text = textOf(tree);
  assert.ok(!text.includes('Personal reading'));
  assert.ok(!text.includes('Tara bala'));
  assert.ok(!text.includes('from Lagna'));
  assert.ok(!text.includes('Dasha note'));
});

test('detailed Rashifal expands life areas, explains their basis and shares the selected day without personal data', () => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date('2026-09-07T10:00:00Z'));
  const tree = render(<RashifalScreen navigation={mockNavigation as any}
    route={{ key: 'Rashifal-detail', name: 'Rashifal' } as any} />);
  const press = (testID: string) => act(() => tree.root.findByProps({ testID }).props.onPress());
  const Reading = jest.requireActual<typeof import('@/components/RashifalLifeAreas')>('@/components/RashifalLifeAreas').default;
  assert.equal(tree.root.findByProps({ testID: 'rashifal-summary-toggle' }).props.accessibilityState.expanded, false);
  assert.ok(tree.root.findByProps({ testID: 'rashifal-body-relationships' }));
  press('rashifal-area-work');
  assert.equal(tree.root.findAllByProps({ testID: 'rashifal-body-relationships' }).length, 0);
  assert.ok(tree.root.findByProps({ testID: 'rashifal-body-work' }));
  press('rashifal-basis-work');
  assert.ok(textOf(tree).includes('from Lagna'));
  const initial = tree.root.findByType(Reading).props.reading;
  assert.equal(initial.dateKey, '2026-09-07');
  press('rashifal-day-1');
  assert.equal(tree.root.findByType(Reading).props.reading.dateKey, '2026-09-08');
  assert.equal(tree.root.findAllByProps({ testID: 'rashifal-body-work' }).length, 0, 'date change resets expansion');
  act(() => tree.root.findByProps({ accessibilityLabel: 'Share selected day’s Rashifal' }).props.onPress());
  const ShareCard = jest.requireActual<typeof import('@/components/JyotishShareCard')>('@/components/JyotishShareCard').default;
  const shared = tree.root.findByType(ShareCard).props;
  assert.equal(shared.guidance.dateKey, '2026-09-08');
  assert.ok(!('taraBala' in shared.guidance));
  assert.ok(!('lagnaRashiIndex' in shared.guidance));
  press('rashifal-day--1');
  assert.equal(tree.root.findByType(Reading).props.reading.dateKey, '2026-09-06');
  assert.equal(tree.root.findAllByType(ShareCard).length, 0, 'changing day closes the share preview');
  act(() => tree.unmount());
  jest.useRealTimers();
});

test.each(['hi', 'en', 'gu', 'kn'] as const)('detailed reading follows the %s script for prose, labels and expanded basis', (lang) => {
  const { computeDetailedRashifal } = jest.requireActual<typeof import('@/panchang/rashifalReading')>('@/panchang/rashifalReading');
  const { meaningByLang, contentByLang } = jest.requireActual<typeof import('@/utils/localize')>('@/utils/localize');
  const Reading = jest.requireActual<typeof import('@/components/RashifalLifeAreas')>('@/components/RashifalLifeAreas').default;
  const reading = computeDetailedRashifal(new Date('2026-09-07T10:00:00Z'), 4);
  const tree = render(<Reading reading={reading} lang={lang} />);
  const area = reading.areas[0];
  assert.ok(textOf(tree).includes(contentByLang(lang, area.title.hi, area.title.en)));
  assert.ok(textOf(tree).includes(meaningByLang(lang, area.body.hi, area.body.en)));
  act(() => tree.root.findByProps({ testID: 'rashifal-basis-relationships' }).props.onPress());
  assert.ok(textOf(tree).includes(meaningByLang(lang, area.evidence[0].description.hi, area.evidence[0].description.en)));
  // Danda punctuation is intentionally shared by Indic scripts.
  if (lang !== 'hi') assert.doesNotMatch(textOf(tree), /[\u0900-\u0963\u0966-\u097f]/);
  act(() => tree.unmount());
});

test.each(['gu', 'kn', 'mr', 'te'] as const)('expands six translated Rashifal readings and their personal evidence in %s', lang => {
  const { computeDetailedRashifal } = jest.requireActual<typeof import('@/panchang/rashifalReading')>('@/panchang/rashifalReading');
  const { kannadaTextKitSafe } = jest.requireActual<typeof import('@/utils/kannadaTextKitSafe')>('@/utils/kannadaTextKitSafe');
  const Reading = jest.requireActual<typeof import('@/components/RashifalLifeAreas')>('@/components/RashifalLifeAreas').default;
  const moon = mockChart.grahas.find(p => p.graha === 'moon')!;
  const reading = computeDetailedRashifal(new Date('2026-09-07T10:00:00Z'), moon.rashiIndex, mockChart);
  const tree = render(<Reading reading={reading} lang={lang} />, lang);
  const press = (testID: string) => act(() => tree.root.findByProps({ testID }).props.onPress());
  expect(reading.isPersonal).toBe(true);
  expect(reading.areas).toHaveLength(6);
  for (const [n, area] of reading.areas.entries()) {
    if (n !== 0) press('rashifal-area-' + area.id);
    press('rashifal-basis-' + area.id);
    const copy = textOf(tree);
    expect(copy).toContain({ gu: 'ચંદ્રથી ભાવ', kn: 'ಚಂದ್ರನಿಂದ ಭಾವ', mr: 'चंद्रापासून भाव', te: 'చంద్రుడి నుంచి భావం' }[lang]);
    expect(copy).toContain({ gu: 'લગ્નથી ભાવ', kn: 'ಲಗ್ನದಿಂದ ಭಾವ', mr: 'लग्नापासून भाव', te: 'లగ్నం నుంచి భావం' }[lang]);
    expect(copy).not.toContain(area.body.hi);
    expect(copy).not.toContain(area.step.hi);
    if (lang === 'kn') expect(kannadaTextKitSafe(copy)).toBe(copy);
    if (lang !== 'mr') assert.doesNotMatch(copy, /[\u0900-\u0963\u0966-\u097f]/);
  }
});

test('birth profile parsing is strict and converts India wall time to the correct UTC instant', () => {
  assert.deepEqual(validateBirthProfile(mockProfile), {});
  assert.equal(
    birthProfileToInput(mockProfile).date.toISOString(),
    '1992-08-14T00:12:00.000Z'
  );
  assert.equal(
    parseStoredBirthProfile(JSON.stringify({ ...mockProfile, date: '1992-02-30' })),
    null
  );
  assert.deepEqual(parseStoredBirthProfile(JSON.stringify(mockProfile)), mockProfile);
});

test('every PRD-C practice id resolves through the existing reader dispatcher', () => {
  for (const sourceId of ['navagraha-stotram', 'surya-ashtakam', 'shani-ashtakam']) {
    const entry = library.find((candidate) => candidate.id === sourceId);
    assert.ok(entry, `${sourceId} exists`);
    assert.ok(buildEntryStartTarget(entry), `${sourceId} has a reader route`);
  }
});

test('Panchang mode selector stays fixed above contextual controls', () => {
  const source = fs.readFileSync(path.resolve(__dirname, '..', 'PanchangScreen.tsx'), 'utf8');
  // Both pieces are renderers, placed on the parchment (Vrat & Parv, Jyotish)
  // and on the Panchang sky; in each placement the mode switch comes first.
  const parchmentSelector = source.indexOf('{renderModeSwitch(null)}');
  const contextualHeader = source.indexOf("{panchangTab !== 'jyotish' && renderSystemHeader(null)}");
  const skySelector = source.indexOf('{renderModeSwitch(ink)}');
  const skyHeader = source.indexOf('{renderSystemHeader(ink)}');

  assert.ok(source.includes('ref={panchangSegmentRef}'), 'Panchang mode selector exists');
  assert.ok(contextualHeader >= 0, 'contextual Panchang controls remain hidden in Jyotish');
  assert.ok(
    parchmentSelector >= 0 && parchmentSelector < contextualHeader,
    'primary mode selector renders before contextual controls and cannot jump between modes'
  );
  assert.ok(
    skySelector >= 0 && skySelector < skyHeader,
    'on the Panchang sky the mode selector also renders before the contextual controls'
  );
});


test('Back discards a clock edit before generating from a saved birth time', async () => {
  mockSaveProfile.mockClear();
  const tree = render(<KundaliScreen navigation={mockNavigation as any} route={{ key: 'time', name: 'Kundali', params: { editing: true } } as any} />);
  act(() => tree.root.findByProps({ testID: 'kundali-time-input' }).props.onPress());
  act(() => tree.root.findAllByProps({ accessibilityLabel: 'Increase Hour' }).find(node => node.props.onPress)!.props.onPress());
  expect(tree.root.findByProps({ testID: 'birth-time-confirm' }).props.accessibilityLabel).toBe('Use 06:42');
  act(() => tree.root.findAllByType(Modal).find(node => node.props.transparent && node.props.visible !== false && node.props.animationType === 'fade' && node.props.onRequestClose)!.props.onRequestClose());
  await act(async () => tree.root.findByProps({ testID: 'kundali-generate-button' }).props.onPress());
  expect(mockSaveProfile).toHaveBeenCalledWith(expect.objectContaining({ time: '05:42' }));
});

test('opening the clock for a new Ujjain profile requires explicit confirmation', async () => {
  mockAddPerson.mockClear();
  const tree = render(<KundaliScreen navigation={mockNavigation as any} route={{ key: 'new-time', name: 'Kundali', params: { newPerson: true } } as any} />);
  const press = (testID: string) => act(() => tree.root.findByProps({ testID }).props.onPress());
  press('kundali-date-input');
  act(() => tree.root.findByType(CalendarDatePicker).props.onSelect('1992-08-14'));
  act(() => tree.root.findByType(CalendarDatePicker).props.onClose());
  press('kundali-city-button');
  const search = tree.root.findAllByType(TextField).find(node => node.props.testID === 'kundali-city-search')!;
  act(() => search.props.onChangeText('Ujjain'));
  act(() => tree.root.findByProps({ accessibilityLabel: 'Select Ujjain birth city' }).props.onPress());
  press('kundali-time-input');
  act(() => tree.root.findByProps({ accessibilityLabel: 'Cancel' }).props.onPress());
  await act(async () => tree.root.findByProps({ testID: 'kundali-generate-button' }).props.onPress());
  expect(mockAddPerson).not.toHaveBeenCalled();
  press('kundali-time-input');
  press('birth-time-confirm');
  await act(async () => tree.root.findByProps({ testID: 'kundali-generate-button' }).props.onPress());
  expect(mockAddPerson).toHaveBeenCalledWith(expect.objectContaining({ date: '1992-08-14', cityId: 'ujjain', time: '06:00' }));
});

// W5 — the birth form.
test('birth-form errors are shown in the reading language, never as developer text', async () => {
  const tree = render(<KundaliScreen navigation={mockNavigation as any} route={{ key: 'errors', name: 'Kundali', params: { newPerson: true } } as any} />);
  await act(async () => tree.root.findByProps({ testID: 'kundali-generate-button' }).props.onPress());
  const shown = tree.root.findAllByType(Text).map((node) => [node.props.children].flat(Infinity).join(''));
  for (const raw of ['Use YYYY-MM-DD', 'Use 24-hour HH:mm', 'Enter a valid date']) {
    expect(shown).not.toContain(raw);
  }
  // One alert per missing field: date, time and city.
  const alerts = tree.root.findAllByType(Text).filter((node) => node.props.accessibilityRole === 'alert');
  expect(alerts).toHaveLength(3);
  for (const alert of alerts) expect(String(alert.props.children)).not.toMatch(/YYYY|HH:mm/);
});

test('Back on a changed birth form asks before discarding; an untouched form leaves at once', () => {
  const nav = { ...mockNavigation, dispatch: jest.fn() };
  const tree = render(<KundaliScreen navigation={nav as any} route={{ key: 'guard', name: 'Kundali', params: { editing: true } } as any} />);
  // Editing the saved person, nothing changed yet.
  expect(mockPrevent.enabled).toBe(false);

  act(() => tree.root.findByProps({ testID: 'kundali-date-input' }).props.onPress());
  act(() => tree.root.findByType(CalendarDatePicker).props.onSelect('1990-01-02'));
  act(() => tree.root.findByType(CalendarDatePicker).props.onClose());
  expect(mockPrevent.enabled).toBe(true);

  const action = { type: 'GO_BACK' };
  act(() => mockPrevent.onBack({ data: { action } }));
  expect(tree.root.findAll((n) => typeof n.type === 'string' && n.props.testID === 'discard-changes-dialog')).toHaveLength(1);
  expect(nav.dispatch).not.toHaveBeenCalled();
  act(() => tree.root.findByProps({ testID: 'discard-changes-confirm' }).props.onPress());
  expect(nav.dispatch).toHaveBeenCalledWith(action);
});

test('a saved chart on screen is never guarded', () => {
  render(<KundaliScreen navigation={mockNavigation as any} route={{ key: 'chart', name: 'Kundali', params: {} } as any} />);
  expect(mockPrevent.enabled).toBe(false);
});


test('Kundali v4 keeps the natal chart while inspecting today and comparing birth positions', () => {
  const tree = render(<KundaliScreen navigation={mockNavigation as any} route={{ key: 'sky', name: 'Kundali' } as any} />);
  const press = (testID: string) => act(() => tree.root.findByProps({ testID }).props.onPress());
  press('kundali-summary-sun');
  expect(textOf(tree)).toContain(RASHI_NAMES_EN[mockChart.grahas.find(x => x.graha === 'sun')!.rashiIndex]);
  act(() => tree.root.findByProps({ accessibilityLabel: 'Done with Kundali explanation' }).props.onPress());
  press('gochar-teaser');
  expect(tree.root.findByProps({ testID: 'kundali-tab-gochar' }).props.accessibilityState.selected).toBe(true);
  expect(tree.root.findAllByProps({ accessibilityLabel: 'Share your Kundali' })).toHaveLength(0);
  expect(tree.root.findAllByProps({ accessibilityLabel: 'Edit birth details' })).toHaveLength(0);
  press('gochar-chart');
  expect(tree.root.findByProps({ testID: 'kundali-tab-chart' }).props.accessibilityState.selected).toBe(true);
  press('kundali-tab-overview');
  expect(tree.root.findByProps({ accessibilityLabel: 'Share your Kundali' })).toBeTruthy();
});

const KundaliDetail = jest.requireActual<typeof import('../KundaliDetailScreen')>('../KundaliDetailScreen').default;

function renderDetail(params: Record<string, unknown>) {
  return render(<KundaliDetail navigation={mockNavigation as any}
    route={{ key:'detail',name:'KundaliDetail', params:{personId:mockPerson.id,...params} } as any} />);
}

test('practice actions stay on the calling stack and honour the selected graha', () => {
  const current = Object.assign(mockNavigation, { getState: () => ({ routeNames:['JapamCounter','DaanPunya','VishnuSahasranamaChapters'] }) });
  try {
    const tree = renderDetail({view:'practice',graha:'jupiter'});
    const tap = (id: string) => act(() => tree.root.findByProps({testID:id}).props.onPress());
    for (const [key,screen] of [['japam','JapamCounter'],['paath','VishnuSahasranamaChapters'],['daan','DaanPunya']]) {
      current.navigate.mockClear();
      tap('kundali-choice-' + key);
      expect(current.navigate).not.toHaveBeenCalled();
      tap('kundali-choice-open');
      expect(current.navigate.mock.calls[0][0]).toBe(screen);
      if (key === 'japam') expect(current.navigate.mock.calls[0][1]).toEqual({mantraId:GRAHA_BEEJ_JAPA_ID.jupiter});
    }
    const switched = renderDetail({view:'practice',graha:'jupiter',personId:'prior-person'});
    expect(switched.root.findAllByProps({testID:'kundali-choice-japam'})).toHaveLength(0);
  } finally {
    Reflect.deleteProperty(current,'getState');
  }
});

test('birth tools are read-only and transliteration ambiguity is visible', () => {
  mockSaveProfile.mockClear();
  const time = renderDetail({view:'time'});
  for (const m of [15,5,1]) {
    const button = () => time.root.findByProps({testID:'time-delta-'+m});
    act(() => button().props.onPress());
    expect(button().props.accessibilityState.selected).toBe(true);
  }
  const naam = renderDetail({view:'naam'});
  const type = (input:string) => act(() => naam.root.findByProps({testID:'naam-sound'}).props.onChangeText(input));
  type('Ta');
  const resultIds = () => new Set(naam.root.findAll(n => String(n.props.testID).startsWith('naam-result-')).map(n => n.props.testID));
  expect(resultIds().size).toBeGreaterThan(1);
  type('नोमैच');
  expect(resultIds().size).toBe(0);
  expect(textOf(naam)).toContain('No matching sound');
  expect(mockSaveProfile).not.toHaveBeenCalled();
});

test('Why retains its place on Back and reuses an immediately preceding graha', () => {
  const params = { personId: mockPerson.id, view: 'graha', graha: 'sun' };
  const routes: unknown[] = [{ name: 'Kundali' }, { name: 'KundaliDetail' }];
  const navigation = { getState: () => ({ routes }), push: jest.fn(), goBack: jest.fn() };
  const tree = render(<KundaliDetail navigation={navigation as any}
    route={{ key: 'detail', name: 'KundaliDetail', params: { ...params, view: 'why' } } as any} />);
  const details = () => act(() => tree.root.findByProps({ testID: 'kundali-reasons-details' }).props.onPress());
  details();
  expect(navigation.push).toHaveBeenCalledWith('KundaliDetail', params);
  routes[0] = { name: 'KundaliDetail', params };
  details();
  expect(navigation.goBack).toHaveBeenCalledTimes(1);
  expect(navigation.push).toHaveBeenCalledTimes(1);
});

test('an open practice is dismissed after editing the birth time of the same person', () => {
  const practice = () => <KundaliDetail navigation={mockNavigation as any}
    route={{ key: 'practice', name: 'KundaliDetail', params: { personId: mockPerson.id, view: 'practice', graha: 'sun' } }} />;
  const tree = render(practice());
  act(() => tree.root.findByProps({ testID: 'kundali-choice-japam' }).props.onPress());
  const actions = () => tree.root.findAllByProps({ testID: 'kundali-choice-open' });
  expect(actions().length).toBeGreaterThan(0);
  const original = mockChart;
  try {
    mockChart = computeKundali({ ...original.input, date: new Date('1992-08-14T01:12:00Z') });
    act(() => tree.update(
      <SafeAreaInsetsContext.Provider value={{top:0,bottom:0,left:0,right:0}}>
        <GitaLanguageProvider initialLang="en"><ShareProvider>{practice()}</ShareProvider></GitaLanguageProvider>
      </SafeAreaInsetsContext.Provider>
    ));
    expect(actions()).toHaveLength(0);
  } finally {
    mockChart = original;
  }
});

test('v4 Dasha links both live periods to the correct graha and today to Gochar', () => {
  const navigation = { ...mockNavigation, push: jest.fn() };
  const tree = render(<KundaliScreen navigation={navigation as any} route={{ key: 'dashas', name: 'Kundali' } as any} />);
  const tap = (testID: string) => act(() => tree.root.findByProps({ testID }).props.onPress());
  tap('kundali-tab-dasha');
  expect(textOf(tree)).toContain('Your current Dasha');
  const current = getCurrentDasha(mockChart, new Date())!;
  for (const key of ['maha', 'antar'] as const) {
    tap('kundali-dasha-' + key);
    expect(navigation.push).toHaveBeenLastCalledWith('KundaliDetail', {
      personId: mockPerson.id, view: 'graha', graha: current[key]!.lord,
    });
  }
  tap('kundali-dasha-gochar');
  expect(tree.root.findByProps({ testID: 'kundali-tab-gochar' }).props.accessibilityState.selected).toBe(true);
});

test('the active chip announces its stamp and a comparison across midnight labels the other date', () => {
  const tree = render(<KundaliScreen navigation={mockNavigation as any} route={{ key: 'identity', name: 'Kundali' } as any} />);
  const chip = tree.root.findByProps({ accessibilityLabel: 'Show Kundali for Aarav' });
  expect(chip.props.accessibilityValue.text).toContain('Ujjain');
  const original = mockChart;
  try {
    mockChart = computeKundali({ ...original.input, date: new Date('1992-08-13T18:35:00Z') });
    const time = renderDetail({ view: 'time' });
    act(() => time.root.findByProps({ testID: 'time-delta-15' }).props.onPress());
    expect(textOf(time)).toContain('13 Aug 1992');
    expect(textOf(time)).toContain('23:50');
  } finally {
    mockChart = original;
  }
});

test('Chennai boundary review retains the recorded placement and the original chart on Back', () => {
  // Mars is in Simha on the approved comparison day.
  jest.useFakeTimers({ now: new Date('2026-12-17T12:00:00+05:30') });
  const original = mockChart;
  try {
    mockChart = computeKundali(birthProfileToInput({ cityId: 'chennai', date: '1966-11-03', time: '11:45' }));
    const navigation = { ...mockNavigation, push: jest.fn() };
    const tree = render(<KundaliScreen navigation={navigation as any} route={{ key: 'birth-tools', name: 'Kundali' } as any} />);
    const press = (testID: string) => act(() => tree.root.findByProps({ testID }).props.onPress());
    for (const view of ['time', 'naam']) {
      press('kundali-' + view);
      expect(navigation.push).toHaveBeenLastCalledWith('KundaliDetail', { personId: mockPerson.id, view });
    }
    const time = renderDetail({ view: 'time' });
    expect(textOf(time)).toContain('Methods may differ at a boundary');
    expect(textOf(time)).toContain('Kumbha');
    expect(textOf(time)).toContain('Meena');
    expect(textOf(time)).toContain('11:45');
    act(() => time.root.findByProps({ testID: 'time-delta-15' }).props.onPress());
    expect(mockChart.grahas.find(g => g.graha === 'saturn')?.rashiIndex).toBe(11);
    press('kundali-tab-chart');
    press('kundali-origin-moon');
    press('kundali-gochar-overlay');
    press('kundali-house-3');
    press('kundali-transit-mars');
    const close = () => press('transit-close');
    if (tree.root.findAllByProps({ testID: 'transit-close' }).length === 0) {
      act(() => tree.root.findAllByType(Modal).find(n => n.props.onDismiss)!.props.onDismiss());
    }
    press('transit-practice');
    expect(navigation.push).toHaveBeenLastCalledWith('KundaliDetail', { personId: mockPerson.id, view: 'practice', graha: 'mars' });
    close();
    const closing = tree.root.findAllByType(Modal).find(n => n.props.onDismiss && !n.props.visible);
    if (closing) act(() => closing.props.onDismiss());
    expect(tree.root.findByProps({ testID: 'kundali-transit-mars' })).toBeTruthy();
  } finally {
    mockChart = original;
  }
});

test('graha detail has working links for reference, practice, explanation and return to the list', () => {
  const navigation = { ...mockNavigation, push: jest.fn(), popTo: jest.fn(), navigate: jest.fn() };
  const params = { personId: mockPerson.id, view: 'graha' as const, graha: 'moon' as const };
  const tree = render(<KundaliDetail navigation={navigation as any} route={{ key: 'graha', name: 'KundaliDetail', params }} />);
  const press = (testID: string) => act(() => tree.root.findByProps({ testID }).props.onPress());
  press('kundali-reading-full');
  press('kundali-reading-reference');
  expect(navigation.navigate).toHaveBeenCalledWith('GrahaReference', { focusGraha: 'moon' });
  for (const view of ['why', 'practice']) {
    press('kundali-' + view + '-moon');
    expect(navigation.push).toHaveBeenLastCalledWith('KundaliDetail', { ...params, view });
  }
  press('kundali-reading-back');
  expect(navigation.popTo).toHaveBeenCalledWith('Kundali', { showGrahas: true });
  const setParams = jest.fn();
  const list = render(<KundaliScreen navigation={{ ...navigation, setParams } as any}
    route={{ key: 'grahas', name: 'Kundali', params: { showGrahas: true } }} />);
  expect(setParams).toHaveBeenCalledWith({ showGrahas: undefined });
  expect(list.root.findByProps({ testID: 'kundali-tab-grahas' }).props.accessibilityState.selected).toBe(true);
  act(() => list.root.findByProps({ testID: 'kundali-graha-moon' }).props.onPress());
  expect(navigation.push).toHaveBeenLastCalledWith('KundaliDetail', params);
});
