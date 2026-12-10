import React from 'react';
import * as fs from 'node:fs';
import * as path from 'node:path';
import TestRenderer, { act } from 'react-test-renderer';
import { Text, View } from 'react-native';
import { ThemeProvider } from '@/theme/ThemeContext';
import { FontScaleProvider } from '@/contexts/FontScaleContext';
import { EXPLAINED_PANCHANG_TERMS } from '@/panchang/panchangTermIds';
import { getPanchangTerm } from '@/panchang/panchangTerms';

/**
 * W23 — the Panchang tiles and the Muhurat card open a short explanation.
 */

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: () => Promise.resolve(null),
  setItem: () => Promise.resolve(),
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const { GitaLanguageProvider } = jest.requireActual<typeof import('@/data/gita/language')>('@/data/gita/language');
const PanchangTermExplainer = jest.requireActual<typeof import('../PanchangTermExplainer')>('../PanchangTermExplainer').default;
const MuhuratCardBody = jest.requireActual<typeof import('../MuhuratCardBody')>('../MuhuratCardBody').default;

const trees: TestRenderer.ReactTestRenderer[] = [];
afterEach(() => {
  act(() => { trees.splice(0).forEach((tree) => tree.unmount()); });
});

async function render(node: React.ReactElement, lang: 'hi' | 'en' = 'en') {
  let tree!: TestRenderer.ReactTestRenderer;
  await act(async () => {
    tree = TestRenderer.create(
      <FontScaleProvider><ThemeProvider><GitaLanguageProvider initialLang={lang}>{node}</GitaLanguageProvider></ThemeProvider></FontScaleProvider>
    );
  });
  trees.push(tree);
  return tree;
}

function button(tree: TestRenderer.ReactTestRenderer, testID: string) {
  return tree.root.findAll((n) => n.props.testID === testID && typeof n.props.onPress === 'function')[0];
}

function textOf(tree: TestRenderer.ReactTestRenderer): string {
  return tree.root.findAllByType(Text).map((n) => n.props.children).flat(Number.POSITIVE_INFINITY).join(' ');
}

async function settle() {
  for (let turn = 0; turn < 3; turn += 1) {
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
  }
}

test.each(EXPLAINED_PANCHANG_TERMS)('%s: the control is a labelled button and opens the shipped lesson text', async (term) => {
  const tree = await render(<View><PanchangTermExplainer term={term} label="Tithi" /></View>);
  const control = button(tree, `panchang-term-${term}`);
  expect(control.props.accessibilityRole).toBe('button');
  expect(control.props.accessibilityLabel).toBe('What is Tithi? Explain');
  // Closed: the sheet (and the lesson content behind it) is not mounted.
  expect(tree.root.findAll((n) => n.props.testID === `panchang-term-sheet-${term}`)).toHaveLength(0);

  await act(async () => { control.props.onPress(); });
  await settle();
  expect(tree.root.findAll((n) => n.props.testID === `panchang-term-sheet-${term}`).length).toBeGreaterThan(0);
  const entry = getPanchangTerm(term)!;
  expect(textOf(tree)).toContain(entry.paragraphs[0][1]);
  expect(textOf(tree)).toContain('Sanatan Parichay');

  await act(async () => { button(tree, 'panchang-term-close').props.onPress(); });
  expect(tree.root.findAll((n) => n.props.testID === `panchang-term-sheet-${term}`)).toHaveLength(0);
});

test('the label and the sheet follow the reading language', async () => {
  const tree = await render(<View><PanchangTermExplainer term="tithi" label="तिथि" /></View>, 'hi');
  const control = button(tree, 'panchang-term-tithi');
  expect(control.props.accessibilityLabel).toBe('तिथि क्या है? समझें');
  await act(async () => { control.props.onPress(); });
  await settle();
  expect(textOf(tree)).toContain(getPanchangTerm('tithi')!.paragraphs[0][0]);
  expect(button(tree, 'panchang-term-close').props.accessibilityLabel).toBe('बंद करें');
});

describe('MuhuratCardBody', () => {
  const at = (h: number, m = 0) => new Date(2026, 11, 10, h, m);
  const element = (nameEn: string) => ({ index: 1, nameHi: nameEn, nameEn, endTime: at(14, 15) });
  const p = {
    date: new Date(2026, 11, 10),
    vara: { index: 4, nameHi: 'गुरुवार', nameEn: 'Thursday' },
    vikramSamvat: 2083,
    tithi: element('Dwitiya'), nakshatra: element('Rohini'), yoga: element('Shubha'), karana: element('Bava'),
    kshayaTithi: null, kshayaNakshatra: null,
    sunrise: at(7), sunset: at(17, 40),
  };
  const chog = (i: number) => ({ key: 'shubh', nameHi: 'शुभ', nameEn: 'Shubh', quality: 'auspicious' as const, start: at(7 + i), end: at(8 + i) });
  const kaal = (nameEn: string) => ({ nameHi: nameEn, nameEn, start: at(12), end: at(13) });
  const md = {
    sunrise: at(7), sunset: at(17, 40), nextSunrise: new Date(2026, 11, 11, 7),
    dayChoghadiya: [0, 1].map(chog), nightChoghadiya: [0, 1].map(chog),
    rahu: kaal('Rahu Kaal'), gulika: kaal('Gulika Kaal'), yamaganda: kaal('Yamaganda'), abhijit: null,
  };

  test('the full card explains the four angas; the share card stays plain', async () => {
    const full = await render(<MuhuratCardBody p={p as never} md={md as never} variant="full" cityLabel="Ujjain" />);
    for (const term of EXPLAINED_PANCHANG_TERMS) {
      expect(button(full, `panchang-term-${term}`)).toBeDefined();
    }
    expect(button(full, 'panchang-term-yoga').props.accessibilityLabel).toBe('What is Nitya Yoga? Explain');
    // No shipped definition ⇒ no control: choghadiya and the kaal rows stay rows.
    expect(full.root.findAll((n) => typeof n.props.testID === 'string' && /^panchang-term-(?!tithi|nakshatra|yoga|karana)/.test(n.props.testID))).toHaveLength(0);

    const share = await render(<MuhuratCardBody p={p as never} md={md as never} variant="share" cityLabel="Ujjain" />);
    expect(share.root.findAll((n) => typeof n.props.testID === 'string' && n.props.testID.startsWith('panchang-term-'))).toHaveLength(0);
  });

  test('an open explainer survives the card re-rendering (the minute tick on Muhurat detail)', async () => {
    const wrap = (nowStartMs: number) => (
      <FontScaleProvider><ThemeProvider><GitaLanguageProvider initialLang="en">
        <MuhuratCardBody p={p as never} md={md as never} variant="full" cityLabel="Ujjain" nowStartMs={nowStartMs} />
      </GitaLanguageProvider></ThemeProvider></FontScaleProvider>
    );
    let tree!: TestRenderer.ReactTestRenderer;
    await act(async () => { tree = TestRenderer.create(wrap(1)); });
    trees.push(tree);
    await act(async () => { button(tree, 'panchang-term-tithi').props.onPress(); });
    await act(async () => {});
    expect(button(tree, 'panchang-term-close')).toBeDefined();
    // The parent renders again with new props; the row must be the same
    // component, not a fresh one that forgot the sheet was open.
    await act(async () => { tree.update(wrap(2)); });
    await act(async () => {});
    expect(button(tree, 'panchang-term-close')).toBeDefined();
  });
});

test('the Panchang day tiles carry the explainer, and it stays off the static import graph', () => {
  const src = path.resolve(__dirname, '..', '..');
  const screen = fs.readFileSync(path.join(src, 'screens', 'PanchangScreen.tsx'), 'utf8');
  for (const term of EXPLAINED_PANCHANG_TERMS) {
    expect(screen).toContain(`term="${term}"`);
  }
  const explainer = fs.readFileSync(path.join(src, 'components', 'PanchangTermExplainer.tsx'), 'utf8');
  expect(explainer).not.toMatch(/^import .*PanchangTermSheet/m);
  expect(explainer).not.toMatch(/^import .*sanatan-parichay/m);
  expect(explainer).not.toMatch(/^import .*panchangTerms'/m);
});
