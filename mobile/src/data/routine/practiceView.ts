/**
 * Pure view-model for the Today's Practice screen (PRD-10). Keeping the summary
 * lines, the "offered" item tail, and the mala-bead math out of the component
 * makes them unit-testable without a provider tree (same convention as
 * `components/routineBannerView.ts`). No React, no theme — strings only.
 *
 * Numerals stay Western in every language, matching the existing screen
 * (`{done}/{total}`); only the surrounding words vary. Each helper takes the
 * reading language and selects authored copy.
 */

import type { Lang } from '@/data/gita/language';
import { contentByLang, pick } from '@/utils/localize';

export type PracticeSummary = {
  /** Headline, e.g. "4 of 6" or "6 of 6 offered". */
  big: string;
  /** Sub-line, e.g. "2 readings remaining" or "Today's practice is complete". */
  sub: string;
  /** True only when there is something scheduled and all of it is offered. */
  allDone: boolean;
};

/** Headline + sub-line for the completion summary card. */
export function practiceSummary(doneCount: number, total: number, lang: Lang): PracticeSummary {
  const allDone = total > 0 && doneCount >= total;
  if (allDone) {
    return {
      allDone: true,
      big: pick(lang, {
        hi: `${total} में से ${total} अर्पित`, en: `${total} of ${total} offered`,
        gu: `${total}માંથી ${total} અર્પણ કર્યાં`, kn: `${total} ರಲ್ಲಿ ${total} ಅರ್ಪಿಸಲಾಗಿದೆ`,
        mr: `${total} पैकी ${total} अर्पण केले`, te: `${total}లో ${total} సమర్పించారు`,
      }),
      sub: pick(lang, {
        hi: 'आज की साधना पूर्ण', en: "Today's practice is complete",
        gu: 'આજની સાધના પૂરી થઈ', kn: 'ಇಂದಿನ ಸಾಧನೆ ಪೂರ್ಣಗೊಂಡಿದೆ',
        mr: 'आजची साधना पूर्ण झाली', te: 'నేటి సాధన పూర్తయింది',
      }),
    };
  }
  const remaining = Math.max(0, total - doneCount);
  return {
    allDone: false,
    big: pick(lang, {
      hi: `${total} में से ${doneCount}`, en: `${doneCount} of ${total}`,
      gu: `${total}માંથી ${doneCount}`, kn: `${total} ರಲ್ಲಿ ${doneCount}`,
      mr: `${total} पैकी ${doneCount}`, te: `${total}లో ${doneCount}`,
    }),
    sub: pick(lang, {
      hi: `${remaining} पाठ शेष`, en: `${remaining} reading${remaining === 1 ? '' : 's'} remaining`,
      gu: `${remaining} પાઠ બાકી`, kn: `ಇನ್ನೂ ${remaining} ಪಾಠ ಬಾಕಿ`,
      mr: `${remaining} पाठ बाकी`, te: `ఇంకా ${remaining} పాఠాలు`,
    }),
  };
}

/**
 * Formats an epoch-ms completion time as a 24-hour clock, e.g. "07:12".
 * Returns null for a missing/sentinel time (0 = "offered, time unknown" — a
 * migrated legacy mark or an auto-japam completion that carries no timestamp),
 * so callers fall back to a plain "offered".
 */
export function formatOfferedTime(ms: number | undefined): string | null {
  if (ms == null || ms <= 0 || !Number.isFinite(ms)) return null;
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** The state tail shown on an item row: "offered 07:12" / "offered" / "Tap to read". */
export function offeredTail(done: boolean, doneAt: number | undefined, lang: Lang): string {
  if (!done) return contentByLang(lang, 'पढ़ने के लिए टैप करें', 'Tap to read');
  const t = formatOfferedTime(doneAt);
  const offered = pick(lang, {
    hi: 'अर्पित', en: 'offered', gu: 'અર્પણ કર્યું', kn: 'ಅರ್ಪಿಸಲಾಗಿದೆ', mr: 'अर्पण केले', te: 'సమర్పించారు',
  });
  if (!t) return offered;
  return lang === 'en' ? `${offered} ${t}` : `${t} · ${offered}`;
}

export type MalaBeads = {
  /** Beads drawn lit, capped at `capacity`. */
  lit: number;
  /** Total beads drawn (excludes the meru). */
  capacity: number;
  /** Index of the most-recent lit bead (the one that pulses), or -1 if none. */
  todayIndex: number;
  /** True when the streak is 0 (draw an all-unlit "start your mala" string). */
  empty: boolean;
};

/**
 * Bead layout for the mala streak strip. The numeric streak label stays
 * authoritative; the strip caps at `capacity` beads so a long streak doesn't
 * overflow the row. The most-recent lit bead is flagged for a gentle pulse.
 */
export function malaBeads(streak: number, capacity = 7): MalaBeads {
  const lit = Math.max(0, Math.min(streak, capacity));
  return { lit, capacity, todayIndex: lit - 1, empty: streak <= 0 };
}

/** Label beside the mala, e.g. "7 day mala" / "start your mala today". */
export function malaLabel(streak: number, lang: Lang): string {
  if (streak <= 0) return pick(lang, {
    hi: 'आज से माला आरम्भ करें', en: 'Start your mala today',
    gu: 'આજે માળા શરૂ કરો', kn: 'ಇಂದೇ ಮಾಲೆ ಆರಂಭಿಸಿ',
    mr: 'आजच माळ सुरू करा', te: 'ఈరోజే మాల ప్రారంభించండి',
  });
  return pick(lang, {
    hi: `${streak} दिन की माला`, en: `${streak} day mala`,
    gu: `${streak} દિવસની માળા`, kn: `${streak} ದಿನಗಳ ಮಾಲೆ`,
    mr: `${streak} दिवसांची माळ`, te: `${streak} రోజుల మాల`,
  });
}
