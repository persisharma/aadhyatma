import test from 'node:test';
import assert from 'node:assert/strict';
import { buildBackupEnvelope } from '../envelope';
import { reconcile, validateSnapshot } from '../restore';
const key = '@vedansh/reading-progress';
const saved = '@vedansh/bookmarks';
const position = (chapter: number, verseIndex: number) => ({
  sourceId: 'gita',
  chapter,
  verseIndex,
  updatedAt: 1,
});
const snapshot = (positions: object, id: string) =>
  buildBackupEnvelope(
    [
      [key, JSON.stringify(positions)],
      [saved, JSON.stringify([{ ...position(1, 0), id, previewHi: '', previewEn: '', savedAt: 2 }])],
    ],
    { now: new Date(), appVersion: 'test' },
  );
test('restore keeps both sets of bookmarks and asks per chapter', () => {
  const phone = snapshot({ 'gita::1': position(1, 5) }, 'a');
  const file = snapshot({ 'gita::1': position(1, 9), 'gita::2': position(2, 12) }, 'b');
  assert.equal(validateSnapshot(file), true);
  const keep = reconcile(phone, file, new Set());
  assert.equal(keep.conflicts.length, 1);
  assert.deepEqual(keep.merged.entries[key], {
    json: { 'gita::1': position(1, 5), 'gita::2': position(2, 12) },
  });
  assert.equal((keep.merged.entries[saved] as { json: unknown[] }).json.length, 2);
  assert.deepEqual(reconcile(phone, file, new Set(['gita::1'])).merged.entries[key], file.entries[key]);
  assert.equal(validateSnapshot(snapshot({ 'gita::2': position(1, 9) }, 'x')), false);
});

const passages = '@vedansh/passage-resume-v1';
const one = (store: string, value: unknown) =>
  buildBackupEnvelope([[store, JSON.stringify(value)]], { now: new Date(), appVersion: 'test' });
test('restore unites unrelated stories and visited pages, asking only for a changed page', () => {
  const a = { page: 'a', visited: ['a'] };
  const b = { page: 'b', visited: ['b'] };
  const phone = one(passages, { 'story:A': a, 'katha:C': a });
  const file = one(passages, { 'story:B': b, 'katha:C': b });
  const keep = reconcile(phone, file, new Set());
  assert.deepEqual(
    keep.conflicts.map((c) => c.id),
    ['katha:C'],
  );
  for (const page of ['a', 'b']) {
    const result = reconcile(phone, file, new Set(page === 'b' ? ['katha:C'] : []));
    assert.deepEqual(result.merged.entries[passages], {
      json: { 'story:A': a, 'story:B': b, 'katha:C': { page, visited: ['a', 'b'] } },
    });
    assert.ok(validateSnapshot(result.merged));
  }
  const same = reconcile(phone, one(passages, { 'story:A': { page: 'a', visited: ['a', 'b'] } }), new Set());
  assert.equal(same.conflicts.length, 0);
  assert.deepEqual(same.merged.entries[passages], {
    json: { 'story:A': { page: 'a', visited: ['a', 'b'] }, 'katha:C': a },
  });
});
test('restore validates routines and their related records before writing', () => {
  for (const store of ['@vedansh/routines', '@vedansh/routine-done', '@vedansh/routine-celebrated'])
    assert.equal(validateSnapshot(one(store, { unexpected: true })), false);
  const routine = { id: 'morning', nameEn: 'Morning', items: [], mode: 'daily', reminder: { hour: 7, minute: 15 } };
  assert.ok(validateSnapshot(one('@vedansh/routines', [routine])));
  assert.equal(
    validateSnapshot(one('@vedansh/routines', [{ ...routine, reminder: { hour: 24, minute: 60 } }])),
    false,
  );
  assert.ok(validateSnapshot(one('@vedansh/routine-done', { date: '2026-12-12', keys: ['a'] })));
});
test('invalid Vrat reminder times are rejected before hydration can discard them', () => {
  const pref = { advanceDays: 1, dayOf: true, dayOfTime: { hour: 24, minute: 0 } };
  assert.equal(validateSnapshot(one('@vedansh/vrat-follows', [{ ruleId: 'x', reminder: pref }])), false);
  assert.equal(validateSnapshot(one('@vedansh/vrat-reminder-last', pref)), false);
  assert.equal(validateSnapshot(one('@vedansh/vrat-reminder-default', pref)), false);
  assert.ok(validateSnapshot(one('@vedansh/vrat-follows', [{ ruleId: 'x' }])));
});

test('routine names must render in every language, including single-name legacy records', () => {
  const base = { id: 'a', mode: 'daily', items: [] };
  const valid = (fields: object) => validateSnapshot(one('@vedansh/routines', [{ ...base, ...fields }]));
  assert.ok(valid({ nameHi: 'पूजा' }));
  assert.ok(valid({ nameEn: 'Prayer', nameHi: '' }));
  assert.equal(valid({ nameHi: { value: 'पूजा' }, nameEn: 'Prayer' }), false);
  assert.equal(valid({ nameHi: 'पूजा', nameEn: 7 }), false);
  assert.equal(valid({}), false);
  assert.equal(valid({ nameHi: '', nameEn: '  ' }), false);
});
