/** Build an offline, paged edition. Never consume an external preview directory. */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { deflateRawSync } from 'node:zlib';
import { getGitaSaarChapter, gitaSaarChaptersManifest } from '../src/data/gita-saar';
import { editionKey, openEdition, pageSize, type Translation } from '../src/utils/regionalEdition';
import { bundledPreview, indexFor, proseManifest, readPart } from './bundledRegionalPreview.cjs';
import { previewContent } from './regionalPreview.cjs';
import { sourceHash } from './import-regional-meanings.mts';
import { kannadaTextKitSafe } from '../src/utils/kannadaTextKitSafe';

const languages = ['gu', 'kn', 'mr', 'te'] as const;
type Language = typeof languages[number];
type Fields = Partial<Record<Language, Translation>>;
type Kind = 'meaning' | 'label' | 'paragraphs';
type Entry = { kind: Kind; hi: Translation; en: Translation; values: Fields };
const entries: Entry[] = [];
const directory = new Map<string, [number, number, number]>();
function add(kind: Kind, hi: Translation, en: Translation, values: Fields) {
  const [a, b] = editionKey(kind, hi, en);
  const key = a + '/' + b;
  const row = { kind, hi, en, values };
  const old = directory.get(key);
  if (old) return assert.deepEqual(entries[old[2]], row, 'Conflicting translation or key collision ' + key);
  directory.set(key, [a, b, entries.length]);
  entries.push(row);
}

const pack = bundledPreview();
assert.ok(pack?.proseVersion, 'Release builds require docs/content-parity in the checkout');
const index = indexFor(pack);
const saar = gitaSaarChaptersManifest.flatMap(c => getGitaSaarChapter(c.chapter).verses);
const files = new Map();
const totals = { meaning: 0, prose: 0 };
for (const name of Object.keys(index.files)) {
  const filename = 'src/data/' + name;
  const raw = readFileSync(filename);
  const projected = JSON.parse(previewContent(pack, filename, raw, true));
  files.set(name, name === 'gita-saar/meanings.json' ? saar.map(row => ({
    ...row, ...projected.summaries[row.id],
  })) : Array.isArray(projected) ? projected : projected.verses ?? projected.mantras);
}
const manifest = JSON.parse(readFileSync(resolve(pack.root, 'manifest.json'), 'utf8'));
assert.deepEqual(index.parts, manifest.parts);
for (const [part, hash] of Object.entries(index.parts)) {
  for (const [, name, position, fingerprint, fields] of readPart(pack.root, part, hash)) {
    const row = files.get(name)[position];
    assert.equal(sourceHash(name, position, row), fingerprint, 'Changed meaning in ' + name);
    const values: Fields = {};
    for (const lang of languages) {
      const text = row['meaning' + lang[0].toUpperCase() + lang.slice(1)];
      assert.ok(text?.trim());
      if (!Object.hasOwn(fields, lang)) continue;
      assert.equal(text, lang === 'kn' ? kannadaTextKitSafe(fields.kn) : fields[lang]);
      values[lang] = text;
      totals.meaning++;
    }
    const { meaningHi: hi, meaningEn: en } = row;
    add('meaning', hi, en, values);
    // The offline Valmiki asset fills a missing side from the other gloss.
    if (name.startsWith('valmiki-ramayan/') && (!hi.trim() || !en.trim())) {
      add('meaning', hi.trim() ? hi : en, en.trim() ? en : hi, values);
    }
  }
}
const prose = proseManifest(pack);
for (const name of Object.keys(prose.files)) {
  const filename = 'src/data/regional-prose/' + name + '.json';
  const raw = readFileSync(filename);
  const existing = JSON.parse(raw.toString());
  const table = JSON.parse(previewContent(pack, filename, raw, true));
  for (const [key, native] of Object.entries<Fields>(table)) {
    const values: Fields = {};
    for (const lang of languages) {
      if (!native[lang] || existing[key]?.[lang]) continue;
      values[lang] = native[lang];
      totals.prose++;
    }
    if (Object.keys(values).length) {
      const [hi, en] = JSON.parse(key);
      add(name === 'labels' ? 'label' : 'paragraphs', hi, en, values);
    }
  }
}
assert.deepEqual(totals, { meaning: 131727, prose: 27184 });

const bytes = Buffer.alloc(directory.size * 12);
[...directory.values()].sort(([a, b], [c, d]) => a - c || b - d).forEach((row, i) => {
  row.forEach((v, j) => bytes.writeUInt32BE(v, i * 12 + j * 4));
});
const pages = { gu: [], kn: [], mr: [], te: [] } as Record<Language, string[]>;
for (let i = 0; i < entries.length; i += pageSize) {
  const page = entries.slice(i, i + pageSize);
  for (const lang of languages) {
    const raw = JSON.stringify(page.map(row => row.values[lang] ?? null));
    pages[lang].push(deflateRawSync(raw).toString('base64'));
  }
}
const encoded = bytes.toString('base64');
const read = openEdition({ index: encoded, page: (lang, page) => pages[lang][page] });
for (const { kind, hi, en, values } of entries) {
  for (const lang of languages) assert.deepEqual(read(lang, kind, hi, en), values[lang]);
}

// Keep each Metro input small. Reuse unchanged chunks across builds.
const root = resolve('generated-regional');
mkdirSync(root, { recursive: true });
function emit(source: string) {
  const name = createHash('sha256').update(source).digest('hex') + '.js';
  const file = resolve(root, name);
  if (!existsSync(file)) {
    const tmp = file + '.' + process.pid + '.tmp';
    writeFileSync(tmp, source);
    renameSync(tmp, file);
  }
  return name;
}
const chunk = 32;
const modules = languages.map(lang => {
  const loaders = [];
  for (let i = 0; i < pages[lang].length; i += chunk) {
    const name = emit('module.exports=' + JSON.stringify(pages[lang].slice(i, i + chunk)) + ';\n');
    loaders.push("function(){return require('./" + name + "')}");
  }
  return lang + ':[' + loaders.join(',') + ']';
});
const file = emit('const chunks={' + modules.join(',') + '};\nexports.edition={index:"' + encoded +
  '",page:function(lang,i){return chunks[lang][Math.floor(i/' + chunk + ')]()[i%' + chunk + ']}};\n');
process.stdout.write(resolve(root, file));
