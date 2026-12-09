import type { Lang } from '@/data/gita/language';
import { transliterateDevanagari } from '@/utils/transliterate';
import type { CalendarSystem } from '@/panchang/types';

export const WIDGET_SCHEMA_VERSION = 1 as const;
export const WIDGET_TIME_ZONE = 'Asia/Kolkata' as const;
export const WIDGET_PAYLOAD_KEY = 'vedansh_widget_payload_v1';

/**
 * Languages the native widget payload (schema v1) carries. The native readers
 * (WidgetPayloadContract.kt/.swift) validate exactly these four keys and reject any
 * other `locale`, so the app's newer reading languages map onto them via
 * {@link widgetLocale} rather than changing the native contract (which needs a
 * native build). Marathi is Devanagari → Hindi payload; Telugu falls back to Hindi
 * until a native widget release adds Telugu.
 */
export type WidgetLang = 'hi' | 'en' | 'gu' | 'kn';

export function widgetLocale(lang: Lang): WidgetLang {
  return lang === 'mr' || lang === 'te' ? 'hi' : lang;
}

export type WidgetLocalizedText = Record<WidgetLang, string>;

/**
 * In-app reads of widget payload text (gallery facsimile, nudges) follow the app's
 * reading language: Marathi shows the Hindi value, Telugu re-scripts it.
 */
export function widgetText(value: WidgetLocalizedText, lang: Lang): string {
  if (lang === 'mr') return value.hi;
  if (lang === 'te') return transliterateDevanagari(value.hi, 'te');
  return value[lang];
}

/** {@link widgetLines} for an optional payload day (no snapshot → no lines). */
export function widgetLinesOrEmpty(value: Record<WidgetLang, string[]> | undefined, lang: Lang): string[] {
  return value ? widgetLines(value, lang) : [];
}

export function widgetLines(value: Record<WidgetLang, string[]>, lang: Lang): string[] {
  if (lang === 'mr') return value.hi;
  if (lang === 'te') return value.hi.map((line) => transliterateDevanagari(line, 'te'));
  return value[lang];
}

export type VerseWidgetDay = {
  dateKey: string;
  sourceId: string;
  artKey?: string;
  chapter?: number;
  verseIndex: number;
  lines: Record<WidgetLang, string[]>;
  excerpt: Record<WidgetLang, string>;
  source: Record<WidgetLang, string>;
  accessibilityLabel: Record<WidgetLang, string>;
  deepLink: string;
};

/**
 * One link of the day's tithi chain (`panchang/prevailingTithi.ts`), in order,
 * link 0 always the sunrise (udaya-vyapini) tithi that `tithi` above names.
 *
 * A tithi runs ~20–27 h, so it almost always hands over MID-DAY, not at
 * midnight. Without this chain a widget could only draw the sunrise tithi for
 * the whole civil day, which is why the placed Panchang widget still read
 * षष्ठी while the app's own glance had moved to सप्तमी (Sept 2026). Native
 * readers pick the link running at draw time and schedule their next refresh
 * ON `endsAt`, so the widget turns over at the handover the app turns over at.
 */
export type PanchangWidgetTithi = {
  /** Bare tithi name — no paksha prefix, matching the Home glance kicker. */
  name: WidgetLocalizedText;
  /**
   * The instant this link stops running. Omitted on the LAST link only, and
   * only when this day's solve does not know its end (the successor's end
   * belongs to tomorrow's solve — never a guess, exactly as `prevailingTithi`
   * returns a null `endTime` there).
   */
  endsAt?: string;
  /** Rendered "तक 15:24" / "till 15:24" line. Present exactly when `endsAt` is. */
  till?: WidgetLocalizedText;
};

export type PanchangWidgetDay = {
  dateKey: string;
  representedDate: WidgetLocalizedText;
  tithi: WidgetLocalizedText;
  /**
   * Optional for OTA safety: a JS build that writes it stays readable by a
   * store binary that predates it (native readers fall back to `tithi`), and a
   * newer native reader still decodes a payload written before it existed.
   */
  tithiSegments?: PanchangWidgetTithi[];
  /** The previous sunrise's chain can end after civil midnight, before this sunrise. */
  beforeSunriseTithi?: Required<PanchangWidgetTithi>;
  vrat?: WidgetLocalizedText;
  /** Solved city sunrise/sunset instants; optional together for old binaries. */
  sunriseAt?: string;
  sunsetAt?: string;
  sunrise: WidgetLocalizedText;
  rahuKaal: WidgetLocalizedText;
  abhijit?: WidgetLocalizedText;
  deepLink: string;
};

export type WidgetPayloadV1 = {
  schemaVersion: typeof WIDGET_SCHEMA_VERSION;
  generatedAt: string;
  writerAppVersion: string;
  locale: WidgetLang;
  panchang: {
    timeZone: typeof WIDGET_TIME_ZONE;
    cityId: string;
    cityLabel: WidgetLocalizedText;
    calendarSystem: CalendarSystem;
    validThrough: string;
    days: PanchangWidgetDay[];
  };
  verses: {
    /** Device IANA zone: the devotional verse rolls over with the user. */
    timeZone: string;
    validThrough: string;
    days: VerseWidgetDay[];
  };
  japam: {
    dateKey: string;
    /** Device IANA zone, matching UserActivity's device-local date keys. */
    timeZone: string;
    totalBeads: number;
    totalRounds: number;
    japaStreak: number;
    lastUsedMantraId?: string;
    deepLink: string;
  };
};

export type WidgetPayloadState =
  | { kind: 'ready'; payload: WidgetPayloadV1 }
  | { kind: 'missing' | 'corrupt' | 'incompatible' | 'expired' };

export const WIDGET_LANGS: readonly WidgetLang[] = ['hi', 'en', 'gu', 'kn'];
const LANGS = WIDGET_LANGS;

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isLocalized(value: unknown): value is WidgetLocalizedText {
  return isRecord(value) && LANGS.every((lang) => typeof value[lang] === 'string');
}

function isIso(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value) && Number.isFinite(Date.parse(value));
}

function isDateKey(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function exactWidgetLink(raw: unknown, path: string, expectedQuery: Record<string, string>): boolean {
  if (typeof raw !== 'string') return false;
  try {
    const url = new URL(raw);
    if (url.protocol !== 'vedansh:' || url.hostname !== 'widget' || url.pathname !== path || url.hash) return false;
    const entries = Array.from(url.searchParams.entries());
    return entries.length === Object.keys(expectedQuery).length &&
      entries.every(([key, value]) => expectedQuery[key] === value) &&
      new Set(entries.map(([key]) => key)).size === entries.length;
  } catch { return false; }
}

export function isValidIanaTimeZone(value: unknown): value is string {
  if (typeof value !== 'string' || !value.includes('/')) return value === 'UTC';
  try { new Intl.DateTimeFormat('en', { timeZone: value }).format(0); return true; } catch { return false; }
}

export function widgetDateKey(date: Date, timeZone: string): string {
  if (!isValidIanaTimeZone(timeZone)) throw new Error(`Invalid widget IANA time zone: ${timeZone}`);
  const parts = new Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date);
  const value = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${value.year}-${value.month}-${value.day}`;
}

function isVerseDay(value: unknown): value is VerseWidgetDay {
  if (!isRecord(value) || (value.artKey !== undefined && (typeof value.artKey !== 'string' || !/^[a-z]{1,32}$/.test(value.artKey))) || !isDateKey(value.dateKey) || typeof value.sourceId !== 'string' || value.sourceId.length === 0) return false;
  if (!Number.isInteger(value.verseIndex) || (value.verseIndex as number) < 0 ||
      (value.chapter !== undefined && (!Number.isInteger(value.chapter) || (value.chapter as number) < 1)) || !isRecord(value.lines)) return false;
  const lines = value.lines;
  if (!LANGS.every((lang) => Array.isArray(lines[lang]) && (lines[lang] as unknown[]).length > 0 && (lines[lang] as unknown[]).every((line) => typeof line === 'string' && line.length > 0))) return false;
  const expectedQuery = { sourceId: value.sourceId, verseIndex: String(value.verseIndex), ...(value.chapter === undefined ? {} : { chapter: String(value.chapter) }) };
  return isLocalized(value.excerpt) && isLocalized(value.source) && isLocalized(value.accessibilityLabel) &&
    exactWidgetLink(value.deepLink, '/verse', expectedQuery);
}

/**
 * Ordered, single-ended, and anchored to the day's sunrise tithi — the three
 * properties a native reader relies on to answer "which link is running now?"
 * by a single forward scan. An unterminated MIDDLE link would make that scan
 * stop early on every later instant, so it fails the whole payload closed.
 */
function isTithiSegments(value: unknown, sunriseTithi: WidgetLocalizedText): value is PanchangWidgetTithi[] {
  if (!Array.isArray(value) || value.length === 0) return false;
  let previous = Number.NEGATIVE_INFINITY;
  for (let index = 0; index < value.length; index += 1) {
    const segment: unknown = value[index];
    if (!isRecord(segment) || !isLocalized(segment.name)) return false;
    if (segment.endsAt === undefined) {
      if (index !== value.length - 1 || segment.till !== undefined) return false;
      continue;
    }
    if (!isIso(segment.endsAt) || !isLocalized(segment.till)) return false;
    const ends = Date.parse(segment.endsAt);
    if (!(ends > previous)) return false;
    previous = ends;
  }
  const first = value[0] as PanchangWidgetTithi;
  return LANGS.every((lang) => first.name[lang] === sunriseTithi[lang]);
}

function isSolarWindow(value: Record<string, unknown>): boolean {
  if (value.sunriseAt === undefined && value.sunsetAt === undefined) return true;
  return isIso(value.sunriseAt) && isIso(value.sunsetAt) &&
    Date.parse(value.sunriseAt) < Date.parse(value.sunsetAt) &&
    widgetDateKey(new Date(value.sunriseAt), WIDGET_TIME_ZONE) === value.dateKey &&
    widgetDateKey(new Date(value.sunsetAt), WIDGET_TIME_ZONE) === value.dateKey;
}

function isPanchangDay(value: unknown): value is PanchangWidgetDay {
  return isRecord(value) && isDateKey(value.dateKey) && isLocalized(value.representedDate) &&
    isLocalized(value.tithi) && (value.vrat === undefined || isLocalized(value.vrat)) &&
    (value.tithiSegments === undefined || isTithiSegments(value.tithiSegments, value.tithi)) &&
    (value.beforeSunriseTithi === undefined || (
      value.tithiSegments !== undefined && isRecord(value.beforeSunriseTithi) && isLocalized(value.beforeSunriseTithi.name) &&
      isLocalized(value.beforeSunriseTithi.till) && isIso(value.beforeSunriseTithi.endsAt) &&
      isIso(value.sunriseAt) && Date.parse(value.beforeSunriseTithi.endsAt) <= Date.parse(value.sunriseAt) &&
      widgetDateKey(new Date(value.beforeSunriseTithi.endsAt), WIDGET_TIME_ZONE) === value.dateKey
    )) &&
    isSolarWindow(value) && isLocalized(value.sunrise) && isLocalized(value.rahuKaal) &&
    (value.abhijit === undefined || isLocalized(value.abhijit)) && typeof value.deepLink === 'string' &&
    value.deepLink === `vedansh://widget/panchang?date=${value.dateKey}`;
}

function hasUniqueDateKeys(days: { dateKey: string }[]): boolean {
  return new Set(days.map(({ dateKey }) => dateKey)).size === days.length;
}

export function decodeWidgetPayload(value: unknown, nowMs = Date.now()): WidgetPayloadState {
  if (value == null) return { kind: 'missing' };
  let decoded: unknown = value;
  if (typeof value === 'string') {
    try { decoded = JSON.parse(value); } catch { return { kind: 'corrupt' }; }
  }
  if (!isRecord(decoded)) return { kind: 'corrupt' };
  if (decoded.schemaVersion !== WIDGET_SCHEMA_VERSION) return { kind: 'incompatible' };
  if (!isIso(decoded.generatedAt) || typeof decoded.writerAppVersion !== 'string' || decoded.writerAppVersion.length === 0 || !LANGS.includes(decoded.locale as WidgetLang)) return { kind: 'corrupt' };
  const p = decoded.panchang;
  const v = decoded.verses;
  const j = decoded.japam;
  if (!isRecord(p) || p.timeZone !== WIDGET_TIME_ZONE || typeof p.cityId !== 'string' || !isLocalized(p.cityLabel) ||
      (p.calendarSystem !== 'purnimant' && p.calendarSystem !== 'amanta') || !isIso(p.validThrough) ||
      !Array.isArray(p.days) || p.days.length === 0 || !p.days.every(isPanchangDay) || !hasUniqueDateKeys(p.days as PanchangWidgetDay[])) return { kind: 'corrupt' };
  if (!isRecord(v) || !isValidIanaTimeZone(v.timeZone) || !isIso(v.validThrough) ||
      !Array.isArray(v.days) || v.days.length === 0 || !v.days.every(isVerseDay) || !hasUniqueDateKeys(v.days as VerseWidgetDay[])) return { kind: 'corrupt' };
  if (!isRecord(j) || !isValidIanaTimeZone(j.timeZone) || !isDateKey(j.dateKey) ||
      ![j.totalBeads, j.totalRounds, j.japaStreak].every((n) => typeof n === 'number' && Number.isInteger(n) && n >= 0) ||
      (j.lastUsedMantraId !== undefined && (typeof j.lastUsedMantraId !== 'string' || j.lastUsedMantraId.length === 0)) ||
      !exactWidgetLink(j.deepLink, '/japam', j.lastUsedMantraId === undefined ? {} : { mantraId: j.lastUsedMantraId as string })) return { kind: 'corrupt' };
  // `generatedAt` is provenance, not the freshness boundary: a payload is
  // intentionally useful for its complete 14-day window while the app remains
  // unopened. Each dated slice expires at its own validThrough horizon.
  if (Date.parse(p.validThrough) < nowMs || Date.parse(v.validThrough) < nowMs) return { kind: 'expired' };
  return { kind: 'ready', payload: decoded as WidgetPayloadV1 };
}

export function stableWidgetPayloadKey(payload: WidgetPayloadV1): string {
  // Fingerprint the first represented day's CONTENT (not just its dateKey) for
  // both panchang and verse, so an OTA Panchang-engine or verse-corpus fix — same
  // city/date/calendar/version — still busts the dedup cache and rewrites the
  // payload, instead of silently serving stale computed values until the next
  // store release or calendar rollover.
  return [payload.schemaVersion, payload.writerAppVersion, payload.locale, payload.panchang.cityId, payload.panchang.calendarSystem,
    JSON.stringify(payload.panchang.days[0] ?? null),
    JSON.stringify(payload.panchang.days.map(day => day.beforeSunriseTithi)), payload.verses.timeZone, JSON.stringify(payload.verses.days[0] ?? null),
    payload.japam.timeZone, payload.japam.dateKey, payload.japam.totalBeads,
    payload.japam.totalRounds, payload.japam.japaStreak, payload.japam.lastUsedMantraId ?? ''].join('|');
}

