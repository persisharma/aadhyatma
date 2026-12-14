import fs from 'node:fs';
import path from 'node:path';
import type * as TS from 'typescript';
import { contentByLang } from '../localize';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const ts: typeof TS = require('typescript');

/**
 * Marathi shares Hindi's script, so `contentByLang(lang, hi, en)` has nothing to
 * re-script: a Marathi reader gets the Hindi string verbatim. For titles and Sanskrit
 * terms that is correct; for prose it is the "Marathi did not change the language" bug.
 * The 4th argument carries the authored Marathi, and this suite keeps new Hindi-prose
 * call sites from shipping without one.
 */

describe('contentByLang — Marathi override', () => {
  test('mr uses the authored Marathi when given', () => {
    expect(contentByLang('mr', 'सेटिंग्स खोलें', 'Open Settings', 'सेटिंग्ज उघडा')).toBe('सेटिंग्ज उघडा');
  });

  test('mr falls back to the Devanagari when the two languages coincide', () => {
    expect(contentByLang('mr', 'हनुमान चालीसा', 'Hanuman Chalisa')).toBe('हनुमान चालीसा');
    expect(contentByLang('mr', 'पंचांग', 'Panchang', '')).toBe('पंचांग');
  });

  test('the Marathi argument never leaks into another language', () => {
    const args = ['सेटिंग्स खोलें', 'Open Settings', 'सेटिंग्ज उघडा'] as const;
    expect(contentByLang('hi', ...args)).toBe('सेटिंग्स खोलें');
    expect(contentByLang('en', ...args)).toBe('Open Settings');
    expect(contentByLang('gu', ...args)).toBe('સેટિંગ્સ ખોલેં');
    expect(contentByLang('kn', ...args)).toBe('ಸೇಟಿಂಗ್ಸ ಖೋಲೇಂ');
    expect(contentByLang('te', ...args)).toBe('సేటింగ్స ఖోలేం');
  });
});

const SRC_ROOT = path.resolve(__dirname, '../..');
const APP_ROOT = path.resolve(SRC_ROOT, '..');

/**
 * Words that are Hindi and not Marathi — postpositions, auxiliaries and the common
 * imperative forms. One of these inside the Hindi argument means the string is Hindi
 * prose a Marathi reader would see untranslated. Deliberately conservative: words the
 * two languages share (दिन, का, की, या, ही, तो…) are left out to avoid false positives.
 */
const HINDI_ONLY = [
  'है', 'हैं', 'था', 'थी', 'थे', 'और', 'के', 'को', 'में', 'से', 'यह', 'वह', 'नहीं', 'लिए', 'करें',
  'अपना', 'अपनी', 'अपने', 'आपका', 'आपकी', 'आपके', 'कोई', 'कुछ', 'भी', 'तक', 'इस', 'उस', 'कैसे',
  'क्या', 'क्यों', 'कब', 'कहाँ', 'देखें', 'खोलें', 'चुनें', 'जोड़ें', 'हटाएँ', 'हटाएं', 'बदलें',
  'पढ़ें', 'सुनें', 'रखें', 'जानें', 'गया', 'गई', 'गए', 'रहा', 'रही', 'रहे', 'सकते', 'सकता',
  'सकती', 'चाहिए', 'वाला', 'वाली', 'वाले', 'अभी', 'यहाँ', 'यहां', 'वहाँ', 'सभी', 'पहले', 'फिर',
  'दिखाएँ', 'छिपाएँ', 'सहेजें', 'बनाएँ', 'पूछें',
];
// Letters only: the danda (U+0964/5) sits inside the Devanagari block but ends a word.
const DEVA_LETTER = '\\u0900-\\u0963\\u0966-\\u097f';
const HINDI_PROSE = new RegExp(`(^|[^${DEVA_LETTER}])(${HINDI_ONLY.join('|')})(?![${DEVA_LETTER}])`);

/**
 * Call sites whose Marathi is produced by a sibling branch instead of the 4th argument.
 * Keyed `<file>::<hindi argument source>`.
 */
const HANDLED_ELSEWHERE = new Set<string>([
  // Marathi puts पर्यंत AFTER the time, so the prefix slot cannot carry it; both sites
  // render `${time} पर्यंत` from an explicit `lang === 'mr'` branch.
  "src/components/MuhuratGlanceCard.tsx::' तक '",
  "src/screens/PanchangScreen.tsx::'तक '",
]);

function sourceFiles(dir: string, out: string[] = []): string[] {
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    if (fs.statSync(full).isDirectory()) {
      if (name === '__tests__' || name === '__mocks__') continue;
      sourceFiles(full, out);
    } else if (/\.tsx?$/.test(name) && !/\.test\./.test(name)) {
      out.push(full);
    }
  }
  return out;
}

function hindiProseLiteral(node: TS.Node): boolean {
  let found = false;
  const visit = (n: TS.Node) => {
    if (found) return;
    // A nested contentByLang is its own call site and is checked on its own.
    if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && n.expression.text === 'contentByLang') return;
    const literal =
      ts.isStringLiteral(n) ||
      ts.isNoSubstitutionTemplateLiteral(n) ||
      n.kind === ts.SyntaxKind.TemplateHead ||
      n.kind === ts.SyntaxKind.TemplateMiddle ||
      n.kind === ts.SyntaxKind.TemplateTail;
    if (literal && HINDI_PROSE.test((n as TS.LiteralLikeNode).text)) {
      found = true;
      return;
    }
    ts.forEachChild(n, visit);
  };
  visit(node);
  return found;
}

test('every Hindi-prose contentByLang call site carries authored Marathi', () => {
  const offenders: string[] = [];
  for (const file of [...sourceFiles(SRC_ROOT), path.join(APP_ROOT, 'App.tsx')]) {
    const text = fs.readFileSync(file, 'utf8');
    if (!text.includes('contentByLang')) continue;
    const rel = path.relative(APP_ROOT, file).split(path.sep).join('/');
    const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
    const visit = (n: TS.Node) => {
      if (
        ts.isCallExpression(n) &&
        ts.isIdentifier(n.expression) &&
        n.expression.text === 'contentByLang' &&
        n.arguments.length === 3 &&
        hindiProseLiteral(n.arguments[1])
      ) {
        const hi = n.arguments[1].getText(sf);
        if (!HANDLED_ELSEWHERE.has(`${rel}::${hi}`)) {
          offenders.push(`${rel}:${sf.getLineAndCharacterOfPosition(n.getStart()).line + 1}  ${hi}`);
        }
      }
      ts.forEachChild(n, visit);
    };
    visit(sf);
  }
  // Fix: pass the Marathi as the 4th argument — contentByLang(lang, hi, en, mr).
  expect(offenders).toEqual([]);
});
