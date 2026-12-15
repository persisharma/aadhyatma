import type { OccasionTiming, OccasionWindow } from './occasionTimings';
import type { ObservanceRule, ResolvedObservance, PanchangData } from './types';
import { occasionDisplayEndpoints } from './occasionTimingFormat';
import { prevailingTithi } from './prevailingTithi';
import { formatEndInstant } from './muhuratFormat';
import type { Lang } from '@/data/gita/language';
import { dynamicLabel } from '@/utils/dynamicLabel';
import { contentByLang } from '@/utils/localize';

/** Join by rule AND occurrence day. Parana and overnight slots can be shown on a later day. */
export function combinedRule(item: OccasionTiming, day: Date, rows: readonly ResolvedObservance[]) {
  if (!item.windows.length || +item.date !== +day) return undefined;
  return rows.find(row => row.rule.id === item.ruleId && +row.date === +day)?.rule;
}

export function remainingRibbon(rows: ResolvedObservance[], items: readonly OccasionTiming[], date: Date) {
  const combined = new Set(items.map(item => combinedRule(item, date, rows)?.id));
  return rows.filter(row => !combined.has(row.rule.id));
}

/** Minute precision matches the two clocks printed on the card. An event has no duration. */
export function windowState(slot: OccasionWindow, at: Date) {
  const { start, end } = occasionDisplayEndpoints(slot);
  const minute = (value: Date) => Math.floor(+value / 60000);
  if (minute(at) < minute(start)) return 'upcoming';
  if (!end) return minute(at) === minute(start) ? 'now' : 'passed';
  return minute(at) < minute(end) ? 'active' : 'ended';
}

// Give a reason only for an anchor actually covered by the target tithi.
// A fallback day, a special multi-clause convention or an unknown rule gets Details.
export function occasionAnchor(rule: ObservanceRule, p: PanchangData) {
  if (rule.ruleType !== 'lunar-tithi' || !rule.tithi || !rule.paksha) return;
  const anchor = rule.dayRule === 'madhyahna' ? new Date((+p.sunrise + +p.sunset) / 2)
    : rule.dayRule === 'chandrodaya' ? p.moonrise
    : (!rule.dayRule || rule.dayRule === 'udaya') ? p.sunrise : null;
  if (!anchor) return;
  const tithi = prevailingTithi(p, anchor);
  const wanted = (rule.paksha === 'krishna' ? 15 : 0) + rule.tithi - 1;
  if (tithi.index !== wanted) return;
  return {anchor,tithi};
}

export function occasionReason(rule: ObservanceRule, p: PanchangData, lang: Lang) {
  const info = occasionAnchor(rule,p);
  if (!info) return;
  const {anchor,tithi}=info;
  const [hi, en] = rule.dayRule === 'madhyahna' ? ['मध्याह्न', 'local midday']
    : rule.dayRule === 'chandrodaya' ? ['चंद्रोदय', 'moonrise']
    : ['सूर्योदय', 'sunrise'];
  const clock = formatEndInstant(anchor, p.date, lang);
  const end = tithi.endTime && formatEndInstant(tithi.endTime, p.date, lang);
  return dynamicLabel(lang,
    `इस पर्व के लिए ${hi} (${clock}) की तिथि देखी जाती है। उस समय ${tithi.nameHi} है।${end ? ' यह तिथि ' + end + ' तक है।' : ''}`,
    `This observance follows the tithi at ${en} (${clock}). At that time it is ${tithi.nameEn}.${end ? ' This tithi ends at ' + end + '.' : ''}`,
    'observance', contentByLang(lang, hi, en), clock, contentByLang(lang, tithi.nameHi, tithi.nameEn), end ? dynamicLabel(lang, '', '', 'tithiEnd', end) : '');
}
