import * as fs from 'node:fs';
import * as path from 'node:path';

/**
 * W21 — screen-reader labels follow the reading language (design.md §12).
 *
 * About half of the app's `accessibilityLabel`s were hard-coded English, so a
 * Hindi TalkBack/VoiceOver user heard English control names under a fully Indic
 * screen. This guard makes the debt a ratchet:
 *
 *  • A NEW English-only label literal fails here. Write it through
 *    `contentByLang` / `pick` (see `components/LocationPickerModal.tsx`).
 *  • Today's offenders are recorded per file in
 *    `accessibilityLabelBaseline.json`. A file may hold FEWER than its baseline,
 *    never more, and a file not in the baseline may hold none.
 *  • After localizing labels, lower the baseline in the same change:
 *    `UPDATE_A11Y_BASELINE=1 npx jest src/components/__tests__/accessibilityLabelLanguage.test.ts`
 *    (the update refuses to RAISE any count).
 *
 * BEFORE changing a label, grep `mobile/.maestro/` for its text. If a flow
 * selects it, give the control a `testID` and switch the flow to `id:` first —
 * a localized label is no longer a stable selector (wiki: e2e-verification).
 * design.md §12 keeps Home grid-tile labels English for the e2e suite; change
 * those only together with their flows.
 *
 * What counts as an offender: an `accessibilityLabel` whose whole value is a
 * string or template literal containing Latin words — `="Close"`,
 * `={'Close'}`, ``={`Close ${name}`}``. A value built by a call or a ternary is
 * not scanned; this is a floor for the common case, not a proof.
 */

const SRC = path.resolve(__dirname, '..', '..');
const ROOTS = ['screens', 'components'];
const BASELINE_PATH = path.join(__dirname, 'accessibilityLabelBaseline.json');

const LITERAL_LABEL = /accessibilityLabel=(?:"([^"]*)"|\{\s*'([^']*)'\s*\}|\{\s*`([^`]*)`\s*\})/g;

function sourceFiles(dir: string, acc: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === '__tests__') continue;
      sourceFiles(full, acc);
    } else if (entry.name.endsWith('.tsx')) {
      acc.push(full);
    }
  }
  return acc;
}

export function englishOnlyLabels(source: string): string[] {
  const found: string[] = [];
  for (const match of source.matchAll(LITERAL_LABEL)) {
    const value = match[1] ?? match[2] ?? match[3] ?? '';
    // Interpolations are data (a name, a count); only the fixed words count.
    if (/[A-Za-z]{2}/.test(value.replace(/\$\{[^}]*\}/g, ''))) found.push(value);
  }
  return found;
}

function scan(): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const root of ROOTS) {
    for (const file of sourceFiles(path.join(SRC, root))) {
      const count = englishOnlyLabels(fs.readFileSync(file, 'utf8')).length;
      if (count > 0) counts[path.relative(SRC, file).split(path.sep).join('/')] = count;
    }
  }
  return Object.fromEntries(Object.entries(counts).sort(([a], [b]) => a.localeCompare(b)));
}

const baseline: Record<string, number> = JSON.parse(fs.readFileSync(BASELINE_PATH, 'utf8'));

describe('accessibility labels follow the reading language', () => {
  test('the scanner recognises the three literal forms and ignores localized values', () => {
    expect(englishOnlyLabels('<A accessibilityLabel="Close" />')).toEqual(['Close']);
    expect(englishOnlyLabels("<A accessibilityLabel={'Close'} />")).toEqual(['Close']);
    expect(englishOnlyLabels('<A accessibilityLabel={`Open ${name}`} />')).toEqual(['Open ${name}']);
    expect(englishOnlyLabels('<A accessibilityLabel={`${name}`} />')).toEqual([]);
    expect(englishOnlyLabels("<A accessibilityLabel={contentByLang(lang, 'बंद करें', 'Close')} />")).toEqual([]);
    expect(englishOnlyLabels('<A accessibilityLabel="बंद करें" />')).toEqual([]);
  });

  test('no file holds more English-only label literals than its recorded baseline', () => {
    const current = scan();
    if (process.env.UPDATE_A11Y_BASELINE === '1') {
      const lowered: Record<string, number> = {};
      for (const [file, count] of Object.entries(current)) {
        // Never raise: a new offender must be fixed, not recorded.
        if (baseline[file] !== undefined) lowered[file] = Math.min(count, baseline[file]);
      }
      fs.writeFileSync(BASELINE_PATH, `${JSON.stringify(lowered, null, 2)}\n`);
    }
    const offenders = Object.entries(current)
      .filter(([file, count]) => count > (baseline[file] ?? 0))
      .map(([file, count]) => `${file}: ${count} English-only label(s), baseline ${baseline[file] ?? 0}`);
    expect(offenders).toEqual([]);
  });

  test('the baseline only lists files that still exist', () => {
    const missing = Object.keys(baseline).filter((file) => !fs.existsSync(path.join(SRC, file)));
    expect(missing).toEqual([]);
  });
});
