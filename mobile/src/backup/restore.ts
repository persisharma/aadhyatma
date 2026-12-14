import { backupEntryForKey } from './registry';
import { BACKUP_VERSION, type BackupEnvelope, type BackupValue, decodeStoredValue } from './envelope';
import { normalizeReminderPref } from '../notifications/vratPreference';
import { readRoutines, readDone, readCelebration } from '../data/routine/decode';
// Imported names reach React text nodes and Indic script conversion.
// Legacy records may provide only one of the two display names.
function checkRoutines(raw: string) {
  for (const { nameHi, nameEn } of readRoutines(raw)) {
    if (
      (nameHi !== undefined && typeof nameHi !== 'string') ||
      (nameEn !== undefined && typeof nameEn !== 'string') ||
      !(nameHi?.trim() || nameEn?.trim())
    )
      throw new Error('Invalid routine name');
  }
}
const routines = new Map<string, (raw: string) => unknown>([
  ['@vedansh/routines', checkRoutines],
  ['@vedansh/routine-done', readDone],
  ['@vedansh/routine-celebrated', readCelebration],
]);
const passages = '@vedansh/passage-resume-v1';
const progress = '@vedansh/reading-progress';
const bookmarks = '@vedansh/bookmarks';
export function withoutFamily(file: BackupEnvelope, include: boolean): BackupEnvelope {
  return {
    ...file,
    entries: Object.fromEntries(
      Object.entries(file.entries).filter(([k]) => include || backupEntryForKey(k)?.group !== 'family'),
    ),
  };
}
function record(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}
function finiteIndex(n: unknown) {
  return typeof n === 'number' && Number.isSafeInteger(n) && n >= 0;
}
function position(v: unknown) {
  return (
    record(v) &&
    typeof v.sourceId === 'string' &&
    v.sourceId.trim().length > 0 &&
    finiteIndex(v.verseIndex) &&
    (v.chapter === undefined || finiteIndex(v.chapter))
  );
}
export function validateSnapshot(file: BackupEnvelope) {
  if (file.version !== BACKUP_VERSION || !Number.isFinite(Date.parse(file.exportedAt))) return false;
  return Object.entries(file.entries).every(([key, val]) => {
    if (!backupEntryForKey(key) || Object.keys(val).length !== 1) return false;
    const raw = decodeStoredValue(val);
    if (raw.length > 1500000 || /"(?:__proto__|prototype|constructor)"\s*:/.test(raw)) return false;
    const v = 'json' in val ? val.json : val.raw;
    const decode = routines.get(key);
    if (decode) {
      try {
        decode(raw);
        return true;
      } catch {
        return false;
      }
    }
    if (key === bookmarks)
      return (
        Array.isArray(v) &&
        v.every(
          (b) =>
            position(b) &&
            typeof b.id === 'string' &&
            b.id.trim().length > 0 &&
            typeof b.previewHi === 'string' &&
            typeof b.previewEn === 'string' &&
            finiteIndex(b.savedAt),
        )
      );
    if (key === progress)
      return (
        record(v) &&
        Object.entries(v).every(
          ([id, p]) =>
            position(p) &&
            record(p) &&
            finiteIndex(p.updatedAt) &&
            Number.isFinite(new Date(Number(p.updatedAt)).getTime()) &&
            (id === p.sourceId || (p.chapter !== undefined && id === p.sourceId + '::' + p.chapter)),
        )
      );
    if (key === passages)
      return (
        record(v) &&
        Object.entries(v).every(
          ([id, p]) =>
            /^(story|katha):.+/.test(id) &&
            record(p) &&
            typeof p.page === 'string' &&
            p.page.length > 0 &&
            Array.isArray(p.visited) &&
            p.visited.every((x) => typeof x === 'string'),
        )
      );
    if (key === '@vedansh/reading-options-v1')
      return (
        record(v) &&
        [v.script, v.meaning, v.fallback].every(
          (x) => typeof x === 'string' && ['hi', 'en', 'gu', 'kn', 'mr', 'te'].includes(x),
        ) &&
        (v.fallback === 'hi' || v.fallback === 'en')
      );
    if (key === '@vedansh/vrat-reminder-last' || key === '@vedansh/vrat-reminder-default')
      return normalizeReminderPref(v) !== null;
    if (key === '@vedansh/vrat-follows') {
      const seen = new Set<string>();
      return (
        Array.isArray(v) &&
        v.every((item) => {
          if (
            !record(item) ||
            typeof item.ruleId !== 'string' ||
            !item.ruleId.trim() ||
            seen.has(item.ruleId)
          )
            return false;
          seen.add(item.ruleId);
          return item.reminder === undefined || normalizeReminderPref(item.reminder) !== null;
        })
      );
    }
    if (key === '@vedansh/notif-prefs')
      return (
        record(v) &&
        typeof v.dailyVerseEnabled === 'boolean' &&
        (v.festiveRemindersEnabled === undefined || typeof v.festiveRemindersEnabled === 'boolean') &&
        Array.isArray(v.times) &&
        v.times.length <= 4 &&
        v.times.every(
          (q) =>
            record(q) &&
            finiteIndex(q.hour) &&
            Number(q.hour) < 24 &&
            finiteIndex(q.minute) &&
            Number(q.minute) < 60,
        )
      );
    if (key === '@vedansh/language' || key === '@vedansh/regionalLanguage')
      return typeof v === 'string' && ['hi', 'en', 'gu', 'kn', 'mr', 'te'].includes(v);
    if (key === '@vedansh/font-scale') return v === 'M' || v === 'L';
    return v !== null;
  });
}
export type Conflict = { key: string; id: string; phone: string; file: string };
// Never discard unrelated chapters or saved verses. Other stores are selected as a unit.
export function reconcile(phone: BackupEnvelope, file: BackupEnvelope, choices: ReadonlySet<string>) {
  const entries: Record<string, BackupValue> = {};
  const conflicts: Conflict[] = [];
  for (const [key, value] of Object.entries(file.entries)) {
    const old = phone.entries[key];
    if (!old) {
      entries[key] = value;
      continue;
    }
    if (decodeStoredValue(value) === decodeStoredValue(old)) continue;
    if (
      key === bookmarks &&
      'json' in old &&
      'json' in value &&
      Array.isArray(old.json) &&
      Array.isArray(value.json)
    ) {
      const items = new Map([...value.json, ...old.json].map((b) => [b.id, b]));
      if (items.size > old.json.length)
        entries[key] = { json: [...items.values()].sort((a, b) => b.savedAt - a.savedAt) };
    } else if (
      (key === progress || key === passages) &&
      'json' in old &&
      'json' in value &&
      record(old.json) &&
      record(value.json)
    ) {
      const combined = { ...old.json };
      for (const [id, p] of Object.entries(value.json)) {
        const here = combined[id];
        if (record(here) && record(p)) {
          if (key === passages && Array.isArray(here.visited) && Array.isArray(p.visited)) {
            if (here.page !== p.page) {
              conflicts.push({ key, id, phone: String(here.page), file: String(p.page) });
            }
            const selected = choices.has(id) ? p : here;
            combined[id] = { ...selected, visited: [...new Set([...here.visited, ...p.visited])] };
            continue;
          }
          if (here.verseIndex === p.verseIndex) continue;
          conflicts.push({
            key,
            id,
            phone: String(Number(here.verseIndex) + 1),
            file: String(Number(p.verseIndex) + 1),
          });
          if (!choices.has(id)) continue;
        }
        combined[id] = p;
      }
      if (JSON.stringify(combined) !== JSON.stringify(old.json)) entries[key] = { json: combined };
    } else {
      conflicts.push({ key, id: key, phone: '', file: '' });
      if (choices.has(key)) entries[key] = value;
    }
  }
  return { conflicts, merged: { ...file, entries } };
}
