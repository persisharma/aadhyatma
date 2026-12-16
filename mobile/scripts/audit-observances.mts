// Jyotish audit: dumps every observance rule's day-selection convention and its
// resolved civil dates 2025-2030 at the engine default location (Ujjain), for a
// like-for-like cross-check against Drik Panchang (Ujjain).
//
//   TZ=Asia/Kolkata npx tsx scripts/audit-observances.mts > /tmp/observance-audit.tsv
//   TZ=Asia/Kolkata npx tsx scripts/audit-observances.mts --json > /tmp/observance-audit.json
//
// One row per rule. Dates are purnimant-system resolutions; where the amanta
// resolution lands on a different civil day that day is appended as "(amanta: …)".
import { resolveObservancesForYearLive } from '../src/panchang/festivalEngine';
import { OBSERVANCE_RULES } from '../src/panchang/festivals';
import type { CalendarSystem, ObservanceRule } from '../src/panchang/types';

const YEARS = [2025, 2026, 2027, 2028, 2029, 2030];
const asJson = process.argv.includes('--json');

function iso(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// rule id -> { year -> { purnimant?: iso, amanta?: iso } }
const dates: Record<string, Record<number, { purnimant?: string; amanta?: string }>> = {};
for (const system of ['purnimant', 'amanta'] as CalendarSystem[]) {
  for (const year of YEARS) {
    for (const o of resolveObservancesForYearLive(year, system)) {
      (dates[o.rule.id] ??= {})[year] ??= {};
      dates[o.rule.id][year][system] = iso(o.date);
    }
  }
}

function convention(r: ObservanceRule): string {
  return r.dayRule ?? 'udaya';
}

function basis(r: ObservanceRule): string {
  const parts: string[] = [r.ruleType];
  if (r.monthSystem) parts.push(`month:${r.monthSystem}`);
  if (r.lunarMonth !== undefined) parts.push(`lm:${r.lunarMonth}`);
  if (r.paksha) parts.push(r.paksha);
  if (r.tithi !== undefined) parts.push(`t:${r.tithi}`);
  if (r.nakshatra !== undefined) parts.push(`nak:${r.nakshatra}`);
  if (r.solarMonth !== undefined) parts.push(`sm:${r.solarMonth}`);
  if (r.solarIngress !== undefined) parts.push(`ingress:${r.solarIngress}`);
  if (r.weekday !== undefined) parts.push(`wd:${r.weekday}`);
  if (r.relativeRule) parts.push('relative');
  if (r.punyaKaalAfterSunset) parts.push('punyaKaalAfterSunset');
  if (r.id === 'thai-pusam') parts.push('matchesThaiPusam');
  return parts.join(' ');
}

function datesFor(id: string): string {
  return YEARS.map((y) => {
    const d = dates[id]?.[y];
    if (!d) return `${y}:—`;
    if (d.purnimant && d.amanta && d.purnimant !== d.amanta) {
      return `${y}:${d.purnimant}(am:${d.amanta})`;
    }
    return `${y}:${d.purnimant ?? d.amanta}`;
  }).join('  ');
}

const rows = OBSERVANCE_RULES.map((r) => ({
  id: r.id,
  nameHi: r.nameHi,
  nameEn: r.nameEn,
  category: r.category,
  visibility: r.visibility,
  lens: r.lens?.join('|') ?? '',
  convention: convention(r),
  basis: basis(r),
  dates: Object.fromEntries(YEARS.map((y) => [y, dates[r.id]?.[y] ?? null])),
}));

if (asJson) {
  console.log(JSON.stringify(rows, null, 2));
} else {
  console.log(`# ${rows.length} rules | oracle: engine default (Ujjain) | years ${YEARS[0]}-${YEARS[YEARS.length - 1]}`);
  console.log('id\tnameEn\tconvention\tbasis\tvisibility\tlens\tdates');
  for (const r of rows) {
    console.log([r.id, r.nameEn, r.convention, r.basis, r.visibility, r.lens, datesFor(r.id)].join('\t'));
  }
}
