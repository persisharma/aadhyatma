/**
 * Panchang terms that have a tap-to-explain sheet (W23, design.md §33).
 *
 * Kept apart from `panchangTerms.ts` on purpose: this file is a few constants a
 * tile can import statically, while the definitions themselves load the Sanatan
 * Parichay lesson content and stay behind a lazy boundary.
 *
 * A term is listed in `EXPLAINED_PANCHANG_TERMS` ONLY when a definition already
 * ships in this repo. The explainer never carries newly written devotional or
 * astrological copy; a term without shipped, reviewed copy is named in
 * `PANCHANG_TERMS_AWAITING_COPY` and simply has no sheet until an editor
 * authors and signs it off (RULEBOOK §9, §11; plan Q8).
 */
export const EXPLAINED_PANCHANG_TERMS = ['tithi', 'nakshatra', 'yoga', 'karana'] as const;
export type PanchangTermId = (typeof EXPLAINED_PANCHANG_TERMS)[number];

export const PANCHANG_TERMS_AWAITING_COPY = [
  'vara',
  'choghadiya',
  'choghadiya-kinds',
  'rahu-kaal',
  'gulika-kaal',
  'yamaganda',
  'abhijit-muhurat',
  'brahma-muhurta',
  'calendar-system',
  'shubh-yoga',
  'disha-shool',
  'kshaya-vriddhi',
] as const;
