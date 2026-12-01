/**
 * Each Granth verse page shows a verse's number once: in its pill.
 *
 * `granthVerseParity.test.ts` proves the data and labels allow it; this proves
 * the page components actually pass their label. Sundarkand's page did not, so
 * "चौपाई २१·५" sat above a verse still ending ॥5॥ while the Gītā showed 2.47
 * only in its pill.
 */
import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { Text } from 'react-native';
import type { Lang } from '@/data/gita/language';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(() => Promise.resolve(null)),
  setItem: jest.fn(() => Promise.resolve()),
}));

jest.mock('expo-linear-gradient', () => {
  /* eslint-disable @typescript-eslint/no-require-imports -- jest.mock factories cannot use imports. */
  const mockReact = require('react');
  const { View } = require('react-native');
  /* eslint-enable @typescript-eslint/no-require-imports */
  return {
    LinearGradient: ({ children, ...props }: React.PropsWithChildren<Record<string, unknown>>) =>
      mockReact.createElement(View, props, children),
  };
});

const { GitaLanguageProvider } = jest.requireActual<typeof import('@/data/gita/language')>('@/data/gita/language');
const GitaVersePage = jest.requireActual<typeof import('../GitaVersePage')>('../GitaVersePage').default;
const SundarkandVersePage = jest.requireActual<typeof import('../SundarkandVersePage')>('../SundarkandVersePage').default;
const RamcharitmanasVersePage = jest.requireActual<typeof import('../RamcharitmanasVersePage')>('../RamcharitmanasVersePage').default;
const ValmikiRamayanVersePage = jest.requireActual<typeof import('../ValmikiRamayanVersePage')>('../ValmikiRamayanVersePage').default;
const { getGitaChapter } = jest.requireActual<typeof import('@/data/gita')>('@/data/gita');
const { getSundarkandChapter } = jest.requireActual<typeof import('@/data/sundarkand')>('@/data/sundarkand');

const LANGS: Lang[] = ['hi', 'en', 'gu', 'kn'];
const DIGIT = /[0-9०-९૦-૯೦-೯]/u;

function texts(element: React.ReactElement, lang: Lang): string[] {
  let tree: TestRenderer.ReactTestRenderer | undefined;
  act(() => {
    tree = TestRenderer.create(<GitaLanguageProvider initialLang={lang}>{element}</GitaLanguageProvider>);
  });
  return tree!.root
    .findAllByType(Text)
    .map((n) => n.props.children)
    .filter((c): c is string => typeof c === 'string');
}

const sundarkandVerse = (id: string) => {
  for (let ch = 1; ch <= 16; ch++) {
    const v = getSundarkandChapter(ch).verses.find((x) => x.id === id);
    if (v) return v;
  }
  throw new Error(`no Sundarkand verse ${id}`);
};

describe('a Granth verse page shows the number only in its pill', () => {
  test.each(LANGS)('Gita 2.47 (%s)', (lang) => {
    const verse = getGitaChapter(2).verses.find((v) => v.number === 47)!;
    const shown = texts(<GitaVersePage verse={verse} sourceId="bhagavad-gita" width={375} />, lang);
    expect(verseRows(shown).length).toBeGreaterThan(0);
    for (const row of verseRows(shown)) expect(row).not.toMatch(DIGIT);
  });

  const pages = [
    ['Sundarkand', SundarkandVersePage, 'sundarkand'],
    ['Ramcharitmanas (re-export)', RamcharitmanasVersePage, 'ramcharitmanas'],
    ['Valmiki Ramayan (re-export)', ValmikiRamayanVersePage, 'valmiki-ramayan'],
  ] as const;

  // A chaupāī (grouped label) and a sub-numbered dohā (क suffix).
  for (const [name, Page, sourceId] of pages) {
    for (const id of ['chaupai-20-5', 'doha-38-a']) {
      test.each(LANGS)(`${name}: ${id} (%s)`, (lang) => {
        const verse = sundarkandVerse(id);
        expect(verse.lines[verse.lines.length - 1]).toMatch(/[0-9]+[कख]?॥$/u);
        const shown = texts(<Page verse={verse} sourceId={sourceId} width={375} />, lang);
        const pill = lang === 'en' || lang === 'kn' ? verse.labelEn : verse.labelHi;
        expect(shown.some((t) => t.includes(pill) || DIGIT.test(t))).toBe(true);
        expect(verseRows(shown).length).toBeGreaterThan(0);
        for (const row of verseRows(shown)) expect(row).not.toMatch(DIGIT);
      });
    }
  }
});

/** Rendered strings that close with a daṇḍa: the recited rows (and a meaning that ends in one). */
function verseRows(shown: string[]): string[] {
  return shown.filter((t) => /(॥|।|\|)\s*$/u.test(t));
}
