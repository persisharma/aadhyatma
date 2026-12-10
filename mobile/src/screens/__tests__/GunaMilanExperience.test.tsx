import assert from 'node:assert/strict';
import { ShareProvider } from '@/utils/shareVerse';
import React, * as mockReact from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { ScrollView, Text, View, View as mockView } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import BirthDetailsForm from '@/components/BirthDetailsForm';
import CalendarDatePicker from '@/components/CalendarDatePicker';
import ClockTimePicker from '@/components/ClockTimePicker';
import { GitaLanguageProvider } from '@/data/gita/language';
import { calculateGunaMilanFromLongitudes } from '@/panchang/gunaMilan';
import { localizedKootaInput, localizedNakshatraList } from '@/panchang/gunaMilanDisplay';
import { buildGunaMilanShareModel } from '@/panchang/gunaMilanShare';
import {
  GUNA_MILAN_DRAFT_STORAGE_KEY,
  GUNA_MILAN_METRICS_STORAGE_KEY,
  clearRememberedGunaMilanDraft,
  incrementGunaMilanMetric,
  parseStoredGunaMilanDraft,
  saveRememberedGunaMilanDraft,
  validateGunaMilanPerson,
} from '@/panchang/gunaMilanState';

const mockNavigation = { goBack: jest.fn(), navigate: jest.fn() };
const mockProfile = { name: 'Aarav', date: '1992-08-14', time: '05:42', cityId: 'ujjain' };

// Opening a share mounts the provider's festival-tag resolver; it reads the panchang engine this suite mocks.
jest.mock('@/components/TimelyTagsResolver', () => ({ __esModule: true, default: () => null }));
jest.mock('expo-linear-gradient', () => ({
  LinearGradient: ({ children, ...props }: React.PropsWithChildren<Record<string, unknown>>) =>
    mockReact.createElement(mockView, props, children),
}));
jest.mock('react-native-view-shot', () => ({ captureRef: jest.fn(() => Promise.resolve('file://guna-milan.png')) }));
jest.mock('expo-sharing', () => ({ isAvailableAsync: jest.fn(() => Promise.resolve(true)), shareAsync: jest.fn(() => Promise.resolve()) }));
jest.mock('react-native-svg', () => {
  const Svg = ({ children, ...props }: React.PropsWithChildren<Record<string, unknown>>) => mockReact.createElement(mockView, props, children);
  return { ...jest.requireActual('react-native-svg'), __esModule: true, default: Svg, Circle: (props: Record<string, unknown>) => mockReact.createElement(mockView, props) };
});
// `mockPeople` is the saved roster; empty or one person keeps the direct "Use my details" fill.
let mockPeople: { id: string; name?: string; date: string; time: string | null; cityId: string }[] = [];
jest.mock('@/panchang/useKundali', () => ({ useKundali: () => ({ profile: mockProfile, people: mockPeople, activeId: mockPeople[0]?.id ?? null, chart: null, hydrated: true, loadState: 'saved' }) }));

const GunaMilanScreen = jest.requireActual<typeof import('../GunaMilanScreen')>('../GunaMilanScreen').default;

function render(): TestRenderer.ReactTestRenderer {
  let tree!: TestRenderer.ReactTestRenderer;
  act(() => {
    tree = TestRenderer.create(
      <GitaLanguageProvider initialLang="en"><ShareProvider>
        <GunaMilanScreen navigation={mockNavigation as any} route={{ key: 'GunaMilan-test', name: 'GunaMilan' } as any} />
      </ShareProvider></GitaLanguageProvider>
    );
  });
  return tree;
}

function textOf(tree: TestRenderer.ReactTestRenderer): string {
  return tree.root.findAllByType(Text).map((node) => node.props.children).flat(Infinity).join(' ');
}

// Open a role's calendar and emit a date through it — the picker's own
// navigation/day-selection is covered by CalendarDatePicker.test.tsx.
function setDate(tree: TestRenderer.ReactTestRenderer, roleLabel: string, date: string) {
  act(() => tree.root.findByProps({ accessibilityLabel: roleLabel }).props.onPress());
  const picker = tree.root.findAllByType(CalendarDatePicker).find((node) => node.props.visible);
  act(() => {
    picker!.props.onSelect(date);
    picker!.props.onClose();
  });
}

// Preview and explicitly confirm an exact time.
function setTime(tree: TestRenderer.ReactTestRenderer, setLabel: string, timeLabel: string, time: string) {
  act(() => tree.root.findByProps({ accessibilityLabel: setLabel }).props.onPress());
  const picker = tree.root.findAllByType(ClockTimePicker).find((node) => node.props.label === timeLabel);
  act(() => picker!.props.onChange(time));
  act(() => tree.root.findByProps({ testID: 'birth-time-confirm' }).props.onPress());
}

test('saved Kundali details can fill either role and exact rows expose expansion state', async () => {
  const tree = render();
  const button = (label: string) => tree.root.findAll((node) => node.props.accessibilityLabel === label && typeof node.props.onPress === 'function')[0];
  assert.ok(button('Use my saved Kundali details for Groom'));
  assert.ok(button('Use my saved Kundali details for Bride'));

  act(() => button('Use my saved Kundali details for Groom').props.onPress());
  act(() => button('Use my saved Kundali details for Bride').props.onPress());
  act(() => button('Calculate Guna Milan').props.onPress());

  assert.ok(tree.root.findAll((node) => typeof node.props.accessibilityLabel === 'string' && /^Guna Milan result, .* out of 36$/.test(node.props.accessibilityLabel)).length > 0);
  const expectedInputs = new Map([
    ['Varna', 'Shudra'],
    ['Vashya', 'Human'],
    ['Tara', 'Dhanishta'],
    ['Yoni', 'Lion'],
    ['Graha Maitri', 'Saturn'],
    ['Gana', 'Rakshasa'],
    ['Bhakoot', 'Kumbha'],
    ['Nadi', 'Madhya'],
  ]);
  for (const [label, expected] of expectedInputs) {
    const row = tree.root.findAll((node) => typeof node.props.accessibilityLabel === 'string' && node.props.accessibilityLabel.startsWith(`${label},`))[0];
    assert.equal(row.props.accessibilityState.expanded, false);
    act(() => row.props.onPress());
    const openRow = tree.root.findAll((node) => typeof node.props.accessibilityLabel === 'string' && node.props.accessibilityLabel.startsWith(`${label},`))[0];
    assert.equal(openRow.props.accessibilityState.expanded, true);
    assert.ok(textOf(tree).includes(`Groom: ${expected} · Bride: ${expected}`), label);
  }
  for (const raw of ['shudra', 'manava', 'lion', 'saturn', 'rakshasa', 'madhya', 'Groom: 22', 'Groom: 10']) {
    assert.ok(!textOf(tree).includes(raw), raw);
  }

  act(() => button('Preview privacy-safe Guna Milan share card').props.onPress());
  assert.ok(tree.root.findByProps({ accessibilityLabel: 'Share Guna Milan image preview' }));
  const text = textOf(tree);
  assert.ok(text.includes('Birth date, time, and other private details are excluded'));
  assert.ok(!text.includes('1992-08-14'));
  assert.ok(!text.includes('05:42'));
  assert.ok(!text.includes('Ujjain'));
});

test('unknown time shows a range and never exposes exact sharing', () => {
  const tree = render();
  setDate(tree, 'Groom birth date', '1968-03-13');
  setTime(tree, 'Set Groom birth time', 'Groom birth time', '08:00');
  setDate(tree, 'Bride birth date', '1970-01-15');
  act(() => tree.root.findByProps({ accessibilityLabel: 'Bride birth time unknown' }).props.onPress());
  act(() => tree.root.findByProps({ accessibilityLabel: 'Calculate Guna Milan' }).props.onPress());

  assert.ok(tree.root.findByProps({ accessibilityLabel: 'Guna Milan score range, 19 to 20 out of 36' }));
  assert.ok(textOf(tree).includes('Exact time needed'));
  assert.ok(tree.root.findByProps({ accessibilityLabel: 'Bride possible nakshatras: Ashwini · Bharani' }));
  assert.equal(tree.root.findAll((node) => typeof node.props.accessibilityLabel === 'string' && node.props.accessibilityLabel.startsWith('Groom possible nakshatras:')).length, 0);
  assert.equal(tree.root.findAllByProps({ accessibilityLabel: 'Preview privacy-safe Guna Milan share card' }).length, 0);
});

test('unknown time also names possible nakshatras when every score stays exact', () => {
  const tree = render();
  setDate(tree, 'Groom birth date', '1968-03-13');
  setTime(tree, 'Set Groom birth time', 'Groom birth time', '08:00');
  setDate(tree, 'Bride birth date', '1970-02-07');
  act(() => tree.root.findByProps({ accessibilityLabel: 'Bride birth time unknown' }).props.onPress());
  act(() => tree.root.findByProps({ accessibilityLabel: 'Calculate Guna Milan' }).props.onPress());

  assert.ok(tree.root.findByProps({ accessibilityLabel: 'Guna Milan result, 25.5 out of 36' }));
  assert.ok(tree.root.findByProps({ accessibilityLabel: 'Bride possible nakshatras: Dhanishta · Shatabhisha' }));
  assert.ok(textOf(tree).includes('Same result across every checked IST time'));
  const tara = tree.root.findAll((node) => typeof node.props.accessibilityLabel === 'string' && node.props.accessibilityLabel.startsWith('Tara,'))[0];
  act(() => tara.props.onPress());
  assert.ok(textOf(tree).includes('Bride: Dhanishta · Shatabhisha'));
});

test('Guna inputs and possible nakshatras are localized in every reading script', () => {
  const classification = calculateGunaMilanFromLongitudes(303.95, 303.95).groom;
  assert.equal(localizedKootaInput('tara', classification, 'hi'), 'धनिष्ठा');
  assert.equal(localizedKootaInput('bhakoot', classification, 'en'), 'Kumbha');
  assert.match(localizedKootaInput('yoni', classification, 'gu'), /[\u0A80-\u0AFF]/);
  assert.match(localizedKootaInput('gana', classification, 'kn'), /[\u0C80-\u0CFF]/);
  assert.equal(localizedNakshatraList([0, 1], 'en'), 'Ashwini · Bharani');
  assert.equal(localizedNakshatraList([0, 1], 'hi'), 'अश्विनी · भरणी');
});

test('back control returns to Jyotish', () => {
  const tree = render();
  act(() => tree.root.findByProps({ accessibilityLabel: 'Back to Jyotish' }).props.onPress());
  assert.equal(mockNavigation.goBack.mock.calls.length > 0, true);
});

test('storage parser is versioned, opt-in only, and rejects fabricated or corrupt values', () => {
  const draft = {
    groom: { name: 'A', date: '2000-01-01', time: '12:00' },
    bride: { date: '2001-02-03', time: null },
  };
  assert.deepEqual(parseStoredGunaMilanDraft(JSON.stringify({ version: 1, remember: true, draft })), draft);
  assert.equal(parseStoredGunaMilanDraft(JSON.stringify({ version: 1, remember: false, draft })), null);
  assert.equal(parseStoredGunaMilanDraft(JSON.stringify({ version: 2, remember: true, draft })), null);
  assert.equal(parseStoredGunaMilanDraft('{bad'), null);
});

test('validation attributes each error to its own field, never the other', () => {
  // A valid date with an empty time (the form's initial state) reports only a
  // time error — the date must not be flagged. Regression for the ?? vs || bug.
  assert.deepEqual(validateGunaMilanPerson({ date: '2000-01-01', time: '' }), {
    time: 'Use 24-hour HH:mm in IST',
  });
  // An invalid date with a valid time reports only a date error — the time,
  // which is well-formed, must not be flagged.
  assert.deepEqual(validateGunaMilanPerson({ date: '2001-02-29', time: '12:00' }), {
    date: 'Use a valid YYYY-MM-DD date',
  });
  // Fully valid: exact time and unknown (null) time both pass clean.
  assert.deepEqual(validateGunaMilanPerson({ date: '1992-08-14', time: '05:42' }), {});
  assert.deepEqual(validateGunaMilanPerson({ date: '1992-08-14', time: null }), {});
});

test('explicit opt-out removes a save that was already in flight', async () => {
  await clearRememberedGunaMilanDraft();
  const realSetItem = AsyncStorage.setItem.bind(AsyncStorage);
  let releaseWrite!: () => void;
  const writeGate = new Promise<void>((resolve) => { releaseWrite = resolve; });
  const setItem = AsyncStorage.setItem as jest.MockedFunction<typeof AsyncStorage.setItem>;
  const callsBeforeBlockedWrite = setItem.mock.calls.length;
  setItem.mockImplementationOnce(async (key, value) => {
    await writeGate;
    await realSetItem(key, value);
  });
  const draft = {
    groom: { name: 'A', date: '2000-01-01', time: '12:00' },
    bride: { name: 'B', date: '2001-02-03', time: null },
  };

  const save = saveRememberedGunaMilanDraft(draft);
  while (setItem.mock.calls.length === callsBeforeBlockedWrite) await Promise.resolve();
  const optOut = clearRememberedGunaMilanDraft();
  releaseWrite();
  await Promise.all([save, optOut]);

  assert.equal(await AsyncStorage.getItem(GUNA_MILAN_DRAFT_STORAGE_KEY), null);
});

test('share model allow-list cannot serialize birth inputs', () => {
  const result = calculateGunaMilanFromLongitudes(126, 7);
  const model = buildGunaMilanShareModel(result, { groom: 'Jose', bride: 'Mini' });
  const serialized = JSON.stringify(model);
  assert.match(serialized, /Jose/);
  assert.match(serialized, /Mini/);
  assert.doesNotMatch(serialized, /date|time|city|location|profile/i);
});

test('local diagnostic increments are serialized so simultaneous events are not lost', async () => {
  await AsyncStorage.removeItem(GUNA_MILAN_METRICS_STORAGE_KEY);
  await Promise.all([
    incrementGunaMilanMetric('started'),
    incrementGunaMilanMetric('completed'),
    incrementGunaMilanMetric('started'),
  ]);
  const stored = JSON.parse((await AsyncStorage.getItem(GUNA_MILAN_METRICS_STORAGE_KEY)) ?? '{}');
  assert.deepEqual(stored, { started: 2, completed: 1 });
});

test('a blank time survives cancel and 06:00 can be deliberately confirmed', () => {
  const tree = render();
  const press = (label: string) => act(() => tree.root.findAllByProps({ accessibilityLabel: label }).find(node => node.props.onPress)!.props.onPress());
  press('Set Groom birth time');
  press('Increase Hour');
  press('Cancel');
  press('Set Groom birth time');
  press('Use 06:00');
  assert.ok(textOf(tree).includes('06:00'));
  press('Groom birth time unknown');
  assert.equal(tree.root.findByProps({ accessibilityLabel: 'Groom birth time unknown' }).props.accessibilityState.checked, true);
});

// W5 — Calculate with missing details used to return silently.
test('Calculate with missing details says why, scrolls to the first error and shows it in the reading language', () => {
  const tree = render();
  const scroller = tree.root.findAllByType(ScrollView).find((node) => node.props.keyboardShouldPersistTaps === 'handled')!;
  const scrollTo = jest.spyOn(scroller.instance as { scrollTo: (o: object) => void }, 'scrollTo');
  // The two cards report where they sit; the groom's is first.
  const cards = tree.root.findAll((node) => typeof node.props.onLayout === 'function' && node.type === View && node.findAllByType(BirthDetailsForm).length === 1);
  act(() => cards[0].props.onLayout({ nativeEvent: { layout: { y: 120, height: 300 } } }));
  act(() => cards[cards.length - 1].props.onLayout({ nativeEvent: { layout: { y: 440, height: 300 } } }));
  expect(tree.root.findAllByProps({ testID: 'guna-milan-needs-details' })).toHaveLength(0);

  act(() => tree.root.findByProps({ testID: 'guna-milan-calculate' }).props.onPress());
  expect(tree.root.findAllByProps({ testID: 'guna-milan-needs-details' }).length).toBeGreaterThan(0);
  expect(scrollTo).toHaveBeenCalledWith({ y: 108, animated: true });
  const text = textOf(tree);
  expect(text).not.toContain('Use a valid YYYY-MM-DD date');
  expect(text).not.toContain('Use 24-hour HH:mm in IST');
  expect(text).toContain('Choose a valid birth date');

  // Only the bride is incomplete: the screen goes to her card.
  setDate(tree, 'Groom birth date', '1992-08-14');
  expect(tree.root.findAllByProps({ testID: 'guna-milan-needs-details' })).toHaveLength(0);
  setTime(tree, 'Set Groom birth time', 'Groom birth time', '05:42');
  act(() => tree.root.findByProps({ testID: 'guna-milan-calculate' }).props.onPress());
  expect(scrollTo).toHaveBeenLastCalledWith({ y: 428, animated: true });
});

// W18: with several saved people either role can be filled from any of them.
test('several saved people: each role opens a chooser and takes the chosen person, privately', async () => {
  const setItem = jest.spyOn(AsyncStorage, 'setItem');
  mockPeople = [
    { id: 'p1', name: 'Aarav', date: '1992-08-14', time: '05:42', cityId: 'ujjain' },
    { id: 'p2', name: 'Meera', date: '1996-02-03', time: '19:10', cityId: 'jaipur' },
  ];
  try {
    const tree = render();
    const button = (label: string) => tree.root.findAll((node) => node.props.accessibilityLabel === label && typeof node.props.onPress === 'function')[0];
    const chooser = () => tree.root.findAll((node) => node.props.testID === 'guna-milan-person-chooser');
    // The pill no longer says "my details": it names what it opens.
    assert.equal(button('Use my saved Kundali details for Groom'), undefined);
    assert.ok(textOf(tree).includes('Saved people'));
    assert.equal(chooser().length, 0);

    act(() => button('Choose a saved person for Bride').props.onPress());
    assert.ok(chooser().length > 0);
    assert.ok(textOf(tree).includes('Whose details for the bride?'));
    act(() => button('Use Meera as Bride').props.onPress());
    assert.equal(chooser().length, 0);
    assert.equal(tree.root.findByProps({ accessibilityLabel: 'Bride name, optional' }).props.value, 'Meera');
    assert.equal(tree.root.findByProps({ accessibilityLabel: 'Groom name, optional' }).props.value, '');

    act(() => button('Choose a saved person for Groom').props.onPress());
    assert.ok(textOf(tree).includes('Whose details for the groom?'));
    act(() => button('Use Aarav as Groom').props.onPress());
    assert.equal(tree.root.findByProps({ accessibilityLabel: 'Groom name, optional' }).props.value, 'Aarav');
    assert.equal(tree.root.findByProps({ accessibilityLabel: 'Bride name, optional' }).props.value, 'Meera');

    // Cancel changes nothing.
    act(() => button('Choose a saved person for Groom').props.onPress());
    act(() => tree.root.findByProps({ testID: 'guna-milan-person-cancel' }).props.onPress());
    assert.equal(tree.root.findByProps({ accessibilityLabel: 'Groom name, optional' }).props.value, 'Aarav');

    // Filling a role stores nothing: the remember switch is still the only way inputs persist.
    assert.equal(setItem.mock.calls.filter(([, value]) => /Meera|Aarav|1996-02-03/.test(String(value))).length, 0);
  } finally {
    mockPeople = [];
    setItem.mockRestore();
  }
});
