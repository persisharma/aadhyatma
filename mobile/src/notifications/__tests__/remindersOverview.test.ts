import assert from 'node:assert/strict';
import { test } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { EMPTY_REMINDERS_SUMMARY, REMINDER_FAMILIES, pendingFireTime, summarizePendingReminders } from '../remindersOverview';
import { ROUTINE_NOTIF_PREFIX } from '../routineReminderPure';
import { SADHANA_NOTIF_PREFIX } from '../sadhanaReminderPure';
import { VRAT_NOTIF_PREFIX } from '../vratReminderPure';
import { MUHURAT_NOTIF_PREFIX } from '../muhuratReminderPure';
import { PITRU_SMARAN_NOTIF_PREFIX } from '../pitruSmaranReminderPure';
import { PITRU_PAKSHA_NOTIF_PREFIX } from '../pitruPakshaReminderPure';
import { JANMA_TITHI_NOTIF_PREFIX } from '../janmaTithiReminderPure';
import { JAPAM_ALARM_IDENTIFIER_PREFIX } from '../japamAlarms';
import { NOTIF_IDENTIFIER_PREFIX } from '../pure';
import { FESTIVE_NOTIF_PREFIX } from '../festiveReminderPure';

const SRC = path.resolve(import.meta.dirname, '..', '..');
const NOW = Date.UTC(2026, 11, 10, 6, 0);
const prefixes = (id: string) => REMINDER_FAMILIES.find((f) => f.id === id)!.prefixes;

test('each family reads the identifier prefix its own planner writes', () => {
  assert.deepEqual(prefixes('japam'), [JAPAM_ALARM_IDENTIFIER_PREFIX]);
  assert.deepEqual(prefixes('routine'), [ROUTINE_NOTIF_PREFIX]);
  assert.deepEqual(prefixes('sankalp'), [SADHANA_NOTIF_PREFIX]);
  assert.deepEqual(prefixes('vrat'), [VRAT_NOTIF_PREFIX]);
  assert.deepEqual(prefixes('muhurat'), [MUHURAT_NOTIF_PREFIX]);
  assert.deepEqual(prefixes('pitru'), [PITRU_SMARAN_NOTIF_PREFIX, PITRU_PAKSHA_NOTIF_PREFIX]);
  assert.deepEqual(prefixes('janma'), [JANMA_TITHI_NOTIF_PREFIX]);
  // No prefix is a prefix of another family's, so a notice is counted once.
  const all = REMINDER_FAMILIES.flatMap((f) => f.prefixes.map((p) => [f.id, p] as const));
  for (const [idA, a] of all) for (const [idB, b] of all) if (idA !== idB) assert.ok(!a.startsWith(b), `${a} / ${b}`);
});

test('every family has all six labels and a target on a registered stack', () => {
  const registered = (navigator: string) =>
    new Set([...fs.readFileSync(path.join(SRC, 'navigation', `${navigator}.tsx`), 'utf8').matchAll(/name="(\w+)"/g)].map((m) => m[1]));
  const stacks = { more: registered('MoreStackNavigator'), home: registered('HomeStackNavigator'), panchang: registered('PanchangStackNavigator') };
  for (const family of REMINDER_FAMILIES) {
    for (const lang of ['hi', 'en', 'gu', 'kn', 'mr', 'te'] as const) assert.ok(family[lang].trim(), `${family.id}.${lang}`);
    assert.ok(stacks[family.target.stack].has(family.target.screen), `${family.id} → ${family.target.screen}`);
  }
});

test('counts and the earliest future fire are grouped per family', () => {
  const pending = [
    { identifier: 'vrat-reminder:ekadashi:advance', trigger: { type: 'date', value: NOW + 3 * 86_400_000 } },
    { identifier: 'vrat-reminder:ekadashi:day', trigger: { type: 'date', value: NOW + 86_400_000 } },
    { identifier: 'vrat-reminder:old', trigger: { type: 'date', value: NOW - 5000 } },
    { identifier: 'routine-reminder:r1:2026-12-11', trigger: { date: new Date(NOW + 7200_000) } },
    { identifier: 'pitru-smaran-reminder:x', trigger: { dateComponents: { year: 2027, month: 1, day: 5, hour: 7, minute: 30 } } },
    { identifier: 'pitru-paksha-reminder:2027', trigger: { value: NOW + 9 * 86_400_000 } },
    { identifier: `${NOTIF_IDENTIFIER_PREFIX}:1`, trigger: { value: NOW + 1000 } },
    { identifier: `${FESTIVE_NOTIF_PREFIX}:holi`, trigger: { value: NOW + 1000 } },
    { identifier: 'something-else', trigger: { value: NOW + 1000 } },
  ];
  const summary = summarizePendingReminders(pending, NOW);
  assert.deepEqual(summary.vrat, { count: 3, nextAt: NOW + 86_400_000 });
  assert.deepEqual(summary.routine, { count: 1, nextAt: NOW + 7200_000 });
  assert.equal(summary.pitru.count, 2);
  assert.equal(summary.pitru.nextAt, NOW + 9 * 86_400_000);
  assert.deepEqual(summary.sankalp, { count: 0, nextAt: null });
  assert.deepEqual(summary.muhurat, { count: 0, nextAt: null });
  assert.deepEqual(summary.janma, { count: 0, nextAt: null });
});

test('malformed pending entries and unknown triggers fail soft', () => {
  const junk = [null, undefined, 7, {}, { identifier: 42 }, { identifier: 'vrat-reminder:a' },
    { identifier: 'vrat-reminder:b', trigger: 'soon' }, { identifier: 'vrat-reminder:c', trigger: { value: Number.NaN } },
    { identifier: 'vrat-reminder:d', trigger: { dateComponents: { hour: 7 } } }];
  const summary = summarizePendingReminders(junk as never, NOW);
  assert.deepEqual(summary.vrat, { count: 4, nextAt: null });
  assert.deepEqual(summarizePendingReminders([], NOW), EMPTY_REMINDERS_SUMMARY);
  assert.equal(pendingFireTime({ seconds: 60 }, NOW), NOW + 60_000);
  assert.equal(pendingFireTime({ seconds: 60, repeats: true }, NOW), null);
  assert.equal(pendingFireTime({ value: '2026-12-25T07:30:00.000Z' }, NOW), Date.UTC(2026, 11, 25, 7, 30));
  // The shared empty summary is never mutated by a later pass.
  summarizePendingReminders([{ identifier: 'vrat-reminder:x', trigger: { value: NOW + 1 } }], NOW);
  assert.deepEqual(EMPTY_REMINDERS_SUMMARY.vrat, { count: 0, nextAt: null });
});

test('the overview only reads: no scheduler, planner or arming call is reachable from it', () => {
  for (const file of ['notifications/remindersOverview.ts', 'components/RemindersOverview.tsx']) {
    const source = fs.readFileSync(path.join(SRC, file), 'utf8');
    assert.doesNotMatch(source, /scheduleNotificationAsync|cancelScheduledNotificationAsync|cancelAllScheduled|armNotificationFamily|cancelNotificationFamily|AsyncStorage|Scheduler'/, file);
  }
});
