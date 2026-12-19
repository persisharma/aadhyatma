/** Build-only. Regenerate from the canonical readers for every Metro export.
 * The installed JS bundle is the durable cache. Never write a second database
 * to AsyncStorage or make an OTA depend on a previously downloaded sidecar. */
import { createHash } from 'node:crypto';
import { mkdirSync, renameSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { constants, deflateRawSync } from 'node:zlib';
import {
  getSearchIndex, type SearchIndex, verseFields, versePreview, sharedSearchSources, type VerseSource,
} from '../src/data/searchIndex';
import {
  BUCKET_COUNT, createFold, type FoldMap, type FieldPlan, exactField, prefixField,
  single, pair, SEPARATOR, SEARCH_SCHEMA,
} from '../src/data/searchPostings';
import { normalize } from '../src/data/searchNormalize';
import { transliterateDevanagari } from '../src/utils/transliterate';

// Group neighbouring verses so repeated multilingual labels share a DEFLATE
// stream. Keep chunks bounded for incremental lookup on the device.
const CHUNK_BYTES = 96 * 1024;
const encode = (s: string) => deflateRawSync(Buffer.from(s), { level: 9 }).toString('base64');

// A rare spelling leaves long zero runs. Common prefixes produce denser
// bitmaps. Pick the smallest lossless DEFLATE stream for each at build time.
// All use the same inflater on device, with no format flag or extra lookup.
function packPosting(bitmap: Buffer) {
  let best = deflateRawSync(bitmap, { level: 9 });
  for (const strategy of [constants.Z_RLE, constants.Z_FILTERED, constants.Z_HUFFMAN_ONLY]) {
    const candidate = deflateRawSync(bitmap, { level: 9, strategy });
    if (candidate.length < best.length) best = candidate;
  }
  return best.toString('base64');
}

// Learn compact per-character substitutions, including whitespace inside
// fields. Each proposed reference must round-trip against the actual reader.
function substitutions(chars: Set<string>, script?: 'gu' | 'kn' | 'te') {
  const map: FoldMap = {};
  for (const char of chars) {
    const converted = script ? transliterateDevanagari(char, script) : char;
    const folded = normalize('x' + converted + 'x').slice(1, -1);
    if (char !== folded && folded.length <= 1) map[char.charCodeAt(0)] = folded.charCodeAt(0) || 0;
  }
  return map;
}

function fieldPlans(verses: SearchIndex['verses']) {
  const sources: VerseSource[] = [];
  const chars = new Set<string>();
  for (const source of sharedSearchSources()) {
    sources.push(source);
    for (const field of verseFields(source)) for (const char of field) chars.add(char);
  }
  const maps = ([undefined, 'gu', 'kn', 'te'] as const).map(script => substitutions(chars, script));
  const [base, ...scripts] = maps.map(createFold);
  let next = 0;
  const templeBodies = new Map<string, string>();
  const plans = verses.map(({ fieldsNorm, norm, ...row }) => {
    if (sources[next]?.sourceId !== row.sourceId) {
      // A temple may appear both under its pilgrimage group and the full
      // collection. Reference the body only after an exact equality check.
      if (row.templeId) {
        const body = fieldsNorm.slice(2).join(SEPARATOR) + SEPARATOR;
        const title = SEPARATOR + fieldsNorm.slice(0, 2).join(SEPARATOR) + SEPARATOR;
        if (templeBodies.get(row.templeId) === body) return { ...row, text: title, reuseBody: true };
        templeBodies.set(row.templeId, body);
        return { ...row, text: title + body };
      }
      return { ...row, text: SEPARATOR + fieldsNorm.join(SEPARATOR) + SEPARATOR };
    }
    const { id } = row;
    const input = sources[next++];
    if (versePreview(input).id !== id) throw new Error('Source mismatch for ' + id);
    const plan: FieldPlan = {};
    const raw = verseFields(input);
    raw.forEach((value, j) => {
      if (base(value) !== fieldsNorm[j]) (plan.replace ??= {})[j] = fieldsNorm[j];
    });
    if (fieldsNorm.length > raw.length) {
      const candidates = scripts.flatMap(fold => input.linesHi.map(fold));
      plan.aliases = fieldsNorm.slice(raw.length).map(field => {
        const ref = candidates.indexOf(field);
        return ref < 0 ? field : ref;
      });
    }
    return [id, plan];
  });
  if (next !== sources.length) throw new Error('Search snapshot missing shared rows');
  return { maps, plans };
}

export function compileSearch({ sections, deities, verses }: SearchIndex, protectedOutput?: string) {
  const buckets = Array.from({ length: BUCKET_COUNT }, () => Buffer.alloc(Math.ceil(verses.length / 32) * 4));
  const { maps, plans } = fieldPlans(verses);
  const chunks: string[] = [];
  let size = 1; // opening bracket
  let rows: string[] = [];
  function flush() {
    if (rows.length) chunks.push(encode('[' + rows.join(',') + ']'));
    rows = [];
    size = 1;
  }
  verses.forEach(({ id, fieldsNorm }, index) => {
    const byte = index >> 3;
    const bit = 1 << (index & 7);
    for (const field of fieldsNorm) {
      if (field.includes(SEPARATOR)) throw new Error('Reserved separator in ' + id);
      if (!field) continue;
      buckets[exactField(field)][byte] |= bit;
      if (field.length > 1) buckets[prefixField(field)][byte] |= bit;
      buckets[pair(SEPARATOR.charCodeAt(0), field.charCodeAt(0))][byte] |= bit;
      for (let i = 0; i < field.length; i++) {
        const c = field.charCodeAt(i);
        buckets[single(c)][byte] |= bit;
        if (i) buckets[pair(field.charCodeAt(i - 1), c)][byte] |= bit;
      }
    }
    const json = JSON.stringify(plans[index]);
    const bytes = Buffer.byteLength(json) + 1; // separator or closing bracket
    if (size + bytes > CHUNK_BYTES) flush();
    rows.push(json);
    size += bytes;
  });
  flush();
  // Only the projection exposed by Search is eligible. No reader metadata.
  const directory = encode(JSON.stringify({ sections, deities }));
  const postings = buckets.map(packPosting);
  const body = `schema:${SEARCH_SCHEMA},count:${verses.length},directory:()=>"${directory}",` +
    `maps:${JSON.stringify(maps)},chunks:[${chunks.map(c => '()=>"' + c + '"').join(',\n')}],postings:${JSON.stringify(postings)}`;
  // A shared reader field can change without changing the stored references.
  const hash = createHash('sha256').update(body);
  for (const verse of verses) hash.update(JSON.stringify(verse));
  const version = hash.digest('hex');
  if (protectedOutput) {
    const { keyFor, settings } = require('../protection/config');
    const { searchModule, write } = require('../protection/generate');
    const key = keyFor(settings(require('../app.json').expo.version));
    write(protectedOutput, searchModule(key, version, maps, postings, directory, chunks, verses.length, SEARCH_SCHEMA));
  }
  return { version, source: `exports.snapshot={version:"${version}",${body}};\n` };
}

if (require.main === module) {
  const { source, version } = compileSearch(getSearchIndex(), process.argv[2]);
  const directory = path.resolve(__dirname, '../generated-search');
  mkdirSync(directory, { recursive: true });
  const file = path.join(directory, version + '.js');
  if (!existsSync(file)) {
    const temp = file + '.' + process.pid + '.tmp';
    writeFileSync(temp, source);
    renameSync(temp, file);
  }
  process.stdout.write(file);
}
