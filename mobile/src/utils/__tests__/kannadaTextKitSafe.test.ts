/**
 * Kannada ೋ-after-conjunct gate (RULEBOOK §11.20).
 *
 * iOS draws React Native text through TextKit 1, which misplaces glyphs when the
 * precomposed vowel sign ೋ (U+0CCB) follows a conjunct: a tofu-like gap, a mark
 * stranded at the left edge of the line. The canonically equivalent spelling
 * ೊ + ೕ (U+0CCA U+0CD5) shapes to the same glyphs and is placed correctly.
 *
 * Two halves:
 *  1. the canonical rewrite/finder in kannadaTextKitSafe.ts;
 *  2. a sweep over every shipped source string, so hand-written Kannada cannot
 *     reintroduce the hazard (derived Kannada is covered in transliterate.test.ts).
 *
 * Escapes are deliberate throughout: a precomposed and a decomposed ೋ look identical
 * in an editor, and this file must keep saying which one it means.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { findKannadaTextKitHazards, kannadaTextKitSafe } from '../kannadaTextKitSafe';

const OO = '\u0CCB'; // ೋ precomposed
const O_LEN = '\u0CCA\u0CD5'; // ೊ + ೕ, canonically equivalent
const VIRAMA = '\u0CCD';
const KA = '\u0C95';
const YA = '\u0CAF';
const RA = '\u0CB0';
const TA = '\u0CA4';

describe('kannadaTextKitSafe', () => {
  test('rewrites \u0CCB after a conjunct to \u0CCA + \u0CD5', () => {
    // ಕ್ಯೋಂ — the customs header that showed a box
    expect(kannadaTextKitSafe(`${KA}${VIRAMA}${YA}${OO}\u0C82`)).toBe(`${KA}${VIRAMA}${YA}${O_LEN}\u0C82`);
    // ತ್ರೋ, as in ಚಿತ್ರೋಂ on the Sanatan hub scope line
    expect(kannadaTextKitSafe(`\u0C9A\u0CBF${TA}${VIRAMA}${RA}${OO}\u0C82`)).toBe(
      `\u0C9A\u0CBF${TA}${VIRAMA}${RA}${O_LEN}\u0C82`
    );
  });

  test('covers three-consonant stacks, a nukta on the last consonant and joiners', () => {
    // ಸ್ತ್ರೋ
    expect(kannadaTextKitSafe(`\u0CB8${VIRAMA}${TA}${VIRAMA}${RA}${OO}`)).toBe(
      `\u0CB8${VIRAMA}${TA}${VIRAMA}${RA}${O_LEN}`
    );
    // conjunct ending in ಜ಼ (base + nukta)
    expect(kannadaTextKitSafe(`${KA}${VIRAMA}\u0C9C\u0CBC${OO}`)).toBe(`${KA}${VIRAMA}\u0C9C\u0CBC${O_LEN}`);
    // ZWJ before the virama (ರ‍್ಕೋ) still stacks the second consonant below — measured broken
    expect(kannadaTextKitSafe(`${RA}\u200D${VIRAMA}${KA}${OO}`)).toBe(`${RA}\u200D${VIRAMA}${KA}${O_LEN}`);
    // a joiner after the virama is rewritten too: over-matching is harmless
    expect(kannadaTextKitSafe(`${KA}${VIRAMA}\u200D${YA}${OO}`)).toBe(`${KA}${VIRAMA}\u200D${YA}${O_LEN}`);
    expect(kannadaTextKitSafe(`${KA}${VIRAMA}\u200C${YA}${OO}`)).toBe(`${KA}${VIRAMA}\u200C${YA}${O_LEN}`);
  });

  test('leaves \u0CCB on a single consonant alone', () => {
    const ko = `${KA}${OO}`; // ಕೋ
    expect(kannadaTextKitSafe(ko)).toBe(ko);
    // ಯೋಗ — the common case stays precomposed
    expect(kannadaTextKitSafe(`${YA}${OO}\u0C97`)).toBe(`${YA}${OO}\u0C97`);
    // explicit halant then a NEW word: ಕ್ ಕೋ is not a conjunct
    expect(kannadaTextKitSafe(`${KA}${VIRAMA} ${KA}${OO}`)).toBe(`${KA}${VIRAMA} ${KA}${OO}`);
  });

  test('changes spelling only — the result is canonically equivalent', () => {
    const word = `\u0CB6${VIRAMA}\u0CB2${OO}${KA}`; // ಶ್ಲೋಕ
    const safe = kannadaTextKitSafe(word);
    expect(safe).not.toBe(word);
    expect(safe.normalize('NFC')).toBe(word);
    expect(safe.normalize('NFD')).toBe(word.normalize('NFD'));
  });

  test('rewrites every occurrence in a line, not just the first', () => {
    const cluster = `${KA}${VIRAMA}${YA}`;
    expect(kannadaTextKitSafe(`${cluster}${OO} ${KA}${OO} ${cluster}${OO}\n${cluster}${OO}`)).toBe(
      `${cluster}${O_LEN} ${KA}${OO} ${cluster}${O_LEN}\n${cluster}${O_LEN}`
    );
  });

  test('is idempotent and passes other text through', () => {
    const safe = kannadaTextKitSafe(`${KA}${VIRAMA}${YA}${OO}`);
    expect(kannadaTextKitSafe(safe)).toBe(safe);
    for (const other of ['', 'Verse 2.47', 'क्यों', 'ક્યોં', 'క్యోం', '\u0C95\u0CCD\u0CAF\u0CC7']) {
      expect(kannadaTextKitSafe(other)).toBe(other);
    }
  });

  test('no consonant pair survives the rewrite', () => {
    const consonants: string[] = [];
    for (let cp = 0x0c95; cp <= 0x0cb9; cp++) {
      if (cp !== 0x0ca9 && cp !== 0x0cb4) consonants.push(String.fromCodePoint(cp)); // unassigned
    }
    consonants.push('\u0CDE');
    for (const first of consonants) {
      for (const second of consonants) {
        const cluster = `${first}${VIRAMA}${second}${OO}`;
        expect(findKannadaTextKitHazards(cluster)).toHaveLength(1);
        expect(findKannadaTextKitHazards(kannadaTextKitSafe(cluster))).toHaveLength(0);
      }
    }
  });
});

describe('findKannadaTextKitHazards', () => {
  test('reports the word holding each hazard', () => {
    const line = `\u0C90\u0CB8\u0CBE ${KA}${VIRAMA}${YA}${OO}\u0C82? ${KA}${OO}`; // ಐಸಾ ಕ್ಯೋಂ? ಕೋ
    expect(findKannadaTextKitHazards(line)).toEqual([`${KA}${VIRAMA}${YA}${OO}\u0C82`]);
  });

  test('is empty for safe text', () => {
    expect(findKannadaTextKitHazards(`${KA}${VIRAMA}${YA}${O_LEN}\u0C82`)).toEqual([]);
    expect(findKannadaTextKitHazards('\u0CAD\u0C97\u0CB5\u0CA6\u0CCD \u0C97\u0CC0\u0CA4\u0CBE')).toEqual([]);
    expect(findKannadaTextKitHazards('')).toEqual([]);
  });
});

// ─── Sweep: every shipped source string ──────────────────────────────────────

const SRC = join(__dirname, '..', '..');
const MOBILE = join(SRC, '..');

function sourceFiles(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    if (name === '__tests__' || name === 'node_modules') continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) sourceFiles(path, out);
    else if (/\.(ts|tsx|json|swift|kt)$/.test(name)) out.push(path);
  }
  return out;
}

describe('shipped Kannada text', () => {
  test('never spells \u0CCB after a conjunct with the precomposed U+0CCB', () => {
    const offenders: string[] = [];
    // App source, plus the native widget strings (same spelling, so a label reads
    // identically in the app and on the home screen).
    const roots = [...sourceFiles(SRC), ...sourceFiles(join(MOBILE, 'plugins', 'home-widgets')), join(MOBILE, 'App.tsx')];
    expect(roots.length).toBeGreaterThan(500); // the walk found the tree, not an empty folder
    for (const path of roots) {
      const text = readFileSync(path, 'utf8');
      if (!text.includes(OO)) continue;
      const hazards = findKannadaTextKitHazards(text);
      if (hazards.length > 0) {
        offenders.push(`${relative(MOBILE, path)}: ${hazards.length} — ${[...new Set(hazards)].slice(0, 5).join(', ')}`);
      }
    }
    // A failure here means hand-written Kannada reintroduced the spelling iOS
    // mis-draws. Fix the text (run it through kannadaTextKitSafe, or type
    // ೊ U+0CCA then ೕ U+0CD5 in place of ೋ U+0CCB); do not exempt the file.
    expect(offenders).toEqual([]);
  });
});
