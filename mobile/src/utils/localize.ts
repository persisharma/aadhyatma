/**
 * Six-language selection helpers. The content corpus is authored bilingually
 * (Devanagari + English/romanized fields). When a regional edition is missing,
 * Gujarati, Kannada and Telugu use script transliteration, and Marathi
 * reads the Devanagari directly (same script). See
 * docs/superpowers/specs/2026-06-13-gujarati-kannada-language-support-design.md and
 * docs/superpowers/specs/2026-11-24-telugu-marathi-language-support-design.md.
 *
 * Which helper to use:
 * - `pick`            — free UI prose (button labels, headings): all six hand-authored.
 * - `contentByLang`   — exact bilingual label pairs use regionalLabels. Other titles
 *                       and terms keep their existing regional script rendering.
 * - `verseLinesByLang`— recitation text: gu/kn/te always re-script the Devanagari lines
 *                       and mr keeps them (never the romanization).
 * - `authoredByLang`  — authored content objects (kids stories, comics) that carry
 *                       hi/en/gu/kn and optionally mr/te: mr falls back to the Hindi
 *                       text, te to the Hindi text re-scripted into Telugu.
 * - `meaningByLang` / `commentaryByLang` — prose meaning policy (see below).
 *
 * Use verseMeaningByLang with the complete row to retain all authored meanings.
 * For a missing regional field, Gujarati, Kannada and Telugu use the Hindi gloss
 * in the selected script, and Marathi uses the Hindi gloss in Devanagari.
 * `meaningSourceLang` reports which language's typography the meaning body should use
 * (now identity — each language styles in its own script).
 */

import { regionalEdition } from './regionalEdition';
import { regionalParagraphs, regionalText } from './regionalProse';
import type { Lang } from '@/data/gita/language';
import { verseLinesForDisplay } from './versePresentation';
import { readableRomanization } from './readableRomanization';
import { transliterateDevanagari } from './transliterate';

export type LocalizedStrings = { hi: string; en: string; gu: string; kn: string; mr: string; te: string };

/** UI chrome strings — every language explicitly authored at the call site. */
export function pick(lang: Lang, s: LocalizedStrings): string {
  return s[lang];
}

/** Languages whose script differs from Devanagari and is derived from it at runtime. */
export type RescriptLang = 'gu' | 'kn' | 'te';

export function isRescriptLang(lang: Lang): lang is RescriptLang {
  return lang === 'gu' || lang === 'kn' || lang === 'te';
}

/** Languages read in Devanagari script (Hindi and Marathi). */
export function isDevanagariLang(lang: Lang): lang is 'hi' | 'mr' {
  return lang === 'hi' || lang === 'mr';
}

/**
 * Authored per-language content (kids stories, comics, data copy) that predates the
 * mr/te reading languages: hi/en/gu/kn are required, mr/te optional. Missing mr shows
 * the Hindi text (same script); missing te shows the Hindi text re-scripted to Telugu.
 */
export type AuthoredStrings = { hi: string; en: string; gu: string; kn: string; mr?: string; te?: string };

export function authoredByLang(lang: Lang, s: AuthoredStrings): string {
  if (lang === 'mr') return s.mr || s.hi;
  if (lang === 'te') return s.te || transliterateDevanagari(s.hi, 'te');
  return s[lang];
}

// Keep the multilingual catalog out of Hindi and English cold starts.
function regionalLabel(lang: Lang, hi: string, en: string) {
  const labels: typeof import('./regionalLabels') = require('./regionalLabels');
  const exact = labels.regionalLabel(lang, hi, en);
  if (exact !== undefined || lang === 'hi' || lang === 'en') return exact;
  // Home and Panchang carry the previous observance until sunrise. Translate
  // the name as its own pair, so the night suffix cannot hide a known name.
  if (hi.endsWith(' की रात्रि') && en.endsWith(' night')) {
    const h = hi.slice(0, -' की रात्रि'.length);
    const e = en.slice(0, -' night'.length);
    const name = labels.regionalLabel(lang, h, e) ?? regionalText(lang, h, e) ?? transliterateDevanagari(h, lang);
    return { gu: `${name}ની રાત`, kn: `${name} ರಾತ್ರಿ`, mr: `${name} · रात्र`, te: `${name} రాత్రి` }[lang];
  }
  // Only load the chart vocabulary for a composed Rashifal sentence. The
  // formatter validates both sources, including the variable placements.
  if (en.length <= 420 && hi.length <= 420 &&
    (/^(?:Today's (?:Moon in house|supportive transit belongs to|pause cue involves)|Give calm, orderly attention to |Pause before rushing or forcing certainty around |Where could |[A-Za-z]+ (?:in house |· house ))/.test(en)
      || en.includes(": this planet also appears in this area's transit signals."))) {
    const { regionalRashifal }: typeof import('./regionalRashifal') = require('./regionalRashifal');
    return regionalRashifal(lang, hi, en);
  }
  return undefined;
}

/** Prefer exact authored label pairs. Unlisted titles and terms keep their source wording. */
export function contentByLang(lang: Lang, hi: string, en: string): string {
  if (lang === 'hi') return hi;
  if (lang === 'en') return en;
  return regionalLabel(lang, hi, en) ?? regionalText(lang, hi, en) ?? transliterateDevanagari(hi, lang);
}

/** Preserve the existing Hindi and English control names while matching the regional display text. */
export function spokenLabel(lang: Lang, original: string, hi: string, en = original): string {
  return lang === 'hi' || lang === 'en' ? original : contentByLang(lang, hi, en);
}

/**
 * The language whose typography/styling the meaning body should use — identity:
 * each language renders the meaning in its own script.
 */
export function meaningSourceLang(lang: Lang): Lang {
  return lang;
}

/** Authored native meaning translations, when they exist. Native-only: omit/empty → fall back. */
export type NativeMeaning = { gu?: string; kn?: string; mr?: string; te?: string };

/**
 * Select only the requested language's authored meaning. The script fallback
 * is computed for display and must never be written back into content.
 */
export function meaningByLang(
  lang: Lang,
  meaningHi: string,
  meaningEn: string,
  native?: NativeMeaning
): string {
  if (lang === 'en') return meaningEn;
  // Some older screens pass static help and error copy to this helper.
  // Never reinterpret a verse as a label, even when its meaning is missing.
  if (!native && lang !== 'hi') {
    const message = regionalLabel(lang, meaningHi, meaningEn) ?? regionalText(lang, meaningHi, meaningEn);
    if (message !== undefined) return message;
  }
  if (lang === 'hi') return meaningHi;
  return native?.[lang] || regionalEdition(lang, 'meaning', meaningHi, meaningEn)
    || (lang === 'mr' ? meaningHi : transliterateDevanagari(meaningHi, lang));
}

/** Commentary paragraphs follow the meaning policy. */
export function commentaryByLang(
  lang: Lang,
  commentaryHi: readonly string[],
  commentaryEn: readonly string[],
  native?: import('./regionalMeanings').RegionalBody
): readonly string[] {
  if (lang === 'en') return commentaryEn;
  if (lang === 'hi') return commentaryHi;
  const translated = native?.[lang] ?? regionalParagraphs(lang, commentaryHi, commentaryEn);
  if (translated?.length) return translated;
  if (isRescriptLang(lang)) return commentaryHi.map((p) => transliterateDevanagari(p, lang));
  return commentaryHi; // 'hi'
}

/**
 * Verse/recitation lines. `devaLines` is the Devanagari source (`lines`/`sanskrit`),
 * `latinLines` the curated romanization (`linesEn`/`transliteration`). en shows the
 * romanization respelled for reading (`readableRomanization`, design.md §3.1). Arrays
 * stay referentially stable per input for hi/en (FlatList data).
 */
export function verseLinesByLang(
  lang: Lang,
  devaLines: readonly string[],
  latinLines: readonly string[],
  referenceLabel?: string
): readonly string[] {
  const deva = verseLinesForDisplay(devaLines, referenceLabel);
  if (isDevanagariLang(lang)) return deva;
  if (lang === 'en') return readableRomanization(verseLinesForDisplay(latinLines, referenceLabel));
  return deva.map((l) => transliterateDevanagari(l, lang));
}

/** The visible page, read-aloud and both share formats must select identical prose. */
export function verseMeaningByLang(
  lang: Lang,
  verse: import('./regionalMeanings').RegionalMeanings & { meaningHi?: string; meaningEn?: string }
): string {
  return meaningByLang(lang, verse.meaningHi ?? '', verse.meaningEn ?? '', {
    gu: verse.meaningGu, kn: verse.meaningKn, mr: verse.meaningMr, te: verse.meaningTe,
  });
}
