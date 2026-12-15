/**
 * Run from mobile with node --import tsx scripts/import-regional-meanings.mts FILE [--write].
 * Only the reviewed export is accepted. Validate the entire set before any change.
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { getGitaSaarChapter, gitaSaarChaptersManifest } from '../src/data/gita-saar';
import { kannadaTextKitSafe } from '../src/utils/kannadaTextKitSafe';
import { transliterateDevanagari } from '../src/utils/transliterate';

const languages = {
  gu: ['meaningGu', /[અ-હ]/u],
  kn: ['meaningKn', /[ಅ-ಹ]/u],
  mr: ['meaningMr', /[अ-ह]/u],
  te: ['meaningTe', /[అ-హ]/u],
} as const;
const saarPath = 'gita-saar/meanings.json';
type Source = { id?: string; number?: number; meaningHi: string; meaningEn: string };
type Target = Record<string, string>;
type Edit = { file: string; index: number; source: string; language: keyof typeof languages; text: string };
type Review = { format: string; reviewer: string; edits: Edit[] };

export function sourceHash(file: string, index: number, row: Source) {
  const identity = [file, index, row.id ?? row.number, row.meaningHi, row.meaningEn];
  return createHash('sha256').update(JSON.stringify(identity)).digest('hex');
}

export function planReview(input: Review, root = resolve('src/data')) {
  assert.equal(input.format, 'vedansh-reviewed-meanings-v1');
  assert.ok(typeof input.reviewer === 'string' && input.reviewer.trim(), 'Missing reviewer');
  assert.ok(Array.isArray(input.edits) && input.edits.length, 'No reviewed meanings');
  const groups = new Map<string, Edit[]>();
  for (const edit of input.edits) {
    assert.ok(typeof edit.file === 'string' && /^[a-z0-9-]+\/[a-z0-9-]+\.json$/.test(edit.file));
    assert.ok(!edit.file.startsWith('katha-vachan/'), 'The manuscript stays in Hindi');
    const group = groups.get(edit.file) ?? [];
    group.push(edit);
    groups.set(edit.file, group);
  }
  const changes = new Map<string, string>();
  for (const [file, edits] of groups) {
    const path = resolve(realpathSync(root), file);
    assert.equal(realpathSync(path), path, 'Unexpected symbolic link');
    const original = readFileSync(path, 'utf8');
    const data = JSON.parse(original);
    const saar = file === saarPath;
    const rows: Source[] = saar
      ? gitaSaarChaptersManifest.flatMap(c => getGitaSaarChapter(c.chapter).verses)
      : Array.isArray(data) ? data : data.verses ?? data.mantras;
    assert.ok(Array.isArray(rows), file);
    for (const { index, source, language, text } of edits) {
      const where = file + ' row ' + index + ' ' + language;
      assert.ok(Number.isSafeInteger(index) && index >= 0 && index < rows.length, where);
      const row = rows[index];
      assert.ok(typeof row.meaningHi === 'string' && typeof row.meaningEn === 'string', where);
      assert.ok(row.meaningHi.trim() || row.meaningEn.trim(), where);
      assert.equal(sourceHash(file, index, row), source, 'Stale source at ' + where);
      assert.ok(typeof language === 'string' && Object.hasOwn(languages, language), where);
      const [key, script] = languages[language];
      assert.ok(typeof text === 'string' && text.trim() === text && text.length <= 16000, where);
      assert.match(text, script, where);
      for (const [other, [, alphabet]] of Object.entries(languages)) {
        if (other !== language) assert.doesNotMatch(text, alphabet, where);
      }
      assert.notEqual(text.normalize(), transliterateDevanagari(row.meaningHi, language).normalize(), where);
      if (file.startsWith('garud-puran/')) {
        const parts = text.split('\n\n');
        assert.equal(parts.length, row.meaningEn.split('\n\n').length, where);
        assert.ok(parts.every(part => part.trim()), where);
      }
      const target: Target = saar ? (data.summaries[row.id!] ??= {}) : data.verses?.[index] ?? data.mantras?.[index] ?? data[index];
      assert.ok(!Object.hasOwn(target, key), 'Duplicate or already translated at ' + where);
      target[key] = language === 'kn' ? kannadaTextKitSafe(text) : text;
    }
    // Valmiki chapters are minified. Keep them that way.
    const indent = original.trim().includes('\n') ? 2 : 0;
    changes.set(path, JSON.stringify(data, null, indent) + (original.endsWith('\n') ? '\n' : ''));
  }
  return changes;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [, , filename, mode] = process.argv;
  assert.ok(filename && (!mode || mode === '--write') && process.argv.length <= 4, 'Expected FILE [--write]');
  const review = JSON.parse(readFileSync(filename, 'utf8'));
  const changes = planReview(review);
  if (mode === '--write') {
    for (const [path, content] of changes) writeFileSync(path, content);
  }
  console.log(mode ? 'Applied' : 'Validated', review.edits.length, 'meanings in', changes.size, 'files');
}
