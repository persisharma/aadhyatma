import { computeTithiAndMonth } from './engine';
import { matchesRuleOnDate, type ObservanceLocation } from './festivalEngine';
import { EKADASHI_RULES, VAISHNAVA_EKADASHI_RULES } from './festivals';
import { sankashtiReadings } from './monthlyKatha';
import type { CalendarSystem, ObservanceRule } from './types';

/** Resolve only the reading. Follows, reminders and civil dates retain the calendar's rule ID. */
export function occurrenceKathaId(
  rule: ObservanceRule, date?: Date | null, location?: ObservanceLocation | null,
): string | undefined {
  const family = rule.id.replace(/^vaishnava-/, '');
  if (!['sankashti-chaturthi-vrat', 'vinayaka-chaturthi-vrat', 'putrada-ekadashi'].includes(family)) return rule.kathaId;
  if (!date || !location) return family === 'putrada-ekadashi' ? undefined : rule.kathaId;
  const { lunarMonth, isAdhik } = computeTithiAndMonth(date, { calendarSystem: 'purnimant', location });
  if (family === 'sankashti-chaturthi-vrat') {
    return isAdhik ? 'vibhuvana-sankashti-katha' : sankashtiReadings[lunarMonth - 1]?.id;
  }
  if (family === 'putrada-ekadashi') {
    if (isAdhik) return undefined;
    if (lunarMonth === 10) return 'pausha-putrada-ekadashi-katha';
    return lunarMonth === 5 ? 'putrada-ekadashi-katha' : undefined;
  }
  if (!isAdhik) {
    if (lunarMonth === 9) return 'krichchhra-vinayaka-katha';
    if (lunarMonth === 6) return 'ganesha-chaturthi-vrat-katha';
    if (lunarMonth === 11) return 'ganesh-jayanti-katha';
  }
  return 'ganesha-parikrama-katha';
}

/** An illustrated day can open before the annual city store hydrates. Confirm the
 * supplied anchor against the same city's day matcher, including a one-day move.
 * The stored Putrada ID identifies two month rules, so check both candidates.
 */
export function detailKathaId(
  rule: ObservanceRule, resolved: Date | undefined, anchor: number | undefined,
  calendar: CalendarSystem, city: ObservanceLocation | null,
): string | undefined {
  const family = rule.id.replace(/^vaishnava-/, '');
  if (resolved || anchor === undefined || !Number.isFinite(anchor) ||
      !['sankashti-chaturthi-vrat', 'vinayaka-chaturthi-vrat', 'putrada-ekadashi'].includes(family)) {
    return occurrenceKathaId(rule, resolved, city);
  }
  if (!city) return undefined;
  const candidates = family === 'putrada-ekadashi'
    ? [...EKADASHI_RULES, ...VAISHNAVA_EKADASHI_RULES].filter(row => row.id === rule.id)
    : [rule];
  for (const offset of [0, -1, 1]) {
    const day = new Date(anchor);
    day.setDate(day.getDate() + offset);
    if (candidates.some(row => matchesRuleOnDate(row, day, calendar, city))) return occurrenceKathaId(rule, day, city);
  }
  return undefined;
}

/** Reading-only recommendations on days which have no corresponding catalog rule.
 * The same city-specific day matcher used by the named Ekadashis selects the fast.
 * Amanta identifies a whole intercalary lunation across its two fortnights.
 */
export function supplementaryKatha(
  date: Date, calendarSystem: CalendarSystem, location: ObservanceLocation,
  sunriseTithi: number, purnimaVrat: boolean,
): { id: string; titleHi: string; titleEn: string } | null {
  const nearEkadashi = [9, 10, 11, 24, 25, 26].includes(sunriseTithi);
  if (!nearEkadashi && !purnimaVrat) return null;
  const { lunarMonth, isAdhik } = computeTithiAndMonth(date, { calendarSystem: 'amanta', location });
  if (!isAdhik && lunarMonth === 3 && purnimaVrat) {
    return { id: 'vat-savitri-vrat-katha', titleHi: 'महाराष्ट्र की वट पूर्णिमा · सावित्री कथा', titleEn: 'Vat Purnima in Maharashtra · Savitri’s story' };
  }
  if (!isAdhik || !nearEkadashi) return null;
  const bright = sunriseTithi < 15;
  const paksha = bright ? 'shukla' : 'krishna';
  const exemplar = EKADASHI_RULES.find(rule => rule.paksha === paksha)!;
  const rule = { ...exemplar, lunarMonth: undefined };
  if (!matchesRuleOnDate(rule, date, calendarSystem, location) &&
      !matchesRuleOnDate({ ...rule, dayRule: 'ekadashi-vaishnava' }, date, calendarSystem, location)) return null;
  return bright
    ? { id: 'padmini-ekadashi-katha', titleHi: 'अधिक मास · पद्मिनी एकादशी कथा', titleEn: 'Adhika · Padmini Ekadashi Katha' }
    : { id: 'parama-ekadashi-katha', titleHi: 'अधिक मास · परमा एकादशी कथा', titleEn: 'Adhika · Parama Ekadashi Katha' };
}
