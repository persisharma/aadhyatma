import { runSynchronously } from './backgroundWork';
import { PANCHANG_CIVIL_OFFSET_MS, PANCHANG_CIVIL_TIME_ZONE } from './civilTime';
import {
  Body,
  EclipticGeoMoon,
  SunPosition,
  MakeTime,
  SearchRiseSet,
  SearchAltitude,
  Observer,
} from 'astronomy-engine';

import type { CalendarSystem, GeoLocation, PanchangComputationOptions, PanchangData, Paksha } from './types';
import {
  TITHI_NAMES_HI, TITHI_NAMES_EN,
  NAKSHATRA_NAMES_HI, NAKSHATRA_NAMES_EN,
  YOGA_NAMES_HI, YOGA_NAMES_EN,
  KARANA_NAMES_HI, KARANA_NAMES_EN,
  VARA_NAMES_HI, VARA_NAMES_EN,
  LUNAR_MONTH_NAMES_HI, LUNAR_MONTH_NAMES_EN,
  RASHI_NAMES_HI, RASHI_NAMES_EN,
} from './names';

const UJJAIN_LAT = 23.1765;
const UJJAIN_LNG = 75.7885;
const UJJAIN_ELEV = 494;

export const UJJAIN_CITY_ID = 'ujjain';
export const UJJAIN_GEO: GeoLocation = { latitude: UJJAIN_LAT, longitude: UJJAIN_LNG, elevation: UJJAIN_ELEV };

// Stable cache-key fragment for a location. Used by every location-sensitive cache
// (tithi/month memo here, festival year cache, persisted observance cache) so keys
// can never drift apart. Undefined ⇒ the Ujjain default.
export function locationKey(loc?: { cityId?: string; latitude: number; longitude: number }): string {
  if (!loc) return UJJAIN_CITY_ID;
  return loc.cityId ?? `${loc.latitude.toFixed(2)},${loc.longitude.toFixed(2)}`;
}

const observerCache = new Map<string, Observer>();

function observerFor(loc: GeoLocation & { cityId?: string }): Observer {
  const key = locationKey(loc);
  let cached = observerCache.get(key);
  if (!cached) {
    cached = new Observer(loc.latitude, loc.longitude, loc.elevation);
    observerCache.set(key, cached);
  }
  return cached;
}

export function getAyanamsa(year: number): number {
  return 23.853 + 0.01396 * (year - 2000);
}

export function getSiderealSunLng(date: Date, year: number): number {
  const astroTime = MakeTime(date);
  const tropical = SunPosition(astroTime).elon;
  return (tropical - getAyanamsa(year) + 360) % 360;
}

export function getSiderealMoonLng(date: Date, year: number): number {
  const astroTime = MakeTime(date);
  const tropical = EclipticGeoMoon(astroTime).lon;
  return (tropical - getAyanamsa(year) + 360) % 360;
}

const civilFormatters = new Map<string, Intl.DateTimeFormat>();

// The civil zone of every Panchang location (see `civilTime.ts`). It used to
// default to the DEVICE zone, which is only the same thing on a phone set to
// IST: on a phone in the Americas the device's midnight falls after that day's
// Indian sunrise, so "the first sunrise after midnight" was the NEXT day's and
// every date showed tomorrow's tithi (17 Nov 2026 at Ujjain: Ashtami on an IST
// phone, Navami on a New York one).
const IST_OFFSET_MS = PANCHANG_CIVIL_OFFSET_MS;

type CivilParts = { year: number; month: number; day: number };

function civilParts(date: Date, timeZone: string = PANCHANG_CIVIL_TIME_ZONE): CivilParts {
  if (timeZone === PANCHANG_CIVIL_TIME_ZONE) {
    const shifted = new Date(date.getTime() + IST_OFFSET_MS);
    return { year: shifted.getUTCFullYear(), month: shifted.getUTCMonth() + 1, day: shifted.getUTCDate() };
  }
  let formatter = civilFormatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone, calendar: 'gregory', numberingSystem: 'latn',
      year: 'numeric', month: '2-digit', day: '2-digit',
    });
    if (civilFormatters.size >= 8) civilFormatters.clear();
    civilFormatters.set(timeZone, formatter);
  }
  const parts = formatter.formatToParts(date);
  const value = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((part) => part.type === type)?.value);
  return { year: value('year'), month: value('month'), day: value('day') };
}

function instantYear(date: Date, timeZone?: string): number {
  return civilParts(date, timeZone).year;
}

/**
 * Midnight that starts a civil date in `timeZone`. `localDate` is a LABEL: only
 * its device-local year/month/day are read, and they name the civil date in the
 * target zone (the whole app builds its days as `new Date(y, m, d)`).
 */
function civilStart(localDate: Date, timeZone: string = PANCHANG_CIVIL_TIME_ZONE): Date {
  if (timeZone === PANCHANG_CIVIL_TIME_ZONE) {
    return new Date(Date.UTC(localDate.getFullYear(), localDate.getMonth(), localDate.getDate()) - IST_OFFSET_MS);
  }
  const target = { year: localDate.getFullYear(), month: localDate.getMonth() + 1, day: localDate.getDate() };
  const wantedUtc = Date.UTC(target.year, target.month - 1, target.day);
  let instant = wantedUtc;
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    calendar: 'gregory',
    numberingSystem: 'latn',
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  for (let iteration = 0; iteration < 4; iteration += 1) {
    const parts = formatter.formatToParts(new Date(instant));
    const value = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((part) => part.type === type)?.value);
    const representedUtc = Date.UTC(value('year'), value('month') - 1, value('day'), value('hour'), value('minute'), value('second'));
    const correction = wantedUtc - representedUtc;
    instant += correction;
    if (correction === 0) break;
  }
  return new Date(instant);
}

function computeSunrise(localDate: Date, observer: Observer, civilTimeZone?: string): Date {
  const startOfDay = civilStart(localDate, civilTimeZone);
  const astroTime = MakeTime(startOfDay);
  const result = SearchRiseSet(Body.Sun, observer, +1, astroTime, 1);
  if (!result) throw new Error(`No sunrise found for ${localDate.toISOString()}`);
  return result.date;
}

function computeSunset(localDate: Date, observer: Observer, civilTimeZone?: string): Date {
  const startOfDay = civilStart(localDate, civilTimeZone);
  const astroTime = MakeTime(startOfDay);
  const result = SearchRiseSet(Body.Sun, observer, -1, astroTime, 1);
  if (!result) throw new Error(`No sunset found for ${localDate.toISOString()}`);
  return result.date;
}

function computeMoonrise(localDate: Date, observer: Observer, civilTimeZone?: string): Date | null {
  const startOfDay = civilStart(localDate, civilTimeZone);
  const astroTime = MakeTime(startOfDay);
  // Panchang chandrodaya: topocentric disc centre at the geometric horizon.
  // SearchRiseSet includes upper limb + atmospheric refraction and ran 4–5
  // minutes early against every 2026 Drik Delhi Sankashti reference. Do not
  // patch that with a fixed minute offset: altitude=0 reproduces all 13 dates.
  // Actual first sighting is atmospheric/terrain dependent, never guaranteed.
  const result = SearchAltitude(Body.Moon, observer, +1, astroTime, 1, 0);
  if (!result) return null;
  return result.date;
}

function computeTithiIndex(sunLng: number, moonLng: number): number {
  const diff = (moonLng - sunLng + 360) % 360;
  return Math.floor(diff / 12);
}

function computeNakshatraIndex(moonLng: number): number {
  return Math.floor(moonLng / (360 / 27));
}

function computeYogaIndex(sunLng: number, moonLng: number): number {
  const sum = (sunLng + moonLng) % 360;
  return Math.floor(sum / (360 / 27));
}

function computePhaseAngle(date: Date, civilTimeZone?: string): number {
  const year = instantYear(date, civilTimeZone);
  const sunLng = getSiderealSunLng(date, year);
  const moonLng = getSiderealMoonLng(date, year);
  return (moonLng - sunLng + 360) % 360;
}

function angularAdvance(from: number, to: number): number {
  return (to - from + 360) % 360;
}

/**
 * Which of the 60 half-tithi slots the elongation sits in (0..59), with the
 * same near-boundary snap `computeKaranaIndex` has always used. Extracted so
 * the karana END solver targets the boundary of the SAME slot the displayed
 * karana came from — recomputing it from the lossy name index would be wrong
 * (each movable name repeats eight times per month).
 */
function karanaAbsoluteAt(sunLng: number, moonLng: number): number {
  const diff = (moonLng - sunLng + 360) % 360;
  const karanaBoundaryTolerance = 0.001;
  const karanaProgress = diff / 6;
  const nextBoundary = Math.ceil(karanaProgress);
  return nextBoundary - karanaProgress <= karanaBoundaryTolerance
    ? nextBoundary
    : Math.floor(karanaProgress);
}

function karanaNameIndexFor(karanaAbsolute: number): number {
  if (karanaAbsolute === 0) return 10;
  if (karanaAbsolute >= 57) {
    const fixed = [7, 8, 9, 10];
    return fixed[karanaAbsolute - 57] ?? 0;
  }
  return ((karanaAbsolute - 1) % 7);
}

function computeKaranaIndex(tithiIndex: number, sunLng: number, moonLng: number): number {
  return karanaNameIndexFor(karanaAbsoluteAt(sunLng, moonLng));
}

/**
 * End of the karana in slot `karanaAbsolute` (PRD-16 Phase 2 / TRD-16/P2 §4.2):
 * the instant the Sun–Moon elongation crosses the slot's upper 6° boundary.
 * A parameterised twin of `bisectTithiEnd` — karana boundaries sit every 6°
 * where tithi boundaries sit every 12°, so a karana is half a tithi
 * (~10–13.4 h) and the 30 h bracket is generous.
 */
function* bisectKaranaEnd(sunrise: Date, karanaAbsolute: number, civilTimeZone?: string): Generator<void, Date | null, void> {
  let lo = sunrise;
  let hi = new Date(lo.getTime() + 30 * 60 * 60 * 1000);
  const year = instantYear(sunrise, civilTimeZone);
  const targetBoundary = (((karanaAbsolute + 1) % 60) * 6) % 360;

  for (let i = 0; i < 20; i++) {
    if (i % 4 === 0) yield;
    const mid = new Date((lo.getTime() + hi.getTime()) / 2);
    const sunLng = getSiderealSunLng(mid, year);
    const moonLng = getSiderealMoonLng(mid, year);
    const diff = (moonLng - sunLng + 360) % 360;

    if (diff >= targetBoundary && (diff - targetBoundary) < 180) {
      hi = mid;
    } else {
      lo = mid;
    }
  }

  return new Date((lo.getTime() + hi.getTime()) / 2);
}

function* bisectTithiEnd(sunrise: Date, currentTithiIndex: number, civilTimeZone?: string): Generator<void, Date | null, void> {
  let lo = sunrise;
  let hi = new Date(lo.getTime() + 30 * 60 * 60 * 1000);
  const year = instantYear(sunrise, civilTimeZone);
  const targetBoundary = ((currentTithiIndex + 1) % 30) * 12;

  for (let i = 0; i < 20; i++) {
    if (i % 4 === 0) yield;
    const mid = new Date((lo.getTime() + hi.getTime()) / 2);
    const sunLng = getSiderealSunLng(mid, year);
    const moonLng = getSiderealMoonLng(mid, year);
    const diff = (moonLng - sunLng + 360) % 360;

    if (diff >= targetBoundary && (diff - targetBoundary) < 180) {
      hi = mid;
    } else {
      lo = mid;
    }
  }

  return new Date((lo.getTime() + hi.getTime()) / 2);
}

function* bisectNakshatraEnd(sunrise: Date, currentNakIndex: number, civilTimeZone?: string): Generator<void, Date | null, void> {
  let lo = sunrise;
  let hi = new Date(lo.getTime() + 30 * 60 * 60 * 1000);
  const year = instantYear(sunrise, civilTimeZone);
  const targetBoundary = ((currentNakIndex + 1) % 27) * (360 / 27);

  for (let i = 0; i < 20; i++) {
    if (i % 4 === 0) yield;
    const mid = new Date((lo.getTime() + hi.getTime()) / 2);
    const moonLng = getSiderealMoonLng(mid, year);

    if (moonLng >= targetBoundary && (moonLng - targetBoundary) < 180) {
      hi = mid;
    } else {
      lo = mid;
    }
  }

  return new Date((lo.getTime() + hi.getTime()) / 2);
}

/**
 * The instant the Moon's sidereal longitude leaves rashi `currentRashiIndex`
 * (crosses its upper 30° boundary). Same bracket as `bisectNakshatraEnd`; the
 * caller runs it only when the rashi at the next sunrise differs, so days whose
 * Moon stays in one sign pay nothing.
 */
function* bisectMoonRashiEnd(sunrise: Date, currentRashiIndex: number, civilTimeZone?: string): Generator<void, Date | null, void> {
  let lo = sunrise;
  let hi = new Date(lo.getTime() + 30 * 60 * 60 * 1000);
  const year = instantYear(sunrise, civilTimeZone);
  const targetBoundary = ((currentRashiIndex + 1) % 12) * 30;

  for (let i = 0; i < 20; i++) {
    if (i % 4 === 0) yield;
    const mid = new Date((lo.getTime() + hi.getTime()) / 2);
    const moonLng = getSiderealMoonLng(mid, year);

    if (moonLng >= targetBoundary && (moonLng - targetBoundary) < 180) {
      hi = mid;
    } else {
      lo = mid;
    }
  }

  return new Date((lo.getTime() + hi.getTime()) / 2);
}

export function findNextPurnimaBoundary(from: Date, civilTimeZone?: string): Date {
  const startPhase = computePhaseAngle(from, civilTimeZone);
  const targetAdvance = (180 - startPhase + 360) % 360 || 360;
  let lo = from;
  let hi = new Date(lo.getTime() + 24 * 60 * 60 * 1000);

  for (let i = 0; i < 35 && angularAdvance(startPhase, computePhaseAngle(hi, civilTimeZone)) < targetAdvance; i++) {
    hi = new Date(hi.getTime() + 24 * 60 * 60 * 1000);
  }

  for (let i = 0; i < 30; i++) {
    const mid = new Date((lo.getTime() + hi.getTime()) / 2);
    if (angularAdvance(startPhase, computePhaseAngle(mid, civilTimeZone)) >= targetAdvance) {
      hi = mid;
    } else {
      lo = mid;
    }
  }

  return new Date((lo.getTime() + hi.getTime()) / 2);
}

function computePurnimantLunarMonth(sunrise: Date, civilTimeZone?: string): { index: number; isAdhik: boolean } {
  const purnima = findNextPurnimaBoundary(sunrise, civilTimeZone);
  const fullMoonLng = getSiderealMoonLng(purnima, instantYear(purnima, civilTimeZone));
  const fullMoonSlot = Math.round(fullMoonLng / 30) % 12;
  const lunarMonthIndex = (fullMoonSlot + 6) % 12;
  return { index: lunarMonthIndex, isAdhik: false };
}

function resolveCalendarMonthIndex(purnimantMonthIndex: number, paksha: Paksha, calendarSystem: CalendarSystem): number {
  if (calendarSystem === 'amanta' && paksha === 'krishna') {
    return (purnimantMonthIndex + 11) % 12;
  }
  return purnimantMonthIndex;
}

// --- Corrected lunar month / Adhik Maas / Vikram Samvat (new-moon anchored, sankranti-based) ---
// Replaces the per-day "moon longitude at next purnima → nearest 30° slot" heuristic, which
// produced single-day month spikes, never detected Adhik (leap) months, and rolled the samvat
// year too early. The lunar month is named from the solar rashi at the lunation's new moon
// (Sūrya-Siddhānta amanta rule); a lunation with no solar sankranti inside it is Adhik.
const DAY_MS = 86400000;
const SYNODIC_DAYS = 29.530588;

// Sun–Moon elongation in [0, 360): 0 at new moon, 180 at full moon.
function moonElongation(date: Date, civilTimeZone?: string): number {
  const year = instantYear(date, civilTimeZone);
  return (getSiderealMoonLng(date, year) - getSiderealSunLng(date, year) + 360) % 360;
}

function solarRashi(date: Date, civilTimeZone?: string): number {
  return Math.floor(getSiderealSunLng(date, instantYear(date, civilTimeZone)) / 30) % 12;
}

// Refine to the instant near `estimate` where elongation crosses `target` (0 = new moon,
// 180 = full moon), ascending. Brackets ±2 days, expands a few days if needed, then bisects.
function* refineConjunction(estimate: Date, target: number, civilTimeZone?: string): Generator<void, Date, void> {
  const signed = (d: Date) => {
    const e = moonElongation(d, civilTimeZone) - target;
    return ((e + 540) % 360) - 180; // wrap into (-180, 180], ascending through 0 at target
  };
  let lo = new Date(estimate.getTime() - 2 * DAY_MS);
  let hi = new Date(estimate.getTime() + 2 * DAY_MS);
  for (let g = 0; signed(lo) > 0 && g < 8; g++) lo = new Date(lo.getTime() - DAY_MS);
  for (let g = 0; signed(hi) < 0 && g < 8; g++) hi = new Date(hi.getTime() + DAY_MS);
  for (let i = 0; i < 40; i++) {
    if (i % 4 === 0) yield;
    const mid = new Date((lo.getTime() + hi.getTime()) / 2);
    if (signed(mid) < 0) lo = mid; else hi = mid;
  }
  return new Date((lo.getTime() + hi.getTime()) / 2);
}

function* newMoonBounds(t: Date, civilTimeZone?: string): Generator<void, { prevNM: Date; nextNM: Date }, void> {
  const p = moonElongation(t, civilTimeZone);
  const prevEst = new Date(t.getTime() - (p / 360) * SYNODIC_DAYS * DAY_MS);
  const nextEst = new Date(t.getTime() + ((360 - p) / 360) * SYNODIC_DAYS * DAY_MS);
  return { prevNM: yield* refineConjunction(prevEst, 0, civilTimeZone), nextNM: yield* refineConjunction(nextEst, 0, civilTimeZone) };
}

function* nextFullMoon(t: Date, civilTimeZone?: string): Generator<void, Date, void> {
  const p = moonElongation(t, civilTimeZone);
  const ahead = (((180 - p) % 360 + 360) % 360) / 360 * SYNODIC_DAYS;
  return yield* refineConjunction(new Date(t.getTime() + ahead * DAY_MS), 180, civilTimeZone);
}

// Amanta lunar month for the lunation containing instant `t`.
function* amantaMonthAt(t: Date, civilTimeZone?: string): Generator<void, { index: number; isAdhik: boolean }, void> {
  const { prevNM, nextNM } = yield* newMoonBounds(t, civilTimeZone);
  const rashiStart = solarRashi(prevNM, civilTimeZone);
  return { index: (rashiStart + 1) % 12, isAdhik: rashiStart === solarRashi(nextNM, civilTimeZone) };
}

// Display month + Adhik flag for the chosen calendar system.
function* lunarMonthForSystem(sunrise: Date, system: CalendarSystem, civilTimeZone?: string): Generator<void, { index: number; isAdhik: boolean }, void> {
  const dayMonth = yield* amantaMonthAt(sunrise, civilTimeZone);
  if (system === 'amanta') return dayMonth;
  // Purnimanta month = the month of the lunation containing the ending purnima (next full moon).
  // The Adhik flag is a property of the day's lunation and is shown in both systems.
  return { index: (yield* amantaMonthAt(yield* nextFullMoon(sunrise, civilTimeZone), civilTimeZone)).index, isAdhik: dayMonth.isAdhik };
}

const chaitraNewMoonCache = new Map<string, Date>();
function* chaitraNewMoon(gregYear: number, civilTimeZone?: string): Generator<void, Date, void> {
  const cacheKey = `${civilTimeZone ?? 'local'}:${gregYear}`;
  const cached = chaitraNewMoonCache.get(cacheKey);
  if (cached) return cached;
  // amanta Chaitra begins at the new moon while the Sun is in Meena (rashi 11), ~Mar–Apr.
  const anchor = (month: number, day: number) => civilStart(new Date(gregYear, month, day, 12), civilTimeZone);
  let result = (yield* newMoonBounds(anchor(2, 27), civilTimeZone)).prevNM;
  for (const date of [anchor(2, 12), anchor(2, 27), anchor(3, 11), anchor(3, 26)]) {
    const b = yield* newMoonBounds(date, civilTimeZone);
    if (solarRashi(b.prevNM, civilTimeZone) === 11) { result = b.prevNM; break; }
    if (solarRashi(b.nextNM, civilTimeZone) === 11) { result = b.nextNM; break; }
  }
  chaitraNewMoonCache.set(cacheKey, result);
  return result;
}

function localKey(d: Date, civilTimeZone?: string): number {
  const { year, month, day } = civilParts(d, civilTimeZone);
  return year * 10000 + month * 100 + day;
}

// Vikram Samvat (Chaitradi): the year number increments with Chaitra — on the day of the
// Chaitra new moon (the amavasya that ends Phalguna), matching drikpanchang. This is the
// correct boundary even when Chaitra Shukla Pratipada is kshaya (skipped at sunrise).
function* vikramSamvatFor(sunrise: Date, civilTimeZone?: string): Generator<void, number, void> {
  const gregYear = instantYear(sunrise, civilTimeZone);
  const nmC = yield* chaitraNewMoon(gregYear, civilTimeZone);
  return localKey(sunrise, civilTimeZone) >= localKey(nmC, civilTimeZone) ? gregYear + 57 : gregYear + 56;
}

const tithiMonthCache = new Map<string, { tithiIndex: number; lunarMonth: number; paksha: Paksha; isAdhik: boolean }>();

function getLocalDateKey(date: Date): string {
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

// Sunrise memo shared by every solver. A day's sunrise is solved once per location:
// computePanchangForDate needs today's AND tomorrow's (kshaya detection), and
// tomorrow's own call, useMuhurat's today+tomorrow pair, and the festival scans all
// ask for the same instants — without the memo each is an independent root-find.
const sunriseCache = new Map<string, Date>();

function sunriseFor(localDate: Date, location?: GeoLocation & { cityId?: string }, civilTimeZone?: string): Date {
  const key = `${locationKey(location)}:${civilTimeZone ?? 'local'}:${getLocalDateKey(localDate)}`;
  let cached = sunriseCache.get(key);
  if (!cached) {
    cached = computeSunrise(localDate, observerFor(location ?? UJJAIN_GEO), civilTimeZone);
    sunriseCache.set(key, cached);
  }
  return cached;
}

/**
 * A civil day's local sunrise, through the shared memo (PRD-16/P3). The lagna
 * sweep needs [sunrise, nextSunrise) and `computePanchangForDate` has already
 * solved tomorrow's sunrise for kshaya detection, so this is a cache hit in
 * every real call path — never a second root-find.
 */
export function sunriseForDate(localDate: Date, options: PanchangComputationOptions = {}): Date {
  return sunriseFor(localDate, options.location, options.civilTimeZone);
}

/** This civil day's sunset — the shared memo `tithiAtDayFraction` and friends read. */
export function sunsetForDate(localDate: Date, options: PanchangComputationOptions = {}): Date {
  return sunsetFor(localDate, options.location, options.civilTimeZone);
}

// Lightweight tithi + lunar-month for a date, computed at sunrise — exactly the
// two values festival matching needs. Skips the end-time bisections and the
// sunset/moonrise rise/set solves that computePanchangForDate also performs.
export function computeTithiAndMonth(
  localDate: Date,
  options: PanchangComputationOptions = {}
): { tithiIndex: number; lunarMonth: number; paksha: Paksha; isAdhik: boolean } {
  return runSynchronously(computeTithiAndMonthSteps(localDate, options));
}

export function* computeTithiAndMonthSteps(
  localDate: Date, options: PanchangComputationOptions = {}
): Generator<void, { tithiIndex: number; lunarMonth: number; paksha: Paksha; isAdhik: boolean }, void> {
  const calendarSystem = options.calendarSystem ?? 'purnimant';
  const cacheKey = `${calendarSystem}:${locationKey(options.location)}:${options.civilTimeZone ?? 'local'}:${getLocalDateKey(localDate)}`;
  const cached = tithiMonthCache.get(cacheKey);
  if (cached) return cached;

  const year = localDate.getFullYear();
  const sunrise = sunriseFor(localDate, options.location, options.civilTimeZone);
  yield;
  const sunLng = getSiderealSunLng(sunrise, year);
  const moonLng = getSiderealMoonLng(sunrise, year);
  const tithiIndex = computeTithiIndex(sunLng, moonLng);
  const paksha: Paksha = tithiIndex < 15 ? 'shukla' : 'krishna';
  const { index: lunarMonthIndex, isAdhik } = yield* lunarMonthForSystem(sunrise, calendarSystem, options.civilTimeZone);
  const result = { tithiIndex, lunarMonth: lunarMonthIndex + 1, paksha, isAdhik };
  tithiMonthCache.set(cacheKey, result);
  return result;
}

// Moonrise memo, mirroring `sunriseCache`. The chandrodaya (moonrise-vyapini)
// observance matcher asks for the same evening's moonrise from both the day it
// is testing and that day's successor, so without the memo every candidate day
// would pay two independent rise/set root-finds.
const moonriseCache = new Map<string, Date | null>();

function moonriseFor(localDate: Date, location?: GeoLocation & { cityId?: string }, civilTimeZone?: string): Date | null {
  const key = `${locationKey(location)}:${civilTimeZone ?? 'local'}:${getLocalDateKey(localDate)}`;
  if (moonriseCache.has(key)) return moonriseCache.get(key) ?? null;
  const solved = computeMoonrise(localDate, observerFor(location ?? UJJAIN_GEO), civilTimeZone);
  moonriseCache.set(key, solved);
  return solved;
}

// Sunset memo, the twin of `sunriseCache`: the madhyahna solver and
// computePanchangForDate ask for the same instant.
const sunsetCache = new Map<string, Date>();

function sunsetFor(localDate: Date, location?: GeoLocation & { cityId?: string }, civilTimeZone?: string): Date {
  const key = `${locationKey(location)}:${civilTimeZone ?? 'local'}:${getLocalDateKey(localDate)}`;
  let cached = sunsetCache.get(key);
  if (!cached) {
    cached = computeSunset(localDate, observerFor(location ?? UJJAIN_GEO), civilTimeZone);
    sunsetCache.set(key, cached);
  }
  return cached;
}

/**
 * The tithi running at this civil day's madhyahna — the midpoint of sunrise and
 * sunset, the instant a madhyahna-vyapini festival (Ganesh Chaturthi, Ram
 * Navami, monthly Vinayaka Chaturthi) is fixed by: the sthapana/janma worship
 * happens at midday, so the observance day is the one whose midday the tithi
 * covers, not the one whose sunrise it covers.
 *
 * Same shape and same reasoning as `tithiAtMoonrise` below: `expectedTithiIndex`
 * is a REQUIRED gate — midday falls a few hours after sunrise, so the tithi
 * there can only be the sunrise tithi or its successor, and when neither is the
 * target the answer is known without solving sunset. Returns null when the
 * target cannot be running there.
 */
export function tithiAtMadhyahna(
  localDate: Date,
  expectedTithiIndex: number,
  options: PanchangComputationOptions = {}
): number | null {
  const sunriseTithi = computeTithiAndMonth(localDate, options).tithiIndex;
  if (sunriseTithi !== expectedTithiIndex && (sunriseTithi + 1) % 30 !== expectedTithiIndex) return null;
  const sunrise = sunriseFor(localDate, options.location, options.civilTimeZone);
  const sunset = sunsetFor(localDate, options.location, options.civilTimeZone);
  const midday = new Date((sunrise.getTime() + sunset.getTime()) / 2);
  const year = midday.getFullYear();
  return computeTithiIndex(getSiderealSunLng(midday, year), getSiderealMoonLng(midday, year));
}

/**
 * The tithi running at this civil day's aparahna — the midpoint of the FOURTH of
 * the five equal parts the daytime is divided into, i.e. sunrise + 0.7 × (sunset
 * − sunrise). This is the instant an aparahna-vyapini observance is fixed by:
 * पितृ तर्पण and shraddha are afternoon rites, so दर्श अमावस्या belongs to the day
 * whose aparahna the amavasya covers, not the day whose sunrise it covers.
 *
 * The two answers differ in roughly a third of lunations, because an amavasya
 * running ~24 h that opens between sunrise and aparahna covers this day's
 * afternoon and the NEXT day's sunrise (Bhadrapada 2026: 10 Sep 10:33 AM →
 * 11 Sep 8:56 AM — Drik puts दर्श अमावस्या on 10 Sep and the snan-daan अमावस्या
 * on 11 Sep). One instant is used rather than "prevails anywhere inside the
 * aparahna span" so the shared three-case matcher can pick a single day; the
 * midpoint is the part of the span the tarpan is actually performed in.
 *
 * Same shape and same gate as `tithiAtMadhyahna`: aparahna falls between sunrise
 * and sunset, so the tithi there can only be the sunrise tithi or its successor,
 * and `expectedTithiIndex` lets the answer be known without solving sunset when
 * it is neither.
 */
export function tithiAtAparahna(
  localDate: Date,
  expectedTithiIndex: number,
  options: PanchangComputationOptions = {}
): number | null {
  const sunriseTithi = computeTithiAndMonth(localDate, options).tithiIndex;
  if (sunriseTithi !== expectedTithiIndex && (sunriseTithi + 1) % 30 !== expectedTithiIndex) return null;
  const sunrise = sunriseFor(localDate, options.location, options.civilTimeZone);
  const sunset = sunsetFor(localDate, options.location, options.civilTimeZone);
  const aparahna = new Date(sunrise.getTime() + 0.7 * (sunset.getTime() - sunrise.getTime()));
  const year = aparahna.getFullYear();
  return computeTithiIndex(getSiderealSunLng(aparahna, year), getSiderealMoonLng(aparahna, year));
}

/**
 * The tithi running at this civil day's pradosh — the midpoint of the first
 * three of the night's fifteen muhurtas, i.e. sunset + 0.1 × (next sunrise −
 * sunset). This is the instant a pradosh-vyapini observance is fixed by: the
 * evening lamp/puja of Diwali's Lakshmi Puja, Dhanteras, the monthly Pradosh
 * vrat and Bachh Baras happen in the hours after sunset, so the day is the one
 * whose evening the tithi covers. Diwali 2026: amavasya runs 8 Nov 11:27 AM →
 * 9 Nov 12:31 PM, so udaya said 9 Nov while every almanac says 8 Nov.
 *
 * Same gate as `tithiAtMadhyahna`: pradosh falls before the next sunrise, and a
 * tithi (≥ 19h59m) cannot open and close inside the ~14 h from sunrise to
 * pradosh, so only the sunrise tithi or its successor can be running there.
 */
export function tithiAtPradosh(
  localDate: Date,
  expectedTithiIndex: number,
  options: PanchangComputationOptions = {}
): number | null {
  return tithiAtNightFraction(localDate, expectedTithiIndex, options, 0.1);
}

/**
 * The tithi running at the END of the pradosh kaal — sunset + 0.2 × (next
 * sunrise − sunset), the close of the first three of the night's fifteen
 * muhurtas. `tithiAtPradosh` samples the kaal's midpoint; this samples its end,
 * so the two together (with sunset) tell whether a tithi prevails ANYWHERE in
 * the window. Dhanteras 2028: Trayodashi opens 15 Oct 7:17 PM, two minutes
 * after the midpoint instant (7:15 PM) but well inside the kaal that closes
 * ~8:24 PM, so only the window test keeps Drik's 15 Oct over the 16th.
 */
export function tithiAtPradoshEnd(
  localDate: Date,
  expectedTithiIndex: number,
  options: PanchangComputationOptions = {}
): number | null {
  return tithiAtNightFraction(localDate, expectedTithiIndex, options, 0.2);
}

/**
 * The tithi running at this civil day's nishita — the eighth of the night's
 * fifteen muhurtas, whose midpoint is the midpoint of sunset and the NEXT
 * sunrise. Maha Shivaratri and the monthly Masik Shivaratri are fixed by the
 * midnight puja: Maha Shivaratri 2026's chaturdashi runs 15 Feb 5:04 PM →
 * 16 Feb 5:34 PM, so udaya said 16 Feb while Drik's nishita puja is the night
 * of 15 Feb. The instant is still inside the civil day's "night", which the
 * almanac names by the preceding sunrise's date.
 *
 * Same gate: nishita is at most ~19 h after sunrise, under the shortest tithi.
 */
export function tithiAtNishita(
  localDate: Date,
  expectedTithiIndex: number,
  options: PanchangComputationOptions = {}
): number | null {
  return tithiAtNightFraction(localDate, expectedTithiIndex, options, 0.5);
}

/**
 * The tithi running at `fraction` of this civil day's daylight (0 = sunrise,
 * 1 = sunset). Backs the two "last covering day" conventions:
 *
 * - `sunset-last` (1 — sunset, the close of the sayankal the avatara is worshipped
 *   in): Narasimha Jayanti is the later day whose sunset chaturdashi covers.
 *   Drik: 21 May 2024 (chaturdashi ends 22 May 6:47 PM, before that sunset),
 *   11 May 2025 (10 May 5:30 PM → 11 May 8:02 PM covers both sunsets; the later
 *   is kept), 30 Apr 2026, 18 May 2027 (opens 18 May 4:05 PM).
 * - `purvahna` (0.2 — the end of the day's third muhurta): Akshaya Tritiya is
 *   the sunrise day only when tritiya lasts three muhurtas past sunrise — 9 May
 *   2027 (tritiya to 9:03 AM) — and otherwise the day before, on which it
 *   opened: 19 Apr 2026 (tritiya 19 Apr 10:49 AM → 20 Apr 7:27 AM).
 *
 * Also `sunset` (1, FIRST covering day): Skanda Sashti is kept on the day
 * shashthi is already running at sunset — Drik 2026: 22 Feb (opens 11:11 AM),
 * 19 Jun (5:01 PM), 17 Aug (5:01 PM), each a day before the sunrise shashthi.
 *
 * Same gate as the other instants: any daylight instant can only carry the
 * sunrise tithi or its successor.
 */
export function tithiAtDayFraction(
  localDate: Date,
  expectedTithiIndex: number,
  options: PanchangComputationOptions,
  fraction: number
): number | null {
  const sunriseTithi = computeTithiAndMonth(localDate, options).tithiIndex;
  if (sunriseTithi !== expectedTithiIndex && (sunriseTithi + 1) % 30 !== expectedTithiIndex) return null;
  const sunrise = sunriseFor(localDate, options.location, options.civilTimeZone);
  const sunset = sunsetFor(localDate, options.location, options.civilTimeZone);
  const instant = new Date(sunrise.getTime() + fraction * (sunset.getTime() - sunrise.getTime()));
  const year = instant.getFullYear();
  return computeTithiIndex(getSiderealSunLng(instant, year), getSiderealMoonLng(instant, year));
}

/** A civil day's aparahna span and how the tithis running in it share it. */
export type AparahnaSplit = {
  start: Date;
  end: Date;
  /** The tithi at the span's start. */
  first: number;
  /** The tithi that takes over inside the span, or null when `first` covers it all. */
  second: number | null;
  /** When `second` begins — null with it. */
  boundary: Date | null;
};

/**
 * The aparahna SPAN — the fourth of daylight's five equal parts, sunrise +
 * [0.6, 0.8] × daylength — and the tithis that occupy it. Shraddha is assigned
 * by how much of this span a tithi covers, not by one instant inside it: Drik's
 * Pitru Paksha 2026 puts Chaturthi AND Panchami on 30 Sep, where Panchami opens
 * at 2:55 PM inside the span and has closed before 1 Oct's span begins; the
 * midpoint reading (`tithiAtAparahna`) misses Panchami there entirely.
 *
 * A tithi lasts at least ~20 h and the span ~2–3 h, so at most one boundary
 * falls inside it. That boundary is bisected to the second.
 */
export function aparahnaSplitForDate(
  localDate: Date,
  options: PanchangComputationOptions = {}
): AparahnaSplit {
  const sunrise = sunriseFor(localDate, options.location, options.civilTimeZone);
  const sunset = sunsetFor(localDate, options.location, options.civilTimeZone);
  const length = sunset.getTime() - sunrise.getTime();
  const start = new Date(sunrise.getTime() + 0.6 * length);
  const end = new Date(sunrise.getTime() + 0.8 * length);
  const tithiAt = (ms: number): number => {
    const instant = new Date(ms);
    const year = instant.getFullYear();
    return computeTithiIndex(getSiderealSunLng(instant, year), getSiderealMoonLng(instant, year));
  };
  const first = tithiAt(start.getTime());
  const last = tithiAt(end.getTime());
  if (first === last) return { start, end, first, second: null, boundary: null };
  let lo = start.getTime();
  let hi = end.getTime();
  while (hi - lo > 1000) {
    const mid = (lo + hi) / 2;
    if (tithiAt(mid) === first) lo = mid;
    else hi = mid;
  }
  return { start, end, first, second: last, boundary: new Date(hi) };
}

/**
 * The FRACTION (0–1) of this day's aparahna span that `tithiIndex` covers.
 * Shraddha and the aparahna-vyapini observances pick the day the tithi covers
 * MORE of — Dharma Sindhu: "the day on which it is more in aparahna"; on equal
 * cover the later day (a tithi that covers both spans whole is a lengthening
 * one, taken on its second day). A fraction, not minutes, so the season's
 * shortening day can never decide a tie.
 *
 * Gated like the instant solvers: the span can only hold the sunrise tithi or
 * its successor, so any other index answers 0 with no sunset solve.
 */
export function aparahnaCover(localDate: Date, tithiIndex: number, options: PanchangComputationOptions = {}): number {
  const sunriseTithi = computeTithiAndMonth(localDate, options).tithiIndex;
  if (sunriseTithi !== tithiIndex && (sunriseTithi + 1) % 30 !== tithiIndex) return 0;
  const split = aparahnaSplitForDate(localDate, options);
  const length = split.end.getTime() - split.start.getTime();
  if (split.second === null || !split.boundary) return split.first === tithiIndex ? 1 : 0;
  if (split.first === tithiIndex) return (split.boundary.getTime() - split.start.getTime()) / length;
  if (split.second === tithiIndex) return (split.end.getTime() - split.boundary.getTime()) / length;
  return 0;
}

function tithiAtNightFraction(
  localDate: Date,
  expectedTithiIndex: number,
  options: PanchangComputationOptions,
  fraction: number
): number | null {
  const sunriseTithi = computeTithiAndMonth(localDate, options).tithiIndex;
  if (sunriseTithi !== expectedTithiIndex && (sunriseTithi + 1) % 30 !== expectedTithiIndex) return null;
  const sunset = sunsetFor(localDate, options.location, options.civilTimeZone);
  const nextDay = new Date(localDate.getFullYear(), localDate.getMonth(), localDate.getDate() + 1);
  const nextSunrise = sunriseFor(nextDay, options.location, options.civilTimeZone);
  const instant = new Date(sunset.getTime() + fraction * (nextSunrise.getTime() - sunset.getTime()));
  const year = instant.getFullYear();
  return computeTithiIndex(getSiderealSunLng(instant, year), getSiderealMoonLng(instant, year));
}

/**
 * The tithi running at this civil day's moonrise — what a chandrodaya-vyapini
 * vrat (Sankashti Chaturthi, Karwa Chauth) is fixed by, since its defining act
 * is the moon sighting and the arghya that ends the fast.
 *
 * `expectedTithiIndex` is a REQUIRED gate, not a filter: solving moonrise is a
 * rise/set root-find, far dearer than the sunrise-tithi lookup, and a year scan
 * would otherwise pay it 365 times per rule. A day's moonrise always falls after
 * its sunrise and before the next one, so the tithi there can only be the sunrise
 * tithi or its successor (a tithi runs ~20–26 h — never short enough for a third
 * to start in the ~14 h from sunrise to moonrise). When neither of those is the
 * caller's target, the answer is known WITHOUT the solve, and `null` says so.
 *
 * Returns null when the target cannot be running (the gate above), and when the
 * moon does not rise on this civil day at all (a legitimate almanac answer near
 * amavasya, where moonrise slips past midnight).
 */
export function tithiAtMoonrise(
  localDate: Date,
  expectedTithiIndex: number,
  options: PanchangComputationOptions = {}
): number | null {
  const sunriseTithi = computeTithiAndMonth(localDate, options).tithiIndex;
  if (sunriseTithi !== expectedTithiIndex && (sunriseTithi + 1) % 30 !== expectedTithiIndex) return null;
  const moonrise = moonriseFor(localDate, options.location, options.civilTimeZone);
  if (!moonrise) return null;
  const year = instantYear(moonrise, options.civilTimeZone);
  return computeTithiIndex(getSiderealSunLng(moonrise, year), getSiderealMoonLng(moonrise, year));
}

// Sunrise nakshatra + sidereal solar month, memoised together: every rule that
// needs one needs the other (a nakshatra observance is always qualified by the
// solar month it falls in), and both read the same already-cached sunrise.
const sunriseSkyCache = new Map<string, { nakshatraIndex: number; solarMonth: number }>();

/**
 * The nakshatra running at this civil day's sunrise (0 = Ashwini … 26 = Revati)
 * and the sidereal solar month the Sun stands in (0 = Mesha … 11 = Meena).
 *
 * The solar month is simply the Sun's sidereal longitude floor-divided by 30 —
 * the SAME quantity `SANKRANTI_RULES` resolve as ingress instants, read as a
 * state rather than an event. It is what the Tamil and Malayalam calendars count
 * their months by (Karthigai = Vrischika, Thai = Makara, Karkidakam = Karka), so
 * a "nakshatra N in solar month M" observance needs no second month engine.
 *
 * Both are taken at sunrise for the same reason every tithi rule is: the vedic
 * civil day begins there, and the sunrise-prevailing anga is what published
 * almanacs name the day by.
 */
function sunriseSkyFor(
  localDate: Date,
  options: PanchangComputationOptions = {}
): { nakshatraIndex: number; solarMonth: number } {
  const cacheKey = `${locationKey(options.location)}:${options.civilTimeZone ?? 'local'}:${getLocalDateKey(localDate)}`;
  const cached = sunriseSkyCache.get(cacheKey);
  if (cached) return cached;

  const year = localDate.getFullYear();
  const sunrise = sunriseFor(localDate, options.location, options.civilTimeZone);
  const sunLng = getSiderealSunLng(sunrise, year);
  const result = {
    nakshatraIndex: computeNakshatraIndex(getSiderealMoonLng(sunrise, year)),
    solarMonth: Math.floor(sunLng / 30) % 12,
  };
  sunriseSkyCache.set(cacheKey, result);
  return result;
}

export function nakshatraAtSunrise(localDate: Date, options: PanchangComputationOptions = {}): number {
  return sunriseSkyFor(localDate, options).nakshatraIndex;
}

export function solarMonthAtSunrise(localDate: Date, options: PanchangComputationOptions = {}): number {
  return sunriseSkyFor(localDate, options).solarMonth;
}

export function computePanchangForDate(localDate: Date, options: PanchangComputationOptions = {}): PanchangData {
  return runSynchronously(computePanchangForDateSteps(localDate, options));
}

/** Same solve, with cancellation/yield points inside the numerical searches. */
export function* computePanchangForDateSteps(localDate: Date, options: PanchangComputationOptions = {}): Generator<void, PanchangData, void> {
  const calendarSystem = options.calendarSystem ?? 'purnimant';
  const observer = observerFor(options.location ?? UJJAIN_GEO);
  const year = localDate.getFullYear();
  const sunrise = sunriseFor(localDate, options.location, options.civilTimeZone);
  yield;

  const sunLng = getSiderealSunLng(sunrise, year);
  const moonLng = getSiderealMoonLng(sunrise, year);

  const tithiIndex = computeTithiIndex(sunLng, moonLng);
  const nakshatraIndex = computeNakshatraIndex(moonLng);
  const yogaIndex = computeYogaIndex(sunLng, moonLng);
  const karanaIndex = computeKaranaIndex(tithiIndex, sunLng, moonLng);
  const varaIndex = new Date(Date.UTC(year, localDate.getMonth(), localDate.getDate())).getUTCDay();

  const paksha: Paksha = tithiIndex < 15 ? 'shukla' : 'krishna';

  const tithiEndTime = yield* bisectTithiEnd(sunrise, tithiIndex, options.civilTimeZone);
  const nakshatraEndTime = yield* bisectNakshatraEnd(sunrise, nakshatraIndex, options.civilTimeZone);
  // Phase 2 (TRD-16/P2 §4.2): the karana's end, solved like the tithi's. This
  // is what lets Bhadra be an interval instead of a whole-day flag, and it
  // surfaces on the Panchang tab / Muhurat card automatically (elementLine
  // prints endTime whenever it is non-null — TRD §1.2 blast radius).
  const karanaAbsolute = karanaAbsoluteAt(sunLng, moonLng);
  const karanaEndTime = yield* bisectKaranaEnd(sunrise, karanaAbsolute, options.civilTimeZone);

  // Late-onset Vishti (PRD-16/P3 §0.3): a Bhadra whose karana BEGINS during
  // the day was invisible while only the sunrise karana was read — a finder
  // quoting minute-grade windows must not miss an afternoon Bhadra. A karana
  // lasts ~10–13.4 h, so at most one boundary falls inside daylight: checking
  // the slot after the sunrise karana suffices for the daytime windows the
  // finder offers. One extra bisection on ~13% of days.
  let lateVishti: PanchangData['lateVishti'] = null;
  if (karanaIndex !== 6 && karanaNameIndexFor((karanaAbsolute + 1) % 60) === 6 && karanaEndTime) {
    const lateEnd = yield* bisectKaranaEnd(karanaEndTime, (karanaAbsolute + 1) % 60, options.civilTimeZone);
    if (lateEnd) lateVishti = { start: karanaEndTime, end: lateEnd };
  }

  // Kshaya detection: a tithi or nakshatra can begin after this sunrise and end
  // before the next, touching neither — it is then the sunrise-anga of no civil
  // date (e.g. Ekadashi on 10 Jul 2026). Between consecutive sunrises the index
  // advances by 1 (normal), 0 (vriddhi — spans two sunrises), or 2 (kshaya), so a
  // +2 jump pins the skipped anga. Tomorrow's sunrise comes from the shared memo
  // and the two ephemeris reads are cheap; the end-time bisections run only on
  // actual kshaya days (a handful per year).
  const nextSunrise = sunriseFor(
    new Date(localDate.getFullYear(), localDate.getMonth(), localDate.getDate() + 1),
    options.location,
    options.civilTimeZone
  );
  const nextYear = instantYear(nextSunrise, options.civilTimeZone);
  const nextSunLng = getSiderealSunLng(nextSunrise, nextYear);
  const nextMoonLng = getSiderealMoonLng(nextSunrise, nextYear);

  let kshayaTithi: PanchangData['kshayaTithi'] = null;
  if ((tithiIndex + 2) % 30 === computeTithiIndex(nextSunLng, nextMoonLng) && tithiEndTime) {
    const kshayaIndex = (tithiIndex + 1) % 30;
    kshayaTithi = {
      index: kshayaIndex,
      paksha: kshayaIndex < 15 ? 'shukla' : 'krishna',
      nameHi: TITHI_NAMES_HI[kshayaIndex],
      nameEn: TITHI_NAMES_EN[kshayaIndex],
      endTime: yield* bisectTithiEnd(tithiEndTime, kshayaIndex, options.civilTimeZone),
    };
  }

  let kshayaNakshatra: PanchangData['kshayaNakshatra'] = null;
  if ((nakshatraIndex + 2) % 27 === computeNakshatraIndex(nextMoonLng) && nakshatraEndTime) {
    const kshayaIndex = (nakshatraIndex + 1) % 27;
    kshayaNakshatra = {
      index: kshayaIndex,
      nameHi: NAKSHATRA_NAMES_HI[kshayaIndex],
      nameEn: NAKSHATRA_NAMES_EN[kshayaIndex],
      endTime: yield* bisectNakshatraEnd(nakshatraEndTime, kshayaIndex, options.civilTimeZone),
    };
  }

  // The Moon's rashi (चन्द्र राशि) at sunrise — what चन्द्र वास reads. Its end
  // is solved only when the next sunrise finds the Moon in another sign.
  const moonRashiIndex = Math.floor(moonLng / 30) % 12;
  const sunRashiIndex = Math.floor(sunLng / 30) % 12;
  const moonRashiEndTime = Math.floor(nextMoonLng / 30) % 12 !== moonRashiIndex
    ? yield* bisectMoonRashiEnd(sunrise, moonRashiIndex, options.civilTimeZone)
    : null;

  yield;
  const sunset = sunsetFor(localDate, options.location, options.civilTimeZone);
  yield;
  const moonrise = moonriseFor(localDate, options.location, options.civilTimeZone);

  yield;
  const brahmaMuhurtaEnd = new Date(sunrise.getTime() - 48 * 60 * 1000);
  const brahmaMuhurtaStart = new Date(sunrise.getTime() - 96 * 60 * 1000);

  const { index: lunarMonthIndex, isAdhik } = yield* lunarMonthForSystem(sunrise, calendarSystem, options.civilTimeZone);
  const vikramSamvat = yield* vikramSamvatFor(sunrise, options.civilTimeZone);

  return {
    date: localDate,
    calendarSystem,
    vara: {
      index: varaIndex,
      nameHi: VARA_NAMES_HI[varaIndex],
      nameEn: VARA_NAMES_EN[varaIndex],
    },
    tithi: {
      index: tithiIndex,
      paksha,
      nameHi: TITHI_NAMES_HI[tithiIndex],
      nameEn: TITHI_NAMES_EN[tithiIndex],
      endTime: tithiEndTime,
    },
    kshayaTithi,
    nakshatra: {
      index: nakshatraIndex,
      nameHi: NAKSHATRA_NAMES_HI[nakshatraIndex],
      nameEn: NAKSHATRA_NAMES_EN[nakshatraIndex],
      endTime: nakshatraEndTime,
    },
    kshayaNakshatra,
    yoga: {
      index: yogaIndex,
      nameHi: YOGA_NAMES_HI[yogaIndex],
      nameEn: YOGA_NAMES_EN[yogaIndex],
      endTime: null,
    },
    karana: {
      index: karanaIndex,
      nameHi: KARANA_NAMES_HI[karanaIndex],
      nameEn: KARANA_NAMES_EN[karanaIndex],
      endTime: karanaEndTime,
    },
    lateVishti,
    moonRashi: {
      index: moonRashiIndex,
      nameHi: RASHI_NAMES_HI[moonRashiIndex],
      nameEn: RASHI_NAMES_EN[moonRashiIndex],
      endTime: moonRashiEndTime,
    },
    // The Sun's sidereal rashi (सूर्य राशि) at sunrise — the solar month, read by
    // the day panel's सूर्य card. The Sun changes sign roughly once a month, so
    // its intra-day change is never shown; endTime stays null.
    sunRashi: {
      index: sunRashiIndex,
      nameHi: RASHI_NAMES_HI[sunRashiIndex],
      nameEn: RASHI_NAMES_EN[sunRashiIndex],
      endTime: null,
    },
    sunrise,
    sunset,
    moonrise,
    brahmaMuhurta: { start: brahmaMuhurtaStart, end: brahmaMuhurtaEnd },
    vikramSamvat,
    lunarMonth: {
      index: lunarMonthIndex + 1,
      nameHi: LUNAR_MONTH_NAMES_HI[lunarMonthIndex],
      nameEn: LUNAR_MONTH_NAMES_EN[lunarMonthIndex],
      isAdhik,
    },
  };
}
