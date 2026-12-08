import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { Text } from 'react-native';
import { FontScaleProvider } from '@/contexts/FontScaleContext';
import { ThemeProvider } from '@/theme/ThemeContext';
import {
  localDateKey,
  nextAlarmFireTimestamp,
} from '@/notifications/japamAlarms';
import type { JapamAlarm } from '@/notifications/japamAlarms';

/**
 * Drives the AlarmEditorSheet the way a user would: toggle repeat-day chips,
 * type a label, arm skip-next, confirm — and asserts the draft/patch payload
 * handed to onCreate/onSave. This is the JS-level twin of the Maestro flow
 * (.maestro/japam-alarms-e2e.yaml), runnable without a device.
 */

jest.mock('expo-linear-gradient', () => {
  const r = require('react');
  const { View } = require('react-native');
  return {
    LinearGradient: ({ children, ...p }: Record<string, unknown>) =>
      r.createElement(View, p, children),
  };
});
// The screen module pulls the alarms context for its list screen; the editor
// under test receives everything via props, so a bare stub suffices.
jest.mock('@/contexts/JapamAlarmsContext', () => ({
  useJapamAlarms: () => ({
    alarms: [],
    permissionStatus: 'granted',
    canAdd: true,
    addAlarm: jest.fn(),
    updateAlarm: jest.fn(),
    toggleAlarm: jest.fn(),
    removeAlarm: jest.fn(),
  }),
}));

const { GitaLanguageProvider } = jest.requireActual<
  typeof import('@/data/gita/language')
>('@/data/gita/language');
const { AlarmEditorSheet } = jest.requireActual<
  typeof import('../JapamAlarmsScreen')
>('../JapamAlarmsScreen');

type SheetProps = React.ComponentProps<typeof AlarmEditorSheet>;

const mounted: TestRenderer.ReactTestRenderer[] = [];

afterEach(async () => {
  // Unmount everything so the sheet's countdown interval is cleared before
  // the Jest environment tears down.
  while (mounted.length > 0) {
    const tree = mounted.pop()!;
    await act(async () => {
      tree.unmount();
    });
  }
});

async function renderSheet(
  props: Partial<SheetProps> & Pick<SheetProps, 'state'>,
  lang: 'hi' | 'en' | 'gu' | 'kn' = 'en'
): Promise<TestRenderer.ReactTestRenderer> {
  let tree!: TestRenderer.ReactTestRenderer;
  await act(async () => {
    tree = TestRenderer.create(
      <FontScaleProvider>
        <ThemeProvider>
          <GitaLanguageProvider initialLang={lang}>
            <AlarmEditorSheet
              onClose={jest.fn()}
              onCreate={jest.fn()}
              onSave={jest.fn()}
              {...props}
            />
          </GitaLanguageProvider>
        </ThemeProvider>
      </FontScaleProvider>
    );
  });
  mounted.push(tree);
  return tree;
}

function byLabel(tree: TestRenderer.ReactTestRenderer, label: string) {
  const node = tree.root
    .findAll((n) => n.props.accessibilityLabel === label)
    .at(0);
  if (!node) throw new Error(`No node with accessibilityLabel "${label}"`);
  return node;
}

function textContents(tree: TestRenderer.ReactTestRenderer): string[] {
  return tree.root
    .findAllByType(Text)
    .map((n) =>
      Array.isArray(n.props.children)
        ? n.props.children.join('')
        : String(n.props.children ?? '')
    );
}

const editAlarm = (extra: Partial<JapamAlarm> = {}): JapamAlarm => ({
  id: 'a1',
  mantraId: 'om-namah-shivaya',
  time: { hour: 6, minute: 0 },
  enabled: true,
  ...extra,
});

describe('AlarmEditorSheet — repeat days, label, once', () => {
  test('new alarm defaults to daily; deselecting weekend days yields a Weekdays draft with a label', async () => {
    const onCreate = jest.fn();
    const tree = await renderSheet({ state: { kind: 'new' }, onCreate });

    // All 7 chips render, all selected (checked) by default.
    const sunday = byLabel(tree, 'Repeat Sunday');
    const saturday = byLabel(tree, 'Repeat Saturday');
    expect(sunday.props.accessibilityState).toEqual({ checked: true });

    await act(async () => {
      sunday.props.onPress();
    });
    await act(async () => {
      saturday.props.onPress();
    });
    expect(textContents(tree).some((t) => t.startsWith('Weekdays'))).toBe(true);

    await act(async () => {
      byLabel(tree, 'Alarm label').props.onChangeText('  Morning Japa  ');
    });
    await act(async () => {
      byLabel(tree, 'Confirm alarm').props.onPress();
    });

    expect(onCreate).toHaveBeenCalledTimes(1);
    expect(onCreate).toHaveBeenCalledWith({
      mantraId: expect.any(String),
      time: { hour: 6, minute: 0 },
      label: 'Morning Japa',
      repeatDays: [1, 2, 3, 4, 5],
    });
  });

  test('deselecting every day makes a one-time draft (repeatDays: []) and says so', async () => {
    const onCreate = jest.fn();
    const tree = await renderSheet({ state: { kind: 'new' }, onCreate });

    for (const day of [
      'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday',
    ]) {
      await act(async () => {
        byLabel(tree, `Repeat ${day}`).props.onPress();
      });
    }
    expect(
      textContents(tree).some((t) => t.includes('turns off after ringing'))
    ).toBe(true);

    await act(async () => {
      byLabel(tree, 'Confirm alarm').props.onPress();
    });
    expect(onCreate).toHaveBeenCalledWith(
      expect.objectContaining({ repeatDays: [] })
    );
  });

  test('new-alarm editor offers no skip-next control', async () => {
    const tree = await renderSheet({ state: { kind: 'new' } });
    expect(
      tree.root.findAll((n) => n.props.accessibilityLabel === 'Skip next alarm')
    ).toHaveLength(0);
  });
});

describe('AlarmEditorSheet — edit mode & skip-next', () => {
  test('arming skip-next saves the next occurrence date; repeat stays daily', async () => {
    const onSave = jest.fn();
    const alarm = editAlarm();
    const tree = await renderSheet({ state: { kind: 'edit', alarm }, onSave });

    await act(async () => {
      byLabel(tree, 'Skip next alarm').props.onPress();
    });
    await act(async () => {
      byLabel(tree, 'Confirm alarm').props.onPress();
    });

    const expectedSkip = localDateKey(
      new Date(nextAlarmFireTimestamp({ time: alarm.time }, new Date()))
    );
    expect(onSave).toHaveBeenCalledWith('a1', {
      mantraId: alarm.mantraId,
      time: alarm.time,
      label: '',
      repeatDays: null,
      skipNextDate: expectedSkip,
    });
  });

  test('a one-time alarm being edited hides the skip-next control', async () => {
    const tree = await renderSheet({
      state: { kind: 'edit', alarm: editAlarm({ repeatDays: [] }) },
    });
    expect(
      tree.root.findAll((n) => n.props.accessibilityLabel === 'Skip next alarm')
    ).toHaveLength(0);
  });

  test('an existing weekly selection hydrates the chips', async () => {
    const tree = await renderSheet({
      state: { kind: 'edit', alarm: editAlarm({ repeatDays: [2, 4] }) },
    });
    expect(byLabel(tree, 'Repeat Tuesday').props.accessibilityState).toEqual({
      checked: true,
    });
    expect(byLabel(tree, 'Repeat Sunday').props.accessibilityState).toEqual({
      checked: false,
    });
    expect(textContents(tree).some((t) => t.startsWith('Tue, Thu'))).toBe(true);
  });
});

// Regression: the editor branched on `lang === 'hi'`, so Gujarati and Kannada readers got
// every label in English (U4 / RULEBOOK §3 — every string respects the reading language).
describe('AlarmEditorSheet — every reading language', () => {
  const ENGLISH_CHROME = ['New alarm', 'Time', 'Repeat', 'Mantra', 'Label (optional)', 'Add', 'Cancel'];

  test.each([
    ['gu', 'નવું સ્મરણ', 'સમય', 'દરરોજ', 'રદ કરો'],
    ['kn', 'ಹೊಸ ಸ್ಮರಣ', 'ಸಮಯ', 'ಪ್ರತಿದಿನ', 'ರದ್ದುಮಾಡಿ'],
  ] as const)('%s shows its own script, never the English chrome', async (lang, title, timeLabel, daily, cancel) => {
    const tree = await renderSheet({ state: { kind: 'new' } }, lang);
    const texts = textContents(tree);
    expect(texts).toEqual(expect.arrayContaining([title, timeLabel, cancel]));
    expect(texts.some((t) => t.startsWith(daily))).toBe(true);
    for (const english of ENGLISH_CHROME) expect(texts).not.toContain(english);
    // The placeholder and the field's spoken name follow the reading language too.
    expect(byLabel(tree, lang === 'gu' ? 'સ્મરણનું નામ' : 'ಸ್ಮರಣದ ಹೆಸರು').props.placeholder).not.toMatch(/e\.g\./);
  });

  test('Hindi keeps its existing copy', async () => {
    const tree = await renderSheet({ state: { kind: 'new' } }, 'hi');
    expect(textContents(tree)).toEqual(expect.arrayContaining(['नया स्मरण', 'समय', 'दोहराव', 'रद्द करें']));
  });
});

describe('AlarmEditorSheet — alarm sound', () => {
  const defaultTone = 'Alarm sound: default tone';
  const mantraTone = 'Alarm sound: mantra recording';

  test.each([
    ['Radha Naam Japa', 'radha-naam', defaultTone],
    ['Sita Ram Naam Japa', 'sita-ram-naam', defaultTone],
    ['Jai Jai Ram Sitaram Japa', 'jai-jai-ram-sitaram', defaultTone],
    ['Om Namo Bhagavate Vasudevaya', 'om-namo-bhagavate-vasudevaya', defaultTone],
    ['Gayatri Mantra', 'gayatri-mantra', mantraTone],
  ])('selects and saves %s with its configured alarm sound', async (name, id, tone) => {
    const onCreate = jest.fn();
    const tree = await renderSheet({ state: { kind: 'new' }, onCreate });
    const spokenLabel = `${name}. ${tone}`;
    const radio = byLabel(tree, spokenLabel);
    await act(async () => { radio.props.onPress(); });
    expect(byLabel(tree, spokenLabel).props.accessibilityState.selected).toBe(true);
    expect(textContents(tree)).toContain(tone);
    expect(textContents(tree)).not.toContain('audio soon');
    await act(async () => { byLabel(tree, 'Confirm alarm').props.onPress(); });
    expect(onCreate).toHaveBeenCalledWith(expect.objectContaining({ mantraId: id }));
  });

  test.each([
    ['en', defaultTone, mantraTone],
    ['hi', 'अलार्म की ध्वनि: डिफ़ॉल्ट टोन', 'अलार्म की ध्वनि: मंत्र की रिकॉर्डिंग'],
    ['gu', 'અલાર્મનો અવાજ: ડિફૉલ્ટ ટોન', 'અલાર્મનો અવાજ: મંત્રનું રેકોર્ડિંગ'],
    ['kn', 'ಅಲಾರಂ ಧ್ವನಿ: ಡೀಫಾಲ್ಟ್ ಧ್ವನಿ', 'ಅಲಾರಂ ಧ್ವನಿ: ಮಂತ್ರದ ರೆಕಾರ್ಡಿಂಗ್'],
  ] as const)('shows the sound on locked and saved routes in %s', async (lang, fallback, custom) => {
    const onCreate = jest.fn();
    const locked = await renderSheet({
      state: { kind: 'new' }, presetMantraId: 'radha-naam', onCreate,
    }, lang);
    expect(textContents(locked)).toContain(fallback);
    expect(locked.root.findAll((n) => n.props.accessibilityRole === 'radio')).toHaveLength(0);
    await act(async () => { byLabel(locked, 'Confirm alarm').props.onPress(); });
    expect(onCreate).toHaveBeenCalledWith(expect.objectContaining({ mantraId: 'radha-naam' }));

    const saved = await renderSheet({ state: { kind: 'edit', alarm: editAlarm() } }, lang);
    expect(textContents(saved)).toContain(custom);
    expect(saved.root.findAll((n) => n.props.accessibilityRole === 'radio'
      && n.props.accessibilityState?.selected
      && n.props.accessibilityLabel?.endsWith(custom)).length).toBeGreaterThan(0);
  });
});
