import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { planReview, sourceHash } from './import-regional-meanings.mts';

test('a reviewed export can only append new meanings to the exact reviewed source', t => {
  // planReview keys changes by canonical path. macOS aliases /var to /private/var.
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'regional-review-')));
  t.after(() => rmSync(root, { recursive: true }));
  const row = { id: 'unit', lines: ['राम'], meaningHi: 'यह अर्थ है', meaningEn: 'This is the meaning', meaningGu: 'આ અર્થ છે' };
  const file = 'sample/chapter-01.json';
  mkdirSync(join(root, 'sample'));
  const path = join(root, file);
  const original = JSON.stringify({ verses: [row] });
  writeFileSync(path, original);
  const edit = { file, index: 0, source: sourceHash(file, 0, row), language: 'mr' as const, text: 'हा अर्थ आहे' };
  const review = { format: 'vedansh-reviewed-meanings-v1', reviewer: 'Test fixture', edits: [edit] };
  const plan = planReview(review, root);
  assert.deepEqual(JSON.parse(plan.get(path)!), { verses: [{ ...row, meaningMr: edit.text }] });
  for (const change of [
    { source: 'outdated' }, { index: 1 }, { file: '../content.json' }, { file: 'katha-vachan/chapter-01.json' },
    { language: 'hi' }, { language: 'gu', text: 'બીજો અર્થ' }, { text: ' ' }, { text: row.meaningHi }, { text: 'ತಪ್ಪು' },
  ]) {
    assert.throws(() => planReview({ ...review, edits: [{ ...edit, ...change }] } as typeof review, root));
  }
  assert.throws(() => planReview({ ...review, edits: [edit, edit] }, root));
  assert.throws(() => planReview({ ...review, format: 'draft' }, root));
  assert.equal(readFileSync(path, 'utf8'), original);
});
