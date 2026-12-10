/**
 * Weekday → deity (vaar) suggestion map. Used only to pre-suggest content when
 * building a `weekday` routine; always overridable by the user.
 *
 * `VAAR_DEITY` is the *content-filter* tag and must be a deity the catalog ships
 * (see src/data/deities.ts). `WEEKDAY_DEITY_LABEL` is the *display* name shown to
 * the user, which can name the traditional presiding deity even when we don't yet
 * ship its content — e.g. Saturday is Shani Dev (with Hanuman worshipped for
 * relief from Shani), so we label it "Shani Dev · Hanuman" but surface Hanuman
 * content, the only one available.
 */
import type { Deity } from '@/data/texts';
import type { Lang } from '@/data/gita/language';
import { contentByLang, type LocalizedStrings } from '@/utils/localize';

/** 0 = Sunday … 6 = Saturday. Content-filter tag (must exist in the catalog). */
export const VAAR_DEITY: Readonly<Record<number, Deity>> = {
  0: 'savitr', // Ravivar — Surya
  1: 'shiva', // Somvar — Shiva
  2: 'hanuman', // Mangalvar — Hanuman
  3: 'ganesha', // Budhvar — Ganesha
  4: 'vishnu', // Guruvar — Vishnu
  5: 'durga', // Shukravar — Devi
  6: 'hanuman', // Shanivar — Shani Dev / Hanuman (Hanuman content surfaced)
};

export function deityForWeekday(weekday: number): Deity {
  return VAAR_DEITY[weekday];
}

/** Display label for the weekday's presiding deity (bilingual). */
export const WEEKDAY_DEITY_LABEL: Readonly<Record<number, { hi: string; en: string }>> = {
  0: { hi: 'सूर्य देव', en: 'Surya' },
  1: { hi: 'शिव', en: 'Shiva' },
  2: { hi: 'हनुमान', en: 'Hanuman' },
  3: { hi: 'गणेश', en: 'Ganesha' },
  4: { hi: 'विष्णु', en: 'Vishnu' },
  5: { hi: 'दुर्गा', en: 'Durga' },
  6: { hi: 'शनि देव · हनुमान', en: 'Shani Dev · Hanuman' },
};

export function deityLabelForWeekday(weekday: number, lang: Lang): string {
  const l = WEEKDAY_DEITY_LABEL[weekday];
  return contentByLang(lang, l.hi, l.en);
}

export type WeekdayLabel = LocalizedStrings & { short: string; shortHi: string };

/** Index 0 = Sunday … 6 = Saturday. */
export const WEEKDAY_LABELS: readonly WeekdayLabel[] = [
  { hi: 'रविवार', en: 'Sunday', gu: 'રવિવાર', kn: 'ಭಾನುವಾರ', mr: 'रविवार', te: 'ఆదివారం', short: 'Sun', shortHi: 'रवि' },
  { hi: 'सोमवार', en: 'Monday', gu: 'સોમવાર', kn: 'ಸೋಮವಾರ', mr: 'सोमवार', te: 'సోమవారం', short: 'Mon', shortHi: 'सोम' },
  { hi: 'मंगलवार', en: 'Tuesday', gu: 'મંગળવાર', kn: 'ಮಂಗಳವಾರ', mr: 'मंगळवार', te: 'మంగళవారం', short: 'Tue', shortHi: 'मंगल' },
  { hi: 'बुधवार', en: 'Wednesday', gu: 'બુધવાર', kn: 'ಬುಧವಾರ', mr: 'बुधवार', te: 'బుధవారం', short: 'Wed', shortHi: 'बुध' },
  { hi: 'गुरुवार', en: 'Thursday', gu: 'ગુરુવાર', kn: 'ಗುರುವಾರ', mr: 'गुरुवार', te: 'గురువారం', short: 'Thu', shortHi: 'गुरु' },
  { hi: 'शुक्रवार', en: 'Friday', gu: 'શુક્રવાર', kn: 'ಶುಕ್ರವಾರ', mr: 'शुक्रवार', te: 'శుక్రవారం', short: 'Fri', shortHi: 'शुक्र' },
  { hi: 'शनिवार', en: 'Saturday', gu: 'શનિવાર', kn: 'ಶನಿವಾರ', mr: 'शनिवार', te: 'శనివారం', short: 'Sat', shortHi: 'शनि' },
];

/** Three-to-five-letter weekday names in each reading language, Sunday first. */
const WEEKDAY_SHORT: Readonly<Record<Lang, readonly string[]>> = {
  hi: ['रवि', 'सोम', 'मंगल', 'बुध', 'गुरु', 'शुक्र', 'शनि'],
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  gu: ['રવિ', 'સોમ', 'મંગળ', 'બુધ', 'ગુરુ', 'શુક્ર', 'શનિ'],
  kn: ['ಭಾನು', 'ಸೋಮ', 'ಮಂಗಳ', 'ಬುಧ', 'ಗುರು', 'ಶುಕ್ರ', 'ಶನಿ'],
  mr: ['रवि', 'सोम', 'मंगळ', 'बुध', 'गुरु', 'शुक्र', 'शनि'],
  te: ['ఆది', 'సోమ', 'మంగళ', 'బుధ', 'గురు', 'శుక్ర', 'శని'],
};

/** Short weekday label for a chip or a caption; an out-of-range day reads as empty. */
export function weekdayShort(weekday: number, lang: Lang): string {
  return WEEKDAY_SHORT[lang]?.[weekday] ?? WEEKDAY_SHORT.en[weekday] ?? '';
}
