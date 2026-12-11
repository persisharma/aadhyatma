/**
 * Kannada ೋ after a conjunct — the one canonical rule (RULEBOOK §11.20).
 *
 * WHAT BREAKS. React Native draws iOS text through TextKit 1 (NSLayoutManager). When
 * the precomposed vowel sign ೋ (U+0CCB) follows a conjunct, shaping turns that ONE
 * character into glyphs that sit on both sides of the stacked consonant:
 *
 *     ಕ್ಯೋ  →  [ಕ + ೆ ligature] [ೂ] [below-base ಯ] [ೕ length mark]
 *
 * TextKit's glyph bookkeeping loses track of the split and positions the pieces
 * wrongly: the below-base consonant lands at the left edge of the line and the rest
 * shifts, which reads as a box-like gap with displaced marks. Whether a given
 * occurrence breaks depends on the text around it (roughly two in three do), which is
 * why the same word can be right in one label and wrong in the next.
 *
 * WHAT IT IS NOT. Not the font: both bundled Noto Serif Kannada weights and the system
 * Noto Sans Kannada fail identically, at every size and with every text attribute.
 * Not the data: the code points are valid, and CoreText (CTLine) and HarfBuzz shape
 * them correctly — so Android is unaffected.
 *
 * THE FIX. Spell the vowel as its canonical decomposition ೊ + ೕ (U+0CCA U+0CD5). It
 * is the same text (NFC recomposes it), shapes to the same glyphs at the same
 * positions on both platforms, and gives TextKit one character per side of the stack.
 * Measured: 0 misplaced glyphs over every consonant pair, three fonts, two sizes.
 *
 * Only ೋ after a conjunct is rewritten; ೋ on a single consonant (ಯೋಗ, ಲೋಕ) is drawn
 * correctly and stays precomposed. Gujarati, Telugu and Devanagari need no such rule.
 *
 * Derived Kannada goes through this in `toKannada`; hand-written Kannada is held to it
 * by the sweep in `__tests__/kannadaTextKitSafe.test.ts`. Do not reimplement the pattern.
 */

/**
 * virama · optional ZWNJ/ZWJ · consonant · optional nukta · ೋ
 *
 * Any virama inside the cluster counts, so stacks of three (ಸ್ತ್ರೋ) match on their last
 * pair. A joiner after the virama was measured safe, and is matched anyway: the
 * rewrite is always correct, so over-matching costs nothing and keeps the rule simple.
 */
const HAZARD = /(\u0CCD[\u200C\u200D]?[\u0C95-\u0CB9\u0CDD\u0CDE]\u0CBC?)\u0CCB/;
const HAZARD_ALL = new RegExp(HAZARD.source, 'g');

/** Unbroken run of Kannada letters, marks and joiners around a hazard — for reports. */
const WORD = /[\u0C80-\u0CFF\u200C\u200D]+/g;

/** Rewrites ೋ after a conjunct as ೊ + ೕ. Canonically equivalent; idempotent. */
export function kannadaTextKitSafe(text: string): string {
  return text.includes('\u0CCB') ? text.replace(HAZARD_ALL, '$1\u0CCA\u0CD5') : text;
}

/** The words in `text` that still spell ೋ after a conjunct with U+0CCB. */
export function findKannadaTextKitHazards(text: string): string[] {
  if (!text.includes('\u0CCB')) return [];
  return (text.match(WORD) ?? []).filter((word) => HAZARD.test(word));
}
