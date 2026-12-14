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
