import { addDays } from './calendarGrid';
import { civilDayStart } from './civilTime';
import { runSynchronously } from './backgroundWork';
import { aparahnaCover, computeTithiAndMonth, getSiderealSunLng, locationKey, nakshatraAtSunrise, solarMonthAtSunrise, sunsetForDate, tithiAtAparahna, tithiAtMadhyahna, tithiAtMoonrise, tithiAtDayFraction, tithiAtNishita, tithiAtPradosh, tithiAtPradoshEnd, UJJAIN_CITY_ID, UJJAIN_GEO } from './engine';
import { getObservanceCatalog, OBSERVANCE_RULES } from './festivals';
import { getStoredObservanceYear, setStoredObservanceYear } from './observanceStore';
import type { PackedObservance } from './precomputedObservances';
import { ALL_LENSES, ruleVisibleForLenses, type ObservanceLens } from './lenses';
import type { CalendarSystem, GeoLocation, ObservanceRule, ResolvedObservance, ResolvedFestival } from './types';

/**
 * The user's क्षेत्रीय पंचांग set, as every query below takes it.
 *
 * Omitting it means the EMPTY set, and that default is load-bearing: every caller
 * that has not opted in — the notification schedulers above all (a lensed rule
 * must never title a notification) — keeps today's behaviour byte for byte.
 */
export type LensSet = ReadonlySet<ObservanceLens>;

const NO_LENSES: LensSet = new Set();

function withLenses(items: ResolvedObservance[], lenses: LensSet): ResolvedObservance[] {
  // Fast path: nothing lensed is on, and the overwhelming majority of rules are
  // universal, so skip the allocation entirely when no rule can be filtered out.
  return items.filter((item) => ruleVisibleForLenses(item.rule.lens, lenses));
}

// Coordinates + the stable city id used for cache keys; omitted ⇒ Ujjain.
export type ObservanceLocation = GeoLocation & { cityId?: string };

const cache = new Map<string, ResolvedObservance[]>();
const ruleById = new Map(OBSERVANCE_RULES.map((rule) => [rule.id, rule] as const));
// Resolved for EVERY lens, so the per-year cache never depends on the user's set;
// each query below narrows it. See `ALL_LENSES`.
// Both are LAZY (launchGraph.test.ts): the 200 KB bundled observance table and
// the published-rule solvers load on the first observance read, not with the
// module graph every cold launch evaluates before its first frame.
let precomputedTable: Record<string, PackedObservance[]> | null = null;
function precomputedYear(key: string): PackedObservance[] | undefined {
  precomputedTable ??= (require('./precomputedObservances') as typeof import('./precomputedObservances')).PRECOMPUTED_OBSERVANCES;
  return precomputedTable[key];
}
const special = (): typeof import('./specialDayRules') => require('./specialDayRules') as typeof import('./specialDayRules');

const defaultRules = getObservanceCatalog({ lenses: ALL_LENSES });

function cacheKey(year: number, calendarSystem: CalendarSystem, location?: ObservanceLocation): string {
  return `${calendarSystem}:${locationKey(location)}:${year}`;
}

function isSameLocalDate(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear()
    && a.getMonth() === b.getMonth()
    && a.getDate() === b.getDate();
}

// Observance dates are deterministic, so for the Ujjain default they are precomputed
// offline (scripts/gen-precomputed-observances.mts) and read instantly here — the live
// per-day sunrise + lunar-month solves froze the Panchang screen on real devices.
// Other locations read the persisted observanceStore (filled by a background scan);
// until that lands, they fall back to the Ujjain dates rather than ever running the
// multi-second live scan on a render path.
export function resolveObservancesForYear(
  year: number,
  calendarSystem: CalendarSystem = 'purnimant',
  location?: ObservanceLocation
): ResolvedObservance[] {
  const cityId = locationKey(location);
  const key = cacheKey(year, calendarSystem, location);
  const cached = cache.get(key);
  if (cached) return cached;

  if (cityId === UJJAIN_CITY_ID) {
    const baked = precomputedYear(`${calendarSystem}:${year}`)
      ?? getStoredObservanceYear(UJJAIN_CITY_ID, calendarSystem, year);
    if (baked) {
      const results = reconstructPrecomputed(baked);
      cache.set(key, results);
      return results;
    }
    // A year outside the baked table. The live scan is a full year of per-day
    // astronomy in ONE unyielded call — ~0.6 s on a desktop, several seconds on
    // a phone — and this function is reached from render paths (paging the
    // calendar past the table froze the screen). So it is never run here: the
    // year is scanned in time-sliced chunks in the background, and until it
    // lands the year is simply empty. NOT memoised, so the scanned result takes
    // over; hooks re-resolve off the observance-store notification, exactly as
    // they do when another city's scan lands.
    scanUncoveredYear(year, calendarSystem);
    return [];
  }

  const stored = getStoredObservanceYear(cityId, calendarSystem, year);
  if (stored) {
    const results = reconstructPrecomputed(stored);
    cache.set(key, results);
    return results;
  }

  // Approximate fallback — deliberately NOT memoised under this location's key, so the
  // accurate results take over as soon as the background scan / hydration lands.
  return resolveObservancesForYear(year, calendarSystem);
}

// True when resolveObservancesForYear would return location-accurate dates (rather
// than the Ujjain fallback) for this year. Lets the UI show an "updating…" hint.
export function isObservanceDataReady(
  year: number,
  calendarSystem: CalendarSystem,
  location?: ObservanceLocation
): boolean {
  const cityId = locationKey(location);
  if (cityId === UJJAIN_CITY_ID) {
    // Baked years are always ready; a year outside the table is ready once its
    // background scan has landed.
    return precomputedYear(`${calendarSystem}:${year}`) !== undefined
      || getStoredObservanceYear(UJJAIN_CITY_ID, calendarSystem, year) !== null;
  }
  return cache.has(cacheKey(year, calendarSystem, location))
    || getStoredObservanceYear(cityId, calendarSystem, year) !== null;
}

/** Read only years belonging to this calculation city. If the current year is
 * missing, a later one cannot establish the next occurrence. */
export function exactObservanceYears(year: number, system: CalendarSystem, location: ObservanceLocation | null): ResolvedObservance[] {
  const result: ResolvedObservance[] = [];
  if (!location) return result;
  for (const y of [year, year + 1]) {
    if (!isObservanceDataReady(y, system, location)) {
      if (locationKey(location) === UJJAIN_CITY_ID) scanUncoveredYear(y, system);
      break;
    }
    result.push(...resolveObservancesForYear(y, system, location));
  }
  return result;
}

// Years outside the baked table that are being scanned right now — one scan each.
const uncoveredYearScans = new Set<string>();

function scanUncoveredYear(year: number, calendarSystem: CalendarSystem): void {
  const scanKey = `${calendarSystem}:${year}`;
  if (uncoveredYearScans.has(scanKey)) return;
  uncoveredYearScans.add(scanKey);
  resolveObservancesForYearLiveChunked(year, calendarSystem, { cityId: UJJAIN_CITY_ID, ...UJJAIN_GEO })
    .then((results) => {
      // In memory only: publishing to the store is what notifies the hooks.
      setStoredObservanceYear(
        UJJAIN_CITY_ID, calendarSystem, year,
        results.map(({ rule, date }) => [rule.id, dateKey(date)])
      );
    })
    // A failed scan leaves the year empty; the key is released below so the next
    // request for that year tries again rather than staying empty for the session.
    .catch(() => undefined)
    .finally(() => uncoveredYearScans.delete(scanKey));
}

// Both baked and device-scanned years arrive as [ruleId, date] pairs — the baked
// table because the pair encoding keeps it inside the launch-graph byte budget
// (see its header), the store because it mirrors the same shape on disk.
function reconstructPrecomputed(entries: readonly PackedObservance[]): ResolvedObservance[] {
  const results: ResolvedObservance[] = [];
  for (const [id, date] of entries) {
    const rule = ruleById.get(id);
    if (!rule) continue;
    const [y, m, d] = date.split('-').map(Number);
    results.push({ date: new Date(y, m - 1, d), rule });
  }
  return results.sort((a, b) => a.date.getTime() - b.date.getTime());
}

// Live full-year scan. Used to generate the precomputed table and as a fallback for
// years not present in it. Heavy (per-day astronomy) — never call on a render path.
export function resolveObservancesForYearLive(
  year: number,
  calendarSystem: CalendarSystem = 'purnimant',
  location?: ObservanceLocation
): ResolvedObservance[] {
  const byId = new Map<string, ResolvedObservance>();
  const startDate = new Date(year, 0, 1);
  const endDate = new Date(year, 11, 31);

  for (const rule of defaultRules) {
    const resolved = resolveRuleDates(rule, year, startDate, endDate, calendarSystem, location);
    for (const item of resolved) {
      byId.set(`${rule.id}:${dateKey(item.date)}`, item);
    }
  }

  const results = [...byId.values()];
  results.sort((a, b) => a.date.getTime() - b.date.getTime());
  return results;
}

// One animation frame is ~16 ms; keep each synchronous burst comfortably under that
// so the background warm scan can never drop a frame on Hermes. We budget by elapsed
// time rather than a fixed day-stride because a single day's sunrise + lunar-month
// solve is itself variable-cost — a fixed stride either yields too rarely (jank) or
// too often (slow). Re-checked after every unit of heavy work.
const FRAME_BUDGET_MS = 8;

// Chunked flavor of the live scan for on-device background use: warms the per-day
// tithi/month cache, then resolves every rule against that warm cache — yielding to
// the event loop whenever a slice has run past one frame's budget so the UI stays
// responsive throughout. Krishna-paksha ekadashis always compute under amanta
// (computationSystemForRule), so purnimant also warms the amanta day cache. Produces
// results identical to resolveObservancesForYearLive (asserted in location.test).
export async function resolveObservancesForYearLiveChunked(
  year: number,
  calendarSystem: CalendarSystem,
  location: ObservanceLocation
): Promise<ResolvedObservance[]> {
  const systems: CalendarSystem[] = calendarSystem === 'purnimant' ? ['purnimant', 'amanta'] : ['amanta'];
  let sliceStart = Date.now();
  const breathe = async () => {
    if (Date.now() - sliceStart < FRAME_BUDGET_MS) return;
    await new Promise((resolve) => setTimeout(resolve, 0));
    sliceStart = Date.now();
  };

  // 1) Warm the per-day tithi/month cache — the heavy astronomy lives here.
  // One day past each year edge is included: the kshaya/vriddhi matcher looks
  // one day ahead (Dec 31 → next Jan 1, cold in leap years otherwise) and one
  // day behind (Jan 1 → previous Dec 31).
  for (let d = -1; d <= 366; d++) {
    const date = new Date(year, 0, 1 + d);
    for (const system of systems) {
      try {
        computeTithiAndMonth(date, { calendarSystem: system, location });
      } catch {
        // skip dates that fail computation, same as findObservanceDates
      }
      await breathe();
    }
  }

  // 2) Resolve every rule against the now-warm cache. Cheap per call, but ~18k
  //    iterations across all rules — still chunked so it can't block a frame either.
  const byId = new Map<string, ResolvedObservance>();
  const startDate = new Date(year, 0, 1);
  const endDate = new Date(year, 11, 31);
  for (const rule of defaultRules) {
    const resolved = resolveRuleDates(rule, year, startDate, endDate, calendarSystem, location);
    for (const item of resolved) {
      byId.set(`${rule.id}:${dateKey(item.date)}`, item);
    }
    await breathe();
  }

  const results = [...byId.values()];
  results.sort((a, b) => a.date.getTime() - b.date.getTime());
  return results;
}

/**
 * A whole year, as a user actually sees it.
 *
 * Takes the same lens set as every other QUERY, defaulting to empty — so this
 * returns the unlensed year unless a caller opts in. The lens-blind superset is
 * `resolveObservancesForYear`, which exists so the per-year cache does not depend
 * on which calendars happen to be on; that one is the engine's, not a surface's.
 */
export function resolveFestivalsForYear(year: number, lenses: LensSet = NO_LENSES): ResolvedFestival[] {
  return withLenses(resolveObservancesForYear(year, 'purnimant'), lenses);
}

export function getUpcomingObservances(
  fromDate: Date,
  count: number,
  calendarSystem: CalendarSystem = 'purnimant',
  withinDays?: number,
  location?: ObservanceLocation,
  lenses: LensSet = NO_LENSES,
  exact = false
): ResolvedObservance[] {
  const year = fromDate.getFullYear();
  const all = exact && location ? exactObservanceYears(year, calendarSystem, location) : [
    ...resolveObservancesForYear(year, calendarSystem, location),
    ...resolveObservancesForYear(year + 1, calendarSystem, location),
  ];
  const start = new Date(fromDate.getFullYear(), fromDate.getMonth(), fromDate.getDate());
  // Optional horizon: only observances within `withinDays` of the selected day.
  const end = withinDays === undefined
    ? null
    : new Date(start.getFullYear(), start.getMonth(), start.getDate() + withinDays);
  // Lens BEFORE slice: filtering after would let hidden rules eat the count and
  // return fewer than `count` visible ones.
  return withLenses(all, lenses)
    .filter((f) => f.date.getTime() >= start.getTime() && (end === null || f.date.getTime() <= end.getTime()))
    .slice(0, count);
}

export function getUpcomingFestivals(fromDate: Date, count: number): ResolvedFestival[] {
  return getUpcomingObservances(fromDate, count, 'purnimant');
}

export function getObservancesForDate(
  date: Date,
  calendarSystem: CalendarSystem = 'purnimant',
  location?: ObservanceLocation,
  lenses: LensSet = NO_LENSES
): ResolvedObservance[] {
  return withLenses(
    resolveObservancesForYear(date.getFullYear(), calendarSystem, location)
      .filter((item) => isSameLocalDate(item.date, date)),
    lenses
  );
}

// Render-path-safe day observances, or `null` when only the multi-second live scan
// could answer. `getObservancesForDate` answers an Ujjain year absent from the
// precomputed table with an empty year while a background scan fills it — a first
// frame must not paint that as "no observances". This variant reads ONLY what is already synchronous and
// cheap: the memoised year cache, the baked precomputed table, a stored city scan,
// or the Ujjain-fallback table for a city whose scan has not landed. Everything else
// returns null so the caller keeps deferring exactly as before. It lets the Home
// Today strip seed its vrat chips on the FIRST frame instead of after the launch
// interaction queue drains (which read as a blocked screen + a chip jerk).
export function getCachedObservancesForDate(
  date: Date,
  calendarSystem: CalendarSystem = 'purnimant',
  location?: ObservanceLocation
): ResolvedObservance[] | null {
  const year = date.getFullYear();
  const cached = cache.get(cacheKey(year, calendarSystem, location));
  if (cached) return cached.filter((item) => isSameLocalDate(item.date, date));

  const precomputed = precomputedYear(`${calendarSystem}:${year}`);
  if (locationKey(location) === UJJAIN_CITY_ID) {
    // Ujjain answers from the table or not at all — never a live scan here.
    if (!precomputed) return null;
    return reconstructPrecomputed(precomputed).filter((item) => isSameLocalDate(item.date, date));
  }
  // Any other city: its stored scan if present, else the Ujjain fallback table.
  const entries = getStoredObservanceYear(locationKey(location), calendarSystem, year) ?? precomputed;
  if (!entries) return null;
  return reconstructPrecomputed(entries).filter((item) => isSameLocalDate(item.date, date));
}

// Date-key variant for persisted/background surfaces. Unlike Date#getFullYear
// matching, this remains stable if the JS process time zone changes after the
// resolved-year cache was populated.
export function getObservancesForDateKey(
  dateKey: string,
  calendarSystem: CalendarSystem = 'purnimant',
  location?: ObservanceLocation,
  lenses: LensSet = NO_LENSES
): ResolvedObservance[] {
  const year = Number(dateKey.slice(0, 4));
  const cityId = locationKey(location);
  const exact = cityId === UJJAIN_CITY_ID
    ? precomputedYear(`${calendarSystem}:${year}`)
    : getStoredObservanceYear(cityId, calendarSystem, year);
  const entries = exact ?? precomputedYear(`${calendarSystem}:${year}`);
  if (entries) return withLenses(reconstructPrecomputed(entries.filter(([, date]) => date === dateKey)), lenses);
  return getObservancesForDate(new Date(`${dateKey}T12:00:00`), calendarSystem, location, lenses);
}

export function getObservancesForMonth(
  year: number,
  month: number,
  calendarSystem: CalendarSystem = 'purnimant',
  location?: ObservanceLocation,
  lenses: LensSet = NO_LENSES
): ResolvedObservance[] {
  return withLenses(
    resolveObservancesForYear(year, calendarSystem, location)
      .filter((f) => f.date.getFullYear() === year && f.date.getMonth() === month),
    lenses
  );
}

export function getFestivalsForMonth(year: number, month: number): ResolvedFestival[] {
  return getObservancesForMonth(year, month, 'purnimant');
}

/**
 * Search is DELIBERATELY lens-blind.
 *
 * A user who types पर्युषण, बतुकम्मा or "jain calendar" by name has asked for that
 * observance; answering "no results" because they have not turned on a calendar
 * they may not know exists would be the worst version of this feature. The lens
 * decides what appears UNASKED — on a day, in a month, in the browsable catalog —
 * never what can be found. `getObservanceCatalog` is where the gate lives.
 */
export function searchObservances(
  query: string,
  options: { includeHidden?: boolean } = {}
): ObservanceRule[] {
  const normalized = normalizeSearch(query);
  if (!normalized) return [];
  return getObservanceCatalog({ ...options, lenses: ALL_LENSES })
    .filter((rule) => searchableText(rule).includes(normalized));
}

const solarDateCache = new Map<string, ResolvedObservance | null>();

function findSolarFestivalDate(rule: ObservanceRule, year: number): ResolvedObservance | null {
  if (rule.solarLongitude === undefined) return null;
  const key = `${rule.id}:${year}`;
  const cached = solarDateCache.get(key);
  if (cached !== undefined) return cached;
  const target = rule.solarLongitude;
  let result: ResolvedObservance | null = null;
  // The sankranti day is the civil day whose OWN span contains the ingress
  // instant, so each step compares this day's midnight with the NEXT day's and
  // returns `date` — the day the crossing happened during. Comparing against the
  // PREVIOUS midnight instead (as this loop used to) names the day after: Makar
  // Sankranti 2026 ingresses 14 Jan 3:13 PM IST and was reported as 15 Jan, and
  // all twelve sankrantis carried the same +1 shift against every published
  // almanac. `vishwakarma-puja` rides Kanya Sankranti and made it visible.
  // A civil day runs between two INDIAN midnights (`civilDayStart`), never the
  // phone's: on a phone in the Americas the phone's day ends ~10–13 h later, and
  // an afternoon ingress was dated one day early.
  let startLongitude = getSiderealSunLng(civilDayStart(new Date(year, 0, 1)), year);
  for (let d = 1; d <= 366; d++) {
    const date = new Date(year, 0, d);
    if (date.getFullYear() !== year) break;
    const endLongitude = getSiderealSunLng(civilDayStart(new Date(year, 0, d + 1)), year);
    if (crossedSolarLongitude(startLongitude, endLongitude, target)) {
      result = { date, rule };
      // Punya Kaal rule (Makar Sankranti): an ingress after sunset pushes the
      // whole holy period to the next sunrise, so the festival is kept the next
      // day. Only rules that opt in (`punyaKaalAfterSunset`) shift; the bare
      // sankrantis stay on the ingress day.
      if (rule.punyaKaalAfterSunset) {
        const ingress = solarIngressInstant(date, target, year);
        const sunset = sunsetForDate(date, { location: UJJAIN_GEO });
        if (ingress.getTime() > sunset.getTime()) result = { date: addDays(date, 1), rule };
      }
      break;
    }
    startLongitude = endLongitude;
  }
  solarDateCache.set(key, result);
  return result;
}

// The exact instant the Sun's sidereal longitude reaches `target`, within the
// civil day `date` (whose span already contains the crossing). Bisection on the
// same `getSiderealSunLng`/`crossedSolarLongitude` pair the day-finder uses, so
// the instant can never disagree with the day it was found on.
function solarIngressInstant(date: Date, target: number, year: number): Date {
  let lo = civilDayStart(date).getTime();
  let hi = civilDayStart(addDays(date, 1)).getTime();
  const loLng = getSiderealSunLng(new Date(lo), year);
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (crossedSolarLongitude(loLng, getSiderealSunLng(new Date(mid), year), target)) hi = mid;
    else lo = mid;
  }
  return new Date((lo + hi) / 2);
}

function crossedSolarLongitude(previous: number, current: number, target: number): boolean {
  if (current < previous) {
    return target >= previous || target <= current;
  }
  return target >= previous && target <= current;
}

function resolveRuleDates(
  rule: ObservanceRule,
  year: number,
  startDate: Date,
  endDate: Date,
  calendarSystem: CalendarSystem,
  location?: ObservanceLocation
): ResolvedObservance[] {
  if (rule.ruleType === 'catalog-only' || rule.recurrence === 'catalog') return [];
  if (rule.ruleType === 'solar-sankranti' || rule.type === 'solar') {
    const resolved = findSolarFestivalDate(rule, year);
    return resolved ? [resolved] : [];
  }
  if (rule.ruleType === 'relative-to-lunar') {
    return findRelativeRuleDates(rule, startDate, endDate, calendarSystem, location);
  }
  return findObservanceDates(rule, startDate, endDate, calendarSystem, location);
}

// Does `rule` fall on this exact day? Shared by the year resolver and the bounded
// per-day / per-month / upcoming lookups so they always agree.
export function matchesRuleOnDate(
  rule: ObservanceRule,
  date: Date,
  calendarSystem: CalendarSystem,
  location?: ObservanceLocation
): boolean {
  return runSynchronously(matchesRuleOnDateSteps(rule, date, calendarSystem, location));
}

/** A per-day check never scans a whole year. Relative anchors yield separately. */
export function* matchesRuleOnDateSteps(
  rule: ObservanceRule, date: Date, calendarSystem: CalendarSystem, location?: ObservanceLocation
): Generator<void, boolean, void> {
  if (rule.ruleType === 'catalog-only' || rule.recurrence === 'catalog') return false;
  if (rule.ruleType === 'solar-sankranti' || rule.type === 'solar') {
    if (rule.solarLongitude === undefined) return false;
    // A Punya-Kaal sankranti can be OBSERVED a day after its ingress (after-sunset
    // rule), so its day is whatever the year resolver landed on — delegating keeps
    // the per-day matcher and the resolver from ever disagreeing (the calendar dot
    // and the observance list must name the same day).
    if (rule.punyaKaalAfterSunset) {
      const resolved = findSolarFestivalDate(rule, date.getFullYear());
      return resolved !== null && sameDay(resolved.date, date);
    }
    // The civil day at the location, not the phone's: a sankranti is dated by
    // the Indian day it falls in.
    return crossedSolarLongitude(
      getSiderealSunLng(civilDayStart(date), date.getFullYear()),
      getSiderealSunLng(civilDayStart(addDays(date, 1)), date.getFullYear()), rule.solarLongitude
    );
  }
  if (rule.ruleType === 'relative-to-lunar') {
    if (rule.relativeRule !== 'friday-before-purnima' || rule.weekday === undefined
      || !rule.paksha || rule.tithi === undefined || date.getDay() !== rule.weekday) return false;
    const anchorRule: ObservanceRule = {
      ...rule, ruleType: 'lunar-tithi', recurrence: 'annual', relativeRule: undefined, weekday: undefined,
    };
    // Invert the year resolver's walk back 0–6 days from its chosen Purnima.
    for (let offset = 0; offset < 7; offset++) {
      const anchor = addDays(date, offset);
      if (anchor.getFullYear() !== date.getFullYear()) break;
      if (matchesRuleOnDate(anchorRule, anchor, calendarSystem, location)) return true;
      yield;
    }
    return false;
  }
  if (rule.ruleType === 'weekday-in-lunar-month') {
    if (rule.weekday === undefined || rule.lunarMonth === undefined) return false;
    if (date.getDay() !== rule.weekday) return false;
    const { lunarMonth } = computeTithiAndMonth(date, { calendarSystem, location });
    return lunarMonth === monthForRuleInSystem(rule, calendarSystem);
  }
  if (rule.ruleType === 'nakshatra') {
    return matchesNakshatraRuleOnDate(rule, date, location);
  }
  // The two optional narrowing constraints a lunar-tithi rule may carry. Both are
  // pure filters on a day the tithi rule already matched, so they can never move a
  // rule off its tithi — only decide which of that tithi's occurrences counts.
  // `weekday` is free (no astronomy), so it gates before the tithi solve;
  // `solarMonth` costs a sunrise + sun longitude, so it runs only on the days the
  // tithi already claimed (~12 a year rather than 365).
  if (rule.weekday !== undefined && date.getDay() !== rule.weekday) return false;
  if (!matchesLunarTithiRuleOnDate(rule, date, calendarSystem, location)) return false;
  return rule.solarMonth === undefined || solarMonthAtSunrise(date, { location }) === rule.solarMonth;
}

/**
 * Nakshatra day selection — the day whose SUNRISE the target nakshatra covers,
 * optionally narrowed to one sidereal solar month (`rule.solarMonth`).
 *
 * This is the Tamil/Malayalam calendar's own shape: the observance is a
 * nakshatra, and the solar month says which of its ~12 yearly returns is THE
 * one (Krittika every month is masik Karthigai; Krittika in Vrischika is
 * Karthigai Deepam). Without the solar-month narrowing the same rule serves the
 * monthly series, which is why one matcher covers both.
 *
 * The two edge cases are exactly the tithi matcher's, for the same reason — a
 * nakshatra, like a tithi, is an arc the moon crosses at its own pace, so it can
 * span two sunrises or fall between them:
 *  1. Two sunrises (the nakshatra ran long) → the FIRST day owns it, the same
 *     "first of two" convention `matchesUdayaTithiRuleOnDate` applies to a
 *     vriddhi tithi.
 *  2. No sunrise at all (it opened after one and closed before the next) → the
 *     day it actually runs owns it, detected by the sunrise index jumping from
 *     target-1 today to target+1 tomorrow. Without this the observance would
 *     silently vanish for that month.
 */
function matchesNakshatraRuleOnDate(
  rule: ObservanceRule,
  date: Date,
  location?: ObservanceLocation
): boolean {
  if (rule.nakshatra === undefined) return false;
  const opts = { location };
  const target = rule.nakshatra;
  const inSolarMonth = rule.solarMonth === undefined
    || solarMonthAtSunrise(date, opts) === rule.solarMonth;
  if (!inSolarMonth) return false;

  // Pournami-anchored nakshatra (Thai Pusam): the one occurrence at/nearest the
  // solar month's full moon, resolved once and compared by day.
  if (rule.pournamiNakshatra) {
    return sameDay(special().thaiPusamDay(date, opts), date);
  }

  const today = nakshatraAtSunrise(date, opts);
  if (today === target) {
    return nakshatraAtSunrise(addDays(date, -1), opts) !== target;
  }
  if (today === (target + 26) % 27) {
    return nakshatraAtSunrise(addDays(date, 1), opts) === (target + 1) % 27;
  }
  return false;
}

// Exported for pitruSmaran.ts (PRD-17): personal shraddha tithis must resolve with
// EXACTLY the conventions festival matching uses (sunrise anga, vriddhi dedupe,
// kshaya fallback, adhik-maas nija guard) — sharing the matcher keeps the two
// surfaces incapable of drifting apart. Not part of the observance-catalog API.
export function matchesLunarTithiRuleOnDate(
  rule: ObservanceRule,
  date: Date,
  calendarSystem: CalendarSystem,
  location?: ObservanceLocation
): boolean {
  if (!rule.paksha || rule.tithi === undefined) return false;
  if (rule.dayRule === 'rishi-panchami' || rule.dayRule === 'purnima-vrat') {
    const selectDay = rule.dayRule === 'rishi-panchami' ? special().rishiPanchamiDay : special().purnimaVratDay;
    return [addDays(date, 1), date, addDays(date, -1)].some((sunriseDay) =>
      matchesUdayaTithiRuleOnDate(rule, sunriseDay, calendarSystem, location)
      && sameDay(selectDay(sunriseDay, { calendarSystem: computationSystemForRule(rule, calendarSystem), location }), date));
  }
  if (rule.dayRule === 'chandrodaya') {
    return matchesInstantVyapiniRuleOnDate(rule, date, calendarSystem, location, tithiAtMoonrise);
  }
  if (rule.dayRule === 'madhyahna') {
    return matchesInstantVyapiniRuleOnDate(rule, date, calendarSystem, location, tithiAtMadhyahna);
  }
  if (rule.dayRule === 'aparahna') {
    return matchesAparahnaSpanRuleOnDate(rule, date, calendarSystem, location);
  }
  if (rule.dayRule === 'pradosh') {
    // प्रदोषव्याप्तौ परा — when the tithi pervades pradosh (the evening twilight
    // after sunset) on TWO consecutive days, the LATER day is taken, not the
    // first. The old instant matcher kept the first covering day and so dated
    // Krishna Pradosh 2027 to Mon 4 Jan (Trayodashi opens 4 Jan 6:16 PM, after
    // the 5:37 PM sunset, so it is still Dwadashi AT sunset on the 4th but covers
    // the engine's 0.1-night sample at 7:13 PM) when the published day is Tue
    // 5 Jan (Bhauma Pradosh), where Trayodashi fills the whole pradosh from
    // sunset. `matchesLastVyapiniRuleOnDate` keeps the later of two and falls
    // back to the sunrise day for a lunation that covers no evening.
    return matchesLastVyapiniRuleOnDate(rule, date, calendarSystem, location, tithiAtPradosh, 'udaya');
  }
  if (rule.dayRule === 'pradosh-window') {
    // Like `pradosh` but the tithi need only prevail SOMEWHERE in the pradosh
    // kaal (sunset → +3 muhurtas), not at its 0.1-night midpoint. Dhanteras
    // 2028: Trayodashi opens 15 Oct 7:17 PM — two minutes past the midpoint
    // sample, so the instant matcher dropped to 16 Oct (udaya fallback), but
    // Drik keeps the 15th because Trayodashi fills the rest of that evening's
    // kaal. Scoped to Dhanteras; Diwali/Bachh Baras/the monthly Pradosh vrat
    // keep the validated midpoint instant (they never show this boundary in the
    // verified range).
    return matchesLastVyapiniRuleOnDate(rule, date, calendarSystem, location, tithiInPradoshWindow, 'udaya');
  }
  if (rule.dayRule === 'nishita') {
    return matchesInstantVyapiniRuleOnDate(rule, date, calendarSystem, location, tithiAtNishita);
  }
  if (rule.dayRule === 'ratri') {
    // Pradosh first; a lunation that covers no evening falls back to midnight
    // (then, as always, to sunrise) — see ObservanceDayRule.
    // The instant matcher's own "neither" case only looked at today and
    // yesterday; tomorrow's evening must be uncovered too before the lunation
    // is one that covers no pradosh at all.
    return matchesInstantVyapiniRuleOnDate(rule, date, calendarSystem, location, tithiAtPradosh,
      () => !instantCovers(rule, addDays(date, 1), calendarSystem, location, tithiAtPradosh)
        && matchesInstantVyapiniRuleOnDate(rule, date, calendarSystem, location, tithiAtNishita));
  }
  if (rule.dayRule === 'ekadashi' || rule.dayRule === 'ekadashi-vaishnava') {
    return matchesEkadashiRuleOnDate(rule, date, calendarSystem, location, rule.dayRule === 'ekadashi-vaishnava');
  }
  if (rule.dayRule === 'shravani') {
    // Raksha Bandhan: the day is the sunrise day, the day before it or (vriddhi) the day after.
    return [addDays(date, 1), date, addDays(date, -1)].some((sunriseDay) =>
      matchesUdayaTithiRuleOnDate(rule, sunriseDay, calendarSystem, location)
      && sameDay(special().rakshaBandhanDay(sunriseDay, { calendarSystem: computationSystemForRule(rule, calendarSystem), location }), date));
  }
  if (rule.dayRule === 'holika-dahan-next') {
    // Rangwali Holi: the day after Holika Dahan, which is the pradosh day of the
    // Purnima or the one after it (`holikaDahanDay`).
    return [addDays(date, -1), addDays(date, -2)].some((pradoshDay) =>
      matchesInstantVyapiniRuleOnDate(rule, pradoshDay, calendarSystem, location, tithiAtPradosh)
      && sameDay(addDays(special().holikaDahanDay(pradoshDay, { calendarSystem: computationSystemForRule(rule, calendarSystem), location }), 1), date));
  }
  if (rule.dayRule === 'janmashtami-smarta' || rule.dayRule === 'janmashtami-vaishnava') {
    const vaishnava = rule.dayRule === 'janmashtami-vaishnava';
    return [addDays(date, 1), date, addDays(date, -1), addDays(date, 2)].some((sunriseDay) => {
      if (!matchesUdayaTithiRuleOnDate(rule, sunriseDay, calendarSystem, location)) return false;
      const days = special().janmashtamiDays(sunriseDay, { calendarSystem: computationSystemForRule(rule, calendarSystem), location });
      // The Vaishnava row is printed only on a day the Smarta one is not.
      return vaishnava
        ? sameDay(days.vaishnava, date) && !sameDay(days.vaishnava, days.smarta)
        : sameDay(days.smarta, date);
    });
  }
  if (rule.dayRule === 'pradosh-next') {
    // Rangwali Holi: the morning after Holika Dahan, whose fire is lit in the
    // pradosh the purnima covers — so the pradosh day, one day on.
    return matchesInstantVyapiniRuleOnDate(rule, addDays(date, -1), calendarSystem, location, tithiAtPradosh);
  }
  if (rule.dayRule === 'sunset') {
    return matchesInstantVyapiniRuleOnDate(rule, date, calendarSystem, location, tithiAtSunset);
  }
  if (rule.dayRule === 'sunset-last') {
    return matchesLastVyapiniRuleOnDate(rule, date, calendarSystem, location, tithiAtSunset, 'udaya');
  }
  if (rule.dayRule === 'purvahna') {
    return matchesLastVyapiniRuleOnDate(rule, date, calendarSystem, location, tithiAtPurvahna, 'opening-day');
  }
  if (rule.dayRule === 'purvahna-first') {
    return matchesInstantVyapiniRuleOnDate(rule, date, calendarSystem, location, tithiAtPurvahna);
  }
  if (rule.dayRule === 'aparahna-first') {
    return matchesInstantVyapiniRuleOnDate(rule, date, calendarSystem, location, tithiAtAparahna);
  }
  return matchesUdayaTithiRuleOnDate(rule, date, calendarSystem, location);
}

/**
 * Instant-vyapini day selection — the day whose GIVEN instant the tithi covers.
 * Five instants are wired — evening (pradosh) and midnight (nishita) below the
 * three described here: moonrise (chandrodaya — Sankashti Chaturthi, Karwa
 * Chauth, Bahula Chaturthi, whose fast ends with the night's moon), midday
 * (madhyahna — Ganesh Chaturthi's sthapana, Ram Navami's janma, the monthly
 * Vinayaka Chaturthi) and afternoon (aparahna — दर्श अमावस्या, whose पितृ तर्पण is
 * an afternoon rite). The moonrise case is described below; madhyahna is the
 * identical selection at the sunrise–sunset midpoint (Ganesh Chaturthi 2026:
 * Chaturthi runs 14 Sep 7:06 AM → 15 Sep 7:44 AM, so udaya said 15 Sep while
 * every published almanac says 14 Sep, whose midday the tithi covers), and
 * aparahna the identical selection at sunrise + 0.7 × daylength (Bhadrapada
 * 2026: amavasya runs 10 Sep 10:33 AM → 11 Sep 8:56 AM, so दर्श अमावस्या is
 * 10 Sep while the udaya अमावस्या व्रत stays on 11 Sep — Drik publishes both).
 *
 * Case (c) is load-bearing for aparahna: an amavasya can close just before a
 * day's aparahna and so cover no day's afternoon at all (Ashadha 2026 — it runs
 * 13 Jul 6:49 PM → 14 Jul 3:13:30 PM, and 14 Jul's aparahna midpoint is
 * 3:13:50 PM, twenty seconds late). The udaya fallback is what keeps that
 * lunation from vanishing; it recovers 14 Jul, the sunrise day.
 *
 * Krishna Chaturthi usually begins mid-morning and ends before the next
 * mid-morning, so the sunrise (udaya) answer names the day AFTER the night the
 * moon is actually worshipped: for Bhadrapada 2026 the tithi runs 31 Aug 8:51 AM
 * → 1 Sep 7:42 AM, and udaya matching put Sankashti on 1 Sep, a day whose
 * moonrise (9:22 PM) falls in Panchami — there is no moon to break the fast by.
 * Matching at moonrise puts it on 31 Aug, where the moon rises at 8:39 PM inside
 * Chaturthi. Over 2025–2026 this agrees with the published dates in 23 of 25
 * lunations against udaya's 12.
 *
 * Three cases, in order:
 *  1. This day's moonrise falls inside the target tithi → this is the day, unless
 *     yesterday's moonrise did too (a tithi long enough to span two moonrises is
 *     kept on the first — the same "first of two" convention udaya matching uses
 *     for a vriddhi tithi).
 *  2. Yesterday's moonrise fell inside it → yesterday owns this lunation's vrat.
 *  3. No moonrise falls inside it at all (the tithi opened after one moonrise and
 *     closed before the next — Kartik 2025, where Chaturthi ran 9 Oct 10:54 PM →
 *     10 Oct 7:38 PM): no night can host the sighting, so the day falls back to
 *     the udaya rule, which is what published almanacs do there too (10 Oct 2025
 *     for both Karwa Chauth and that month's Sankashti).
 */
function matchesInstantVyapiniRuleOnDate(
  rule: ObservanceRule,
  date: Date,
  calendarSystem: CalendarSystem,
  location: ObservanceLocation | undefined,
  tithiAtInstant: typeof tithiAtMoonrise,
  neitherCovered: () => boolean = () => matchesUdayaTithiRuleOnDate(rule, date, calendarSystem, location)
): boolean {
  const computationSystem = computationSystemForRule(rule, calendarSystem);
  const opts = { calendarSystem: computationSystem, location };
  const target = rule.paksha === 'shukla' ? rule.tithi! - 1 : rule.tithi! + 14;
  const yesterdayCovers = tithiAtInstant(addDays(date, -1), target, opts) === target;
  if (tithiAtInstant(date, target, opts) === target) {
    return !yesterdayCovers && monthMatchesRule(rule, date, calendarSystem, location);
  }
  if (yesterdayCovers) return false;
  return neitherCovered();
}

function sameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

/**
 * Ekadashi by Dharmasindhu (`ekadashiDays`): the Smarta row on its day, the
 * Vaishnava row only on a day the Smarta one is not (Drik prints "Vaishnava
 * <name> Ekadashi" exactly then). The month is the lunation's, read on the
 * Smarta day.
 */
function matchesEkadashiRuleOnDate(
  rule: ObservanceRule,
  date: Date,
  calendarSystem: CalendarSystem,
  location: ObservanceLocation | undefined,
  vaishnava: boolean
): boolean {
  const opts = { calendarSystem: computationSystemForRule(rule, calendarSystem), location };
  const target = rule.paksha === 'shukla' ? rule.tithi! - 1 : rule.tithi! + 14;
  // Either day an Ekadashi row can land on has Dashami, Ekadashi or Dwadashi at
  // sunrise; every other day of the year answers here from the sunrise memo.
  const rel = (computeTithiAndMonth(date, opts).tithiIndex - target + 30) % 30;
  if (rel !== 29 && rel !== 0 && rel !== 1) return false;
  for (const anchor of [date, addDays(date, -1)]) {
    const days = special().ekadashiDays(anchor, target, opts);
    if (!days) continue;
    const day = vaishnava ? days.vaishnava : days.smarta;
    if (!sameDay(day, date)) continue;
    if (vaishnava && sameDay(days.vaishnava, days.smarta)) return false;
    return monthMatchesRule(rule, days.smarta, calendarSystem, location);
  }
  return false;
}

/**
 * Aparahna-vyapini selection by SPAN (Oct 2026): the day whose aparahna — the
 * fourth of daylight's five parts — the tithi covers MORE of, as a fraction
 * (`aparahnaCover`). Dharma Sindhu on darsha shraddha: leave the day with less
 * of the tithi in aparahna, take the one with more; equal on both days, take
 * the later (a tithi in two aparahnas whole is a lengthening one). The old
 * midpoint instant approximated this and split from it twice in Delhi
 * 2024–2029: Feb 2028 (both spans whole — midpoint kept the first) and Feb 2029
 * (12 Feb 61% vs 13 Feb 100% — midpoint said 12th). It is the same rule
 * `pitruSmaran.ts` assigns the Pitru Paksha shraddhas by.
 *
 * A tithi that covers no day's span falls back to its sunrise day, as before
 * (Ashadha 2026's amavasya closes before 14 Jul's span opens).
 */
function matchesAparahnaSpanRuleOnDate(
  rule: ObservanceRule,
  date: Date,
  calendarSystem: CalendarSystem,
  location: ObservanceLocation | undefined
): boolean {
  const opts = { calendarSystem: computationSystemForRule(rule, calendarSystem), location };
  const target = rule.paksha === 'shukla' ? rule.tithi! - 1 : rule.tithi! + 14;
  const today = aparahnaCover(date, target, opts);
  const yesterday = aparahnaCover(addDays(date, -1), target, opts);
  const tomorrow = aparahnaCover(addDays(date, 1), target, opts);
  if (today > 0) {
    // More than yesterday or equal (equal → the later day), strictly more than tomorrow.
    return today >= yesterday && today > tomorrow && monthMatchesRule(rule, date, calendarSystem, location);
  }
  if (yesterday > 0 || tomorrow > 0) return false;
  return matchesUdayaTithiRuleOnDate(rule, date, calendarSystem, location);
}

/**
 * "Last covering day" selection — the mirror of the instant matcher above for
 * the conventions that keep the LATER of two days (`sayahna`, `purvahna`; see
 * `tithiAtDayFraction` for the published cases each one encodes).
 *
 *  1. This day's instant is inside the tithi → this is the day, unless
 *     tomorrow's is too (then tomorrow is the later of the two).
 *  2. Otherwise, if yesterday's or tomorrow's instant is inside it, that day
 *     owns the lunation.
 *  3. No day's instant is covered: `udaya` falls back to the sunrise day;
 *     `opening-day` takes the day BEFORE a true sunrise day when the tithi was
 *     already running at that day's sunset (it opened in its daylight), else
 *     the sunrise day too. A kshaya tithi's day is never moved: it has no
 *     sunrise day to step back from.
 */
function instantCovers(
  rule: ObservanceRule,
  date: Date,
  calendarSystem: CalendarSystem,
  location: ObservanceLocation | undefined,
  tithiAtInstant: typeof tithiAtMoonrise
): boolean {
  const opts = { calendarSystem: computationSystemForRule(rule, calendarSystem), location };
  const target = rule.paksha === 'shukla' ? rule.tithi! - 1 : rule.tithi! + 14;
  return tithiAtInstant(date, target, opts) === target;
}

const tithiAtSunset: typeof tithiAtMoonrise = (d, t, o) => tithiAtDayFraction(d, t, o ?? {}, 1);
const tithiAtPurvahna: typeof tithiAtMoonrise = (d, t, o) => tithiAtDayFraction(d, t, o ?? {}, 0.2);

/**
 * Covers the whole pradosh kaal, not its midpoint: returns the target index if
 * the tithi prevails at the sunset edge, the 0.1-night midpoint OR the
 * 0.2-night close of the window, else -1. A tithi longer than the ~1.5 h kaal
 * can transition at most once inside it, so these three samples catch any
 * presence. Feeds the `pradosh-window` rule (Dhanteras) via the last-covering
 * matcher. Returns -1 (never a valid 0–29 index) for "not covered".
 */
const tithiInPradoshWindow: typeof tithiAtMoonrise = (d, t, o) => {
  if (tithiAtSunset(d, t, o) === t) return t;
  if (tithiAtPradosh(d, t, o) === t) return t;
  return tithiAtPradoshEnd(d, t, o) === t ? t : -1;
};

function matchesLastVyapiniRuleOnDate(
  rule: ObservanceRule,
  date: Date,
  calendarSystem: CalendarSystem,
  location: ObservanceLocation | undefined,
  tithiAtInstant: typeof tithiAtMoonrise,
  fallback: 'udaya' | 'opening-day'
): boolean {
  const computationSystem = computationSystemForRule(rule, calendarSystem);
  const opts = { calendarSystem: computationSystem, location };
  const target = rule.paksha === 'shukla' ? rule.tithi! - 1 : rule.tithi! + 14;
  const covers = (d: Date) => tithiAtInstant(d, target, opts) === target;
  const tomorrow = addDays(date, 1);
  if (covers(date)) {
    return !covers(tomorrow) && monthMatchesRule(rule, date, calendarSystem, location);
  }
  if (covers(tomorrow) || covers(addDays(date, -1))) return false;
  if (fallback === 'opening-day') {
    const openedToday = tithiAtSunset(date, target, opts) === target;
    const tomorrowIsSunriseDay = computeTithiAndMonth(tomorrow, opts).tithiIndex === target;
    if (openedToday && tomorrowIsSunriseDay) {
      return matchesUdayaTithiRuleOnDate(rule, tomorrow, calendarSystem, location);
    }
    const yesterday = addDays(date, -1);
    const todayIsSunriseDay = computeTithiAndMonth(date, opts).tithiIndex === target;
    if (todayIsSunriseDay && tithiAtSunset(yesterday, target, opts) === target) return false;
  }
  return matchesUdayaTithiRuleOnDate(rule, date, calendarSystem, location);
}

/**
 * The lunar-month guard the udaya matcher applies, reused by instant-vyapini
 * (chandrodaya/madhyahna) matching. Named-month rules (Karwa Chauth in Kartik) are observed in the nija
 * month unless its explicit Adhik exception says otherwise; monthly rules have
 * no month to check. The matched instant and its sunrise share a lunar month for every tithi
 * these rules use — a chaturthi or navami is days from either month boundary — so
 * this day's sunrise month is the authoritative one here.
 */
function monthMatchesRule(
  rule: ObservanceRule,
  date: Date,
  calendarSystem: CalendarSystem,
  location?: ObservanceLocation
): boolean {
  const matchingMonth = monthForRuleInSystem(rule, calendarSystem);
  if (matchingMonth === null) return true;
  const computationSystem = computationSystemForRule(rule, calendarSystem);
  const { lunarMonth, isAdhik } = computeTithiAndMonth(date, { calendarSystem: computationSystem, location });
  return lunarMonth === matchingMonth && (rule.adhikMonthPolicy === 'prefer-adhik'
    ? isAdhik || !special().followsAdhikJyeshtha(date, { calendarSystem: computationSystem, location })
    : !isAdhik);
}

function matchesUdayaTithiRuleOnDate(
  rule: ObservanceRule,
  date: Date,
  calendarSystem: CalendarSystem,
  location?: ObservanceLocation
): boolean {
  if (!rule.paksha || rule.tithi === undefined) return false;
  const matchingMonth = monthForRuleInSystem(rule, calendarSystem);
  const computationSystem = computationSystemForRule(rule, calendarSystem);
  const opts = { calendarSystem: computationSystem, location };
  const { tithiIndex, lunarMonth, isAdhik } = computeTithiAndMonth(date, opts);
  // Festivals tied to a specific named lunar month (e.g. Nirjala Ekadashi in
  // Jyeshtha) are observed in the nija (true) month, never the adhik (leap)
  // month that repeats it. Monthly vrats have no fixed month (matchingMonth ===
  // null) and still recur inside the adhik maas, so only guard the named ones.
  // This day's-month test must NOT pre-empt the kshaya branch below: on a kshaya
  // month-opening pratipada the sunrise tithi is the closing amavasya/purnima of
  // the PREVIOUS lunation (possibly adhik), and only tomorrow's month decides.
  const monthMatch = () => rule.adhikMonthPolicy === 'prefer-adhik'
    ? monthMatchesRule(rule, date, calendarSystem, location)
    : matchingMonth === null || (lunarMonth === matchingMonth && !isAdhik);
  const target = rule.paksha === 'shukla' ? rule.tithi - 1 : rule.tithi + 14;
  if (tithiIndex === target) {
    if (!monthMatch()) return false;
    // Vriddhi dedupe: the same tithi at yesterday's sunrise too means it spans
    // two civil days; the vrat is observed on the first (its evening/night —
    // pradosh, moonrise, nishita — always falls inside the tithi), so the
    // second day must not fire the rule again.
    return computeTithiAndMonth(addDays(date, -1), opts).tithiIndex !== tithiIndex;
  }
  // Kshaya fallback: when the target tithi touches no sunrise (it begins after
  // this sunrise and ends before tomorrow's), the sunrise-tithi index jumps from
  // target-1 today to target+1 tomorrow. DrikPanchang observes such a vrat on the
  // day the tithi actually prevails — this one (e.g. Yogini Ekadashi on 10 Jul
  // 2026, tithi 8:16 AM → 5:22 AM next day). Without this, the observance would
  // silently vanish for that fortnight. The look-ahead/behind reuses the per-day
  // cache (warmed one day past both year edges by the chunked scanner), so a
  // sequential year scan pays no extra astronomy.
  if (tithiIndex === (target + 29) % 30) {
    const next = computeTithiAndMonth(addDays(date, 1), opts);
    if (next.tithiIndex !== (target + 1) % 30) return false;
    if (monthMatch()) return true;
    // This day's sunrise month is authoritative for every kshaya tithi except the
    // month-OPENING pratipada (shukla 1 under amanta, krishna 1 under purnimant),
    // whose lunation boundary falls at its start — only there does tomorrow's
    // month apply. A kshaya purnima/amavasya ends the OLD month and must never
    // borrow tomorrow's (that misplaced Holi 2027 onto Magha Purnima).
    const opensMonth = computationSystem === 'amanta' ? target === 0 : target === 15;
    return opensMonth && next.lunarMonth === matchingMonth && !next.isAdhik;
  }
  return false;
}

function monthForRuleInSystem(rule: ObservanceRule, calendarSystem: CalendarSystem): number | null {
  if (rule.lunarMonth === undefined) return null;
  if (isEkadashiNameRule(rule)) return rule.lunarMonth;
  if (calendarSystem === 'amanta' && rule.paksha === 'krishna') {
    return rule.lunarMonth === 1 ? 12 : rule.lunarMonth - 1;
  }
  return rule.lunarMonth;
}

function computationSystemForRule(rule: ObservanceRule, calendarSystem: CalendarSystem): CalendarSystem {
  if (isEkadashiNameRule(rule) && rule.paksha === 'krishna') {
    return 'amanta';
  }
  return calendarSystem;
}

function isEkadashiNameRule(rule: ObservanceRule): boolean {
  return rule.tithi === 11 && rule.marker === 'halfmoon' && rule.category === 'vrat' && rule.lunarMonth !== undefined;
}

function findObservanceDates(
  rule: ObservanceRule,
  start: Date,
  end: Date,
  calendarSystem: CalendarSystem,
  location?: ObservanceLocation
): ResolvedObservance[] {
  const results: ResolvedObservance[] = [];
  const current = new Date(start);
  while (current <= end) {
    try {
      if (matchesRuleOnDate(rule, current, calendarSystem, location)) {
        results.push({ date: new Date(current), rule });
        // An annual lunar rule recurs no sooner than ~354 days on (a lunar year),
        // so skip ahead rather than stop: a month that opens in early January
        // comes round again in late December of the same civil year (Pausha
        // Putrada Ekadashi 2025: 10 Jan AND 30 Dec), and stopping at the first
        // match silently dropped the December one.
        if (rule.recurrence === 'annual') current.setDate(current.getDate() + 340);
      }
    } catch {
      // skip dates that fail computation
    }
    current.setDate(current.getDate() + 1);
  }
  return results;
}

function findRelativeRuleDates(
  rule: ObservanceRule,
  start: Date,
  end: Date,
  calendarSystem: CalendarSystem,
  location?: ObservanceLocation
): ResolvedObservance[] {
  if (rule.relativeRule !== 'friday-before-purnima') return [];
  if (rule.weekday === undefined || !rule.paksha || rule.tithi === undefined) return [];

  // `weekday` means something DIFFERENT on a relative rule — it is the day to walk
  // back to, not a day the anchor tithi must fall on — so it is stripped before the
  // anchor is solved as a plain lunar-tithi rule. Without this, the lunar-tithi
  // weekday constraint added for सोमवती अमावस्या would also demand that Shravana
  // Purnima itself be a Friday, and Varalakshmi Vrat would resolve nowhere.
  const anchorRule: ObservanceRule = {
    ...rule,
    ruleType: 'lunar-tithi',
    recurrence: 'annual',
    relativeRule: undefined,
    weekday: undefined,
  };
  const anchors = findObservanceDates(anchorRule, start, end, calendarSystem, location);
  return anchors.map((anchor) => {
    const date = new Date(anchor.date);
    while (date.getDay() !== rule.weekday) {
      date.setDate(date.getDate() - 1);
    }
    return { date, rule };
  }).filter((item) => item.date >= start && item.date <= end);
}

function dateKey(date: Date): string {
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
}

function normalizeSearch(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

function searchableText(rule: ObservanceRule): string {
  return normalizeSearch([
    rule.id,
    rule.nameEn,
    rule.nameHi,
    rule.deityEn,
    rule.deityHi,
    rule.kathaId ?? '',
    ...(rule.searchTerms ?? []),
  ].join(' '));
}
