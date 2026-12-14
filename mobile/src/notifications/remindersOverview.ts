/**
 * The read-only reminders overview (design.md §38.1).
 *
 * Reminder Settings shows every reminder family with its state and next time.
 * This module only READS: it groups the notifications the OS already holds by
 * the identifier prefix each family owns. It never schedules, cancels or plans
 * anything — the schedulers and planners are untouched.
 *
 * Pure: no React, no native module, no storage.
 */
import { JAPAM_ALARM_IDENTIFIER_PREFIX } from './japamAlarms';

export type ReminderFamilyId = 'japam' | 'routine' | 'sankalp' | 'vrat' | 'muhurat' | 'pitru' | 'janma';

export type ReminderFamily = {
  id: ReminderFamilyId;
  hi: string; en: string; gu: string; kn: string; mr: string; te: string;
  /** Identifier prefixes this family's pending notifications carry. */
  prefixes: readonly string[];
  /** Where the family is managed. */
  target:
    | { stack: 'more'; screen: 'JapamAlarms' | 'PitruSmaranList' | 'JanmaTithiList' }
    | { stack: 'home'; screen: 'RoutineToday' | 'SadhanaPrograms' }
    | { stack: 'panchang'; screen: 'MyVrat' | 'MuhuratFinder' };
};

// Prefix literals mirror each family's own `*_NOTIF_PREFIX` constant; the test
// pins them against those constants, so this module stays free of the planners'
// imports (festival tables, verse pools) and a renamed prefix fails loudly.
export const REMINDER_FAMILIES: readonly ReminderFamily[] = [
  { id: 'japam', hi: 'जप अलार्म', en: 'Japam alarms', gu: 'જપ અલાર્મ', kn: 'ಜಪ ಅಲಾರಂ', mr: 'जप अलार्म', te: 'జప అలారాలు', prefixes: [JAPAM_ALARM_IDENTIFIER_PREFIX], target: { stack: 'more', screen: 'JapamAlarms' } },
  { id: 'routine', hi: 'नित्य साधना', en: 'Daily routine', gu: 'નિત્ય સાધના', kn: 'ನಿತ್ಯ ಸಾಧನೆ', mr: 'नित्य साधना', te: 'నిత్య సాధన', prefixes: ['routine-reminder'], target: { stack: 'home', screen: 'RoutineToday' } },
  { id: 'sankalp', hi: 'संकल्प', en: 'Sankalp programs', gu: 'સંકલ્પ', kn: 'ಸಂಕಲ್ಪ', mr: 'संकल्प', te: 'సంకల్పం', prefixes: ['sadhana-reminder'], target: { stack: 'home', screen: 'SadhanaPrograms' } },
  { id: 'vrat', hi: 'व्रत स्मरण', en: 'Vrat reminders', gu: 'વ્રત સ્મરણ', kn: 'ವ್ರತ ಸ್ಮರಣೆ', mr: 'व्रत स्मरणपत्रे', te: 'వ్రత రిమైండర్‌లు', prefixes: ['vrat-reminder'], target: { stack: 'panchang', screen: 'MyVrat' } },
  { id: 'muhurat', hi: 'मुहूर्त स्मरण', en: 'Muhurat reminders', gu: 'મુહૂર્ત સ્મરણ', kn: 'ಮುಹೂರ್ತ ಸ್ಮರಣೆ', mr: 'मुहूर्त स्मरणपत्रे', te: 'ముహూర్త రిమైండర్‌లు', prefixes: ['muhurat-reminder'], target: { stack: 'panchang', screen: 'MuhuratFinder' } },
  { id: 'pitru', hi: 'पितृ स्मरण', en: 'Pitru Smaran', gu: 'પિતૃ સ્મરણ', kn: 'ಪಿತೃ ಸ್ಮರಣೆ', mr: 'पितृ स्मरण', te: 'పితృ స్మరణ', prefixes: ['pitru-smaran-reminder', 'pitru-paksha-reminder'], target: { stack: 'more', screen: 'PitruSmaranList' } },
  { id: 'janma', hi: 'जन्म तिथि', en: 'Janma tithi', gu: 'જન્મ તિથિ', kn: 'ಜನ್ಮ ತಿಥಿ', mr: 'जन्म तिथी', te: 'జన్మ తిథి', prefixes: ['janma-tithi-reminder'], target: { stack: 'more', screen: 'JanmaTithiList' } },
];

export type FamilySummary = { count: number; nextAt: number | null };
export type RemindersSummary = Record<ReminderFamilyId, FamilySummary>;

export const EMPTY_REMINDERS_SUMMARY: RemindersSummary = {
  japam: { count: 0, nextAt: null }, routine: { count: 0, nextAt: null }, sankalp: { count: 0, nextAt: null },
  vrat: { count: 0, nextAt: null }, muhurat: { count: 0, nextAt: null }, pitru: { count: 0, nextAt: null },
  janma: { count: 0, nextAt: null },
};

type PendingLike = { identifier?: unknown; trigger?: unknown };

/**
 * When a pending notification will fire, in epoch ms, or null when the trigger
 * is a shape this reader does not know. Tolerant on purpose: Android reports
 * `{ type: 'date', value }`, iOS a calendar trigger with `dateComponents`, and
 * an unknown shape must only cost the "next time" line, never the row.
 */
export function pendingFireTime(trigger: unknown, now: number): number | null {
  if (!trigger || typeof trigger !== 'object') return null;
  const t = trigger as Record<string, unknown>;
  const direct = t.value ?? t.date ?? t.timestamp;
  if (typeof direct === 'number' && Number.isFinite(direct)) return direct;
  if (direct instanceof Date && Number.isFinite(direct.getTime())) return direct.getTime();
  if (typeof direct === 'string') {
    const parsed = Date.parse(direct);
    if (Number.isFinite(parsed)) return parsed;
  }
  const c = t.dateComponents;
  if (c && typeof c === 'object') {
    const d = c as Record<string, unknown>;
    const num = (key: string) => (typeof d[key] === 'number' && Number.isFinite(d[key] as number) ? (d[key] as number) : null);
    const year = num('year'); const month = num('month'); const day = num('day');
    if (year !== null && month !== null && day !== null) {
      const at = new Date(year, month - 1, day, num('hour') ?? 0, num('minute') ?? 0, num('second') ?? 0).getTime();
      return Number.isFinite(at) ? at : null;
    }
  }
  if (typeof t.seconds === 'number' && Number.isFinite(t.seconds) && t.repeats !== true) return now + t.seconds * 1000;
  return null;
}

/**
 * Count and earliest future fire per family. One pass over the pending list
 * (the OS caps it — 64 on iOS), so the work is bounded.
 */
export function summarizePendingReminders(pending: readonly PendingLike[], now: number): RemindersSummary {
  const summary: RemindersSummary = JSON.parse(JSON.stringify(EMPTY_REMINDERS_SUMMARY));
  for (const request of pending) {
    if (!request || typeof request.identifier !== 'string') continue;
    const family = REMINDER_FAMILIES.find((f) => f.prefixes.some((prefix) => (request.identifier as string).startsWith(prefix)));
    if (!family) continue;
    const row = summary[family.id];
    row.count += 1;
    const at = pendingFireTime(request.trigger, now);
    if (at !== null && at >= now && (row.nextAt === null || at < row.nextAt)) row.nextAt = at;
  }
  return summary;
}
