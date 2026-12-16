import { toByteArray } from 'base64-js';
import { inflateSync, strFromU8 } from 'fflate';
import type { SearchIndex, SearchVerseEntry, SearchHit, VerseSource } from './searchIndex';
import { MatchRank } from './searchNormalize';

export const SEARCH_SCHEMA = 2;
export const SEPARATOR = '\u0001';
export type SearchSnapshot = {
  schema: number;
  version: string;
  directory: () => string;
  maps: FoldMap[];
  chunks: readonly (() => string)[];
  postings: readonly string[];
  count: number;
};

// A fixed vocabulary bounds the size of the inverted index. A hash collision
// can only add a candidate. Check the actual field before returning any hit.
// Work in UTF-16 units to match JS includes(), including surrogate pairs.
// Related scripts share many character positions. Pool their bitmap candidates
// only. The exact spelling, script and rank are still checked in the text.
function bucketCode(c: number) {
  return (c >= 0x0a80 && c < 0x0b00) || (c >= 0x0c00 && c < 0x0d00)
    ? 0x0900 + (c & 127) : c;
}
export const CHAR_BUCKETS = 512;
export const PAIR_BUCKETS = 1280;
export function single(c: number) { return bucketCode(c) % CHAR_BUCKETS; }
export function pair(a: number, b: number) {
  return CHAR_BUCKETS + ((bucketCode(a) * 131 + bucketCode(b)) % PAIR_BUCKETS);
}

const EXACT_BUCKETS = 1024;
const PREFIX_BUCKETS = 512;
export const BUCKET_COUNT = CHAR_BUCKETS + PAIR_BUCKETS + EXACT_BUCKETS + PREFIX_BUCKETS;
// Select on the first two units of each field, so that a common substring
// doesn't require checking every row starting with just its first letter.
export function prefixField(field: string) {
  const key = field.charCodeAt(0) * 131 + (field.charCodeAt(1) || 0);
  return BUCKET_COUNT - PREFIX_BUCKETS + key % PREFIX_BUCKETS;
}
export function exactField(field: string) {
  let hash = 0;
  for (let i = 0; i < field.length; i++) hash = (hash * 31 + field.charCodeAt(i)) | 0;
  return CHAR_BUCKETS + PAIR_BUCKETS + (hash & (EXACT_BUCKETS - 1));
}

export function unpack<T>(data: string): T {
  // Protected Android thunks return authenticated JSON. Neither prefix can be base64.
  if (data[0] === '[' || data[0] === '{') return JSON.parse(data);
  return JSON.parse(strFromU8(inflateSync(toByteArray(data))));
}

// Each map is compiled from the canonical normalizer for the characters used
// by this library. 0 drops a character. Unsupported expansions and contextual
// differences are resolved by the compiler as literal fields, never guessed.
export type FoldMap = Record<number, number>;
export type FieldPlan = {
  replace?: Record<number, string>;
  // A numeric alias addresses (script table, line) in this row's Hindi lines.
  // A string is the verbatim normalized alias when a reference isn't exact.
  aliases?: (number | string)[];
};

export function createFold(map: FoldMap) {
  const units = new Uint16Array(65536);
  for (let i = 0; i < units.length; i++) units[i] = i;
  for (const key in map) units[Number(key)] = map[key];
  const buffer: number[] = [];
  return (s: string) => {
    let used = 0;
    let output = '';
    let space = false;
    for (let i = 0; i < s.length; i++) {
      const code = units[s.charCodeAt(i)];
      if (!code) continue;
      if (code === 32) {
        space = used > 0 || output.length > 0;
        continue;
      }
      if (used >= 4096) {
        buffer.length = used;
        output += String.fromCharCode.apply(null, buffer);
        buffer.length = 0;
        used = 0;
      }
      if (space) buffer[used++] = 32;
      space = false;
      buffer[used++] = code;
    }
    buffer.length = used;
    return output + String.fromCharCode.apply(null, buffer);
  };
}

type Preview = Omit<SearchVerseEntry, 'fieldsNorm' | 'norm'>;
type StoredVerse = Preview & { text: string; reuseBody?: boolean };

// Share the two compatibility getters across rows. The normal lookup only
// reads text. The fallback scorer and parity tests can recover each field.
class PackedVerse {
  constructor(readonly text: string) {}
  get fieldsNorm() { return this.text.slice(1, -1).split(SEPARATOR); }
  get norm() { return this.text.slice(1, -1).replace(/\u0001/g, ' '); }
}

export function* readVerses(
  data: SearchSnapshot,
  sources: Generator<VerseSource>,
  preview: (s: VerseSource) => Preview,
  rawFields: (s: VerseSource) => string[],
): Generator<SearchVerseEntry> {
  if (data.maps.length !== 4) throw new Error('Incomplete search character tables');
  const [base, ...scripts] = data.maps.map(createFold);
  const templeBodies = new Map<string, string>();
  let count = 0;
  for (const load of data.chunks) {
    const rows = unpack<(StoredVerse | [string, FieldPlan])[]>(load());
    for (const item of rows) {
      count++;
      if (!Array.isArray(item)) {
        if (item.templeId) {
          if (item.reuseBody) {
            const body = templeBodies.get(item.templeId);
            if (!body) throw new Error('Missing temple search text');
            item.text += body;
          } else {
            const second = item.text.indexOf(SEPARATOR, 1);
            templeBodies.set(item.templeId, item.text.slice(item.text.indexOf(SEPARATOR, second + 1) + 1));
          }
        }
        yield Object.assign(new PackedVerse(item.text), item);
        continue;
      }
      const [id, plan] = item;
      const next = sources.next();
      if (next.done) throw new Error('Missing search reader');
      const row = preview(next.value);
      if (row.id !== id) throw new Error('Search reader order mismatch');
      const fields = rawFields(next.value);
      const lines = next.value.linesHi;
      for (let i = 0; i < fields.length; i++) fields[i] = plan.replace?.[i] ?? base(fields[i]);
      for (const alias of plan.aliases ?? []) {
        fields.push(typeof alias === 'string' ? alias :
          scripts[Math.floor(alias / lines.length)](lines[alias % lines.length]));
      }
      fields.unshift('');
      fields.push('');
      const text = fields.join(SEPARATOR);
      yield Object.assign(new PackedVerse(text), row);
    }
  }
  if (count !== data.count || !sources.next().done) throw new Error('Incomplete search snapshot');
}

/** Open only the posting lists used by the query. Each bit is one verse in
 * canonical order. The current prefix of rows can be searched during loading. */
export function createLookup(data: SearchSnapshot) {
  const lists = new Map<number, Uint32Array>();
  function bitmap(key: number) {
    let bits = lists.get(key);
    if (!bits) {
      const raw = inflateSync(toByteArray(data.postings[key]));
      if (raw.length !== Math.ceil(data.count / 32) * 4) throw new Error('Invalid search postings');
      // Both mobile targets are little-endian. Process 32 candidates per word.
      bits = new Uint32Array(raw.buffer, raw.byteOffset, raw.byteLength / 4);
      if (lists.size >= 128) lists.delete(lists.keys().next().value!);
      lists.set(key, bits);
    }
    return bits;
  }

  return (rows: SearchIndex['verses'], q: string, limit: number): SearchHit<SearchVerseEntry>[] => {
    if (!rows.length || q.includes(SEPARATOR)) return [];
    // Bound work for pasted paragraphs. Matching below always uses the entire query.
    const bits = bitmap(q.length === 1 ? single(q.charCodeAt(0)) : pair(q.charCodeAt(0), q.charCodeAt(1))).slice();
    const length = Math.ceil(rows.length / 32);
    for (let i = 2; i < Math.min(q.length, 12); i++) {
      const more = bitmap(pair(q.charCodeAt(i - 1), q.charCodeAt(i)));
      for (let j = 0; j < length; j++) bits[j] &= more[j];
    }
    const prefix = SEPARATOR + q;
    const exact = prefix + SEPARATOR;
    const hits: SearchHit<SearchVerseEntry>[] = [];
    const found = new Set<number>();
    // Scan in stable rank order. Even for "ra" we can stop once the first
    // 51 highest-ranked matches are known. Always verify hash collisions.
    function collect(rank: MatchRank, mask: Uint32Array, needle: string) {
      for (let j = 0; j < length; j++) {
        let word = bits[j] & mask[j];
        while (word) {
          const at = j * 32 + 31 - Math.clz32(word & -word);
          word &= word - 1;
          if (at >= rows.length) break;
          if (found.has(at)) continue;
          const entry = rows[at];
          if (!(entry as SearchVerseEntry & { text: string }).text.includes(needle)) continue;
          hits.push({ entry, rank });
          if (hits.length === limit) return true;
          found.add(at);
        }
      }
      return false;
    }
    if (collect(MatchRank.EXACT, bitmap(exactField(q)), exact)) return hits;
    const prefixKey = q.length === 1 ? pair(SEPARATOR.charCodeAt(0), q.charCodeAt(0)) : prefixField(q);
    if (collect(MatchRank.PREFIX, bitmap(prefixKey), prefix)) return hits;
    collect(MatchRank.SUBSTRING, bits, q);
    return hits;
  };
}
