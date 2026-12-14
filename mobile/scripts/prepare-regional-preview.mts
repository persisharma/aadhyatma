/** Build a private review directory from this checkout. Never write into the app. */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';
import { getGitaSaarChapter, gitaSaarChaptersManifest } from '../src/data/gita-saar';
import { kannadaTextKitSafe } from '../src/utils/kannadaTextKitSafe';
import { sourceHash } from './import-regional-meanings.mts';
import { bundledPreview, proseManifest, readPart } from './bundledRegionalPreview.cjs';
import { loadPreview, previewContent } from './regionalPreview.cjs';

const languages = { gu: 'meaningGu', kn: 'meaningKn', mr: 'meaningMr', te: 'meaningTe' };
type Language = keyof typeof languages;
type Counts = Record<Language | 'passages', number>;
type Draft = [string, string, number, string, Partial<Record<Language, string>>, object];
type Passage = Parameters<typeof sourceHash>[2] & Partial<Record<string, string | number>>;
type Overlay = [number | string, Record<string, string>][];
type Batch = { format: string; books: Record<string, Counts>; parts: Record<string, string> };
const hash = (b: Buffer) => createHash('sha256').update(b).digest('hex');
const counts = (): Counts => ({ passages: 0, gu: 0, kn: 0, mr: 0, te: 0 });
const repository = realpathSync('..');
const assets = join(repository, 'docs/content-parity/regional-drafts');
const batch: Batch = JSON.parse(readFileSync(join(assets, 'manifest.json'), 'utf8'));
assert.equal(batch.format, 'vedansh-drafts-v1');
const refreshIndex = process.argv[3] === '--refresh-index';
assert.ok(process.argv.length === (refreshIndex ? 4 : 3), 'Expected OUTPUT [--refresh-index]');
const folder = resolve(process.argv[2]);
const parent = realpathSync(dirname(folder));
assert.ok(parent !== repository && !parent.startsWith(repository + sep), 'Keep drafts outside the repository');
const saar = gitaSaarChaptersManifest.flatMap(c => getGitaSaarChapter(c.chapter).verses);
const files: Record<string, { source: string; sha256: string }> = {};
const sources: Record<string, { parts: string[]; ids?: Record<number, string> }> = {};
const changes = new Map<string, Overlay>();
const seen = new Set<string>();
const actual: Record<string, Counts> = {};
const total = counts();
const books: Record<string, [number, number[]]> = {};
const packs: string[] = [];
let page: unknown[] = [];
let previous = '';
function flush() {
  if (!page.length) return;
  books[previous][1].push(packs.length);
  packs.push(gzipSync(JSON.stringify(page)).toString('base64'));
  page = [];
}

let lastFile = '';
let rows: Passage[] = [];
for (const [name, checksum] of Object.entries(batch.parts)) {
  assert.match(name, /^[a-z0-9-]+\.json\.gz$/);
  const bytes = readFileSync(join(assets, name));
  assert.equal(hash(bytes), checksum, name);
  const drafts: Draft[] = JSON.parse(gunzipSync(bytes, { maxOutputLength: 16 * 1024 * 1024 }).toString());
  for (const [book, file, index, fingerprint, draft, notes] of drafts) {
    assert.match(book, /^[a-z0-9-]+$/);
    assert.ok(Object.hasOwn(batch.books, book));
    assert.match(file, /^[a-z0-9-]+\/[a-z0-9-]+\.json$/);
    assert.ok(!file.startsWith('katha-vachan/') && Number.isSafeInteger(index) && index >= 0);
    const summary = file === 'gita-saar/meanings.json';
    if (file !== lastFile) {
      const source = readFileSync(join('src/data', file));
      const data = JSON.parse(source.toString());
      files[file] = { source: hash(source), sha256: '' };
      rows = summary ? saar : Array.isArray(data) ? data : data.verses ?? data.mantras;
      lastFile = file;
    }
    const mapping = sources[file] ??= { parts: [] };
    if (!mapping.parts.includes(name)) mapping.parts.push(name);
    const row = rows[index];
    assert.ok(row && (row.meaningHi || row.meaningEn), file);
    assert.equal(sourceHash(file, index, row), fingerprint, 'Stale source in ' + file + ' at ' + index);
    assert.ok(!seen.has(fingerprint), 'Duplicate passage in ' + file);
    seen.add(fingerprint);
    if (summary) (mapping.ids ??= {})[index] = row.id!;
    const fields: Record<string, string> = {};
    const current = actual[book] ??= counts();
    for (const key of Object.keys(draft)) assert.ok(Object.hasOwn(languages, key));
    for (const lang of Object.keys(languages) as Language[]) {
      const key = languages[lang];
      if (row[key]) {
        assert.ok(!Object.hasOwn(draft, lang), 'Cannot replace an existing meaning');
        continue;
      }
      const text = draft[lang];
      assert.ok(typeof text === 'string' && text.trim(), 'Missing ' + key + ' in ' + file + ' at ' + index);
      fields[key] = lang === 'kn' ? kannadaTextKitSafe(text) : text;
      total[lang]++;
      current[lang]++;
    }
    const overlay = changes.get(file) ?? [];
    overlay.push([summary ? row.id! : index, fields]);
    changes.set(file, overlay);
    if (previous !== book || page.length === 300) flush();
    previous = book;
    books[book] ??= [0, []];
    books[book][0]++;
    total.passages++;
    current.passages++;
    page.push([file, index, String(row.id ?? row.number), fingerprint, row.meaningHi, row.meaningEn, draft, notes]);
  }
}
flush();
assert.deepEqual(actual, batch.books);
assert.deepEqual(Object.keys(books), Object.keys(batch.books));
mkdirSync(folder);
const preview = join(folder, 'preview');
for (const [file, overlay] of changes) {
  const bytes = Buffer.from(JSON.stringify(overlay));
  files[file].sha256 = hash(bytes);
  mkdirSync(dirname(join(preview, file)), { recursive: true });
  writeFileSync(join(preview, file), bytes);
}
writeFileSync(join(preview, 'manifest.json'), JSON.stringify({ format: 'vedansh-regional-preview-v1', files }));
const pack = loadPreview(preview);
for (const file of changes.keys()) {
  const path = join('src/data', file);
  const original = readFileSync(path);
  assert.equal(previewContent(pack, path, original, false), original);
  assert.notEqual(previewContent(pack, path, original, true), original);
}
const template = readFileSync(join(assets, 'editor.html'), 'utf8');
writeFileSync(join(folder, 'Vedansh-Regional-Review.html'), template
  .replace('/*INDEX*/', JSON.stringify(books))
  .replace('/*PACKS*/', JSON.stringify(packs)));
console.log('Validated preview', { files: changes.size, ...total });

// Keep lookup metadata small and independent of the app bundle. Each generated
// overlay must match the bytes from this separately validated export.
if (refreshIndex) {
  const index = Object.fromEntries(Object.entries(files).map(([name, hashes]) =>
    [name, { ...hashes, ...sources[name] }]));
  writeFileSync(join(assets, 'preview-index.json'), JSON.stringify({
    format: 'vedansh-preview-index-v1', files: index, parts: batch.parts,
  }, null, 2) + '\n');
}

// Supplemental prose uses exact bilingual sources rather than verse IDs. Keep
// it separate from the verse importer and export real strings and paragraphs.
const bundled = bundledPreview();
if (bundled?.proseVersion) {
  const { root, files: tables } = proseManifest(bundled);
  const prose = join(folder, 'prose');
  mkdirSync(prose);
  for (const [table, parts] of Object.entries(tables)) {
    assert.match(table, /^(labels|paragraphs-[0-3])$/);
    const path = join('src/data/regional-prose', table + '.json');
    previewContent(bundled, path, readFileSync(path), true);
    for (const [part, checksum] of Object.entries(parts as Record<string, string>)) {
      const rows = readPart(root, part, checksum).map(([section, id, hi, en, translations, numberChecks]: unknown[]) =>
        ({ section, id, hi, en, translations, numberChecks }));
      writeFileSync(join(prose, part.slice(0, -3)), JSON.stringify(rows, null, 2) + '\n');
    }
  }
}
