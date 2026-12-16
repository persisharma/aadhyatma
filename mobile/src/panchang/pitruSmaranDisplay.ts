// Display helpers for the पितृ स्मरण surfaces (PRD-17) — pure, RN-free, following
// the gunaMilanDisplay.ts pattern. Screens format dates through these so the list,
// detail, overview and More-row subtitle cannot drift apart.

import type { Lang } from '@/data/gita/language';
import { dynamicLabel } from '@/utils/dynamicLabel';
import { contentByLang, pick } from '@/utils/localize';
import { monthChips } from '@/utils/regionalCalendar';
import { LUNAR_MONTH_NAMES_EN, LUNAR_MONTH_NAMES_HI, PAKSHA_NAMES_EN, PAKSHA_NAMES_HI } from './names';
import { relationLabels, tithiName, tithiRuleLabel, type SmaranEntry, type TithiRule } from './pitruSmaran';

const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_HI = ['जन', 'फ़र', 'मार्च', 'अप्रै', 'मई', 'जून', 'जुल', 'अग', 'सित', 'अक्टू', 'नवं', 'दिसं'];

export function nextObservanceLabel(lang: Lang): string {
  return pick(lang, {
    hi: 'अगली तिथि', en: 'Next observance', gu: 'આગામી તિથિ', kn: 'ಮುಂದಿನ ತಿಥಿ', mr: 'पुढील तिथी', te: 'తదుపరి తిథి',
  });
}

export function followingObservanceLabel(lang: Lang): string {
  return pick(lang, {
    hi: 'उसके बाद की तिथि', en: 'Following observance', gu: 'ત્યાર પછીની તિથિ', kn: 'ಅದರ ನಂತರದ ತಿಥಿ', mr: 'त्यानंतरची तिथी', te: 'ఆ తర్వాతి తిథి',
  });
}

export function startOfLocalDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function monthName(monthIndex: number, lang: Lang): string {
  if (lang === 'en') return MONTHS_EN[monthIndex];
  return lang === 'hi' ? MONTHS_HI[monthIndex] : monthChips[lang][monthIndex];
}

/** `21 सित` — the ObservanceList right-column short date. */
export function shortDate(date: Date, lang: Lang): string {
  return `${date.getDate()} ${monthName(date.getMonth(), lang)}`;
}

/** `21 सित 2026` — short date with year (list rows can cross the year boundary). */
export function shortDateWithYear(date: Date, lang: Lang): string {
  return `${shortDate(date, lang)} ${date.getFullYear()}`;
}

/** `21 सितम्बर 2026`-class full date used by the detail hero pill. */
export function fullDate(date: Date, lang: Lang): string {
  return shortDateWithYear(date, lang);
}

export function observanceDateWithYearCue(date: Date, today: Date, lang: Lang): string {
  const label = fullDate(date, lang);
  const yearsAhead = date.getFullYear() - today.getFullYear();
  if (yearsAhead === 0) {
    return `${label} (${pick(lang, { en: 'This year', hi: 'इस वर्ष', gu: 'આ વર્ષે', kn: 'ಈ ವರ್ಷ', mr: 'या वर्षी', te: 'ఈ సంవత్సరం' })})`;
  }
  if (yearsAhead === 1) {
    return `${label} (${pick(lang, { en: 'Next year', hi: 'अगले वर्ष', gu: 'આવતા વર્ષે', kn: 'ಮುಂದಿನ ವರ್ಷ', mr: 'पुढील वर्षी', te: 'వచ్చే సంవత్సరం' })})`;
  }
  return label;
}

export function daysUntil(date: Date, from: Date): number {
  return Math.round((startOfLocalDay(date).getTime() - startOfLocalDay(from).getTime()) / 86400000);
}

/** `आज` / `कल` / `41द` — the ObservanceList relative label (§33 row pattern). */
export function relativeDayLabel(date: Date, from: Date, lang: Lang): string {
  const days = daysUntil(date, from);
  if (days <= 0) return contentByLang(lang, 'आज', 'today');
  if (days === 1) return contentByLang(lang, 'कल', '1d');
  return dynamicLabel(lang, `${days}द`, `${days}d`, 'shortDays', days);
}

/** `आज` / `कल` / `173 दिन में` — the detail-hero "in N days" phrasing. */
export function inDaysLabel(date: Date, from: Date, lang: Lang): string {
  const days = daysUntil(date, from);
  if (days <= 0) return contentByLang(lang, 'आज', 'Today');
  if (days === 1) return contentByLang(lang, 'कल', 'Tomorrow');
  return dynamicLabel(lang, `${days} दिन में`, `in ${days} days`, 'inDays', days);
}

/** Use the same month, fortnight and lunar day as the manual picker. */
export function localizedTithiRuleLabel(rule: TithiRule, lang: Lang): string {
  if (lang === 'hi' || lang === 'en') return tithiRuleLabel(rule, lang);
  const i = rule.lunarMonth - 1;
  const month = contentByLang(lang, LUNAR_MONTH_NAMES_HI[i], LUNAR_MONTH_NAMES_EN[i]);
  const fortnight = contentByLang(lang, PAKSHA_NAMES_HI[rule.paksha], PAKSHA_NAMES_EN[rule.paksha]);
  const day = contentByLang(lang, tithiName(rule, 'hi'), tithiName(rule, 'en'));
  return `${month} ${fortnight} ${day}`;
}

/** The caption line under a person row: tithi in words, or the unknown-tithi form. */
export function entryCaption(entry: Pick<SmaranEntry, 'tithiRule'>, lang: Lang): string {
  if (entry.tithiRule === 'sarvapitri') {
    return contentByLang(lang, 'तिथि अज्ञात — सर्वपितृ अमावस्या', 'Tithi unknown — Sarvapitri Amavasya');
  }
  return localizedTithiRuleLabel(entry.tithiRule, lang);
}

/** The row's display name: relation, with the optional personal name appended. */
export function entryDisplayName(entry: Pick<SmaranEntry, 'relation' | 'name'>, lang: Lang): string {
  const labels = relationLabels(entry.relation);
  const relation = contentByLang(lang, labels.labelHi, labels.labelEn);
  const name = entry.name?.trim();
  return name ? `${relation} · ${name}` : relation;
}
