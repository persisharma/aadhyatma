/** Build-only. Regenerate from the canonical readers for every Metro export.
 * The installed JS bundle is the durable cache. Never write a second database
 * to AsyncStorage or make an OTA depend on a previously downloaded sidecar. */
import { createHash } from 'node:crypto';
import { mkdirSync, renameSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { deflateRawSync } from 'node:zlib';
import { getSearchIndex, type SearchIndex } from '../src/data/searchIndex';
import { BUCKET_COUNT, exactField, single, pair, SEPARATOR, SEARCH_SCHEMA } from '../src/data/searchPostings';

const pack = (buffer: Buffer) => deflateRawSync(buffer, { level: 9 }).toString('base64');
const encode = (s: string) => pack(Buffer.from(s));

export function compileSearch({ sections, deities, verses }: SearchIndex) {
  const buckets = Array.from({ length: BUCKET_COUNT }, () => Buffer.alloc(Math.ceil(verses.length / 8)));
  const chunks: string[] = [];
  let size = 0;
  let rows: string[] = [];
  function flush() {
    if (rows.length) chunks.push(encode('[' + rows.join(',') + ']'));
    rows = [];
    size = 0;
  }
  verses.forEach(({ norm, fieldsNorm, ...row }, index) => {
    const byte = index >> 3;
    const bit = 1 << (index & 7);
    for (const field of fieldsNorm) {
      if (field.includes(SEPARATOR)) throw new Error('Reserved separator in ' + row.id);
      if (!field) continue;
      buckets[exactField(field)][byte] |= bit;
      buckets[pair(SEPARATOR.charCodeAt(0), field.charCodeAt(0))][byte] |= bit;
      for (let i = 0; i < field.length; i++) {
        const c = field.charCodeAt(i);
        buckets[single(c)][byte] |= bit;
        if (i) buckets[pair(field.charCodeAt(i - 1), c)][byte] |= bit;
      }
    }
    const text = SEPARATOR + fieldsNorm.join(SEPARATOR) + SEPARATOR;
    const json = JSON.stringify({ ...row, text });
    const bytes = Buffer.byteLength(json);
    if (size + bytes > 65536) flush();
    rows.push(json);
    size += bytes;
  });
  flush();
  // Only the projection exposed by Search is eligible. No reader metadata.
  const directory = encode(JSON.stringify({ sections, deities }));
  const postings = buckets.map(pack);
  const body = `schema:${SEARCH_SCHEMA},count:${verses.length},directory:()=>"${directory}",` +
    `chunks:[${chunks.map(c => '()=>"' + c + '"').join(',\n')}],postings:${JSON.stringify(postings)}`;
  const version = createHash('sha256').update(body).digest('hex');
  return { version, source: `exports.snapshot={version:"${version}",${body}};\n` };
}

if (require.main === module) {
  const { source, version } = compileSearch(getSearchIndex());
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
