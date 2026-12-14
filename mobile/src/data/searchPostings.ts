import { toByteArray } from 'base64-js';
import { inflateSync, strFromU8 } from 'fflate';
import type { SearchIndex, SearchVerseEntry, SearchHit } from './searchIndex';
import { MatchRank } from './searchNormalize';

export const SEARCH_SCHEMA = 1;
export const SEPARATOR = '\u0001';
export type SearchSnapshot = {
  schema: number;
  version: string;
  directory: () => string;
  chunks: readonly (() => string)[];
  postings: readonly string[];
  count: number;
};

// A fixed vocabulary bounds the size of the inverted index. A hash collision
// can only add a candidate. Check the actual field before returning any hit.
// Work in UTF-16 units to match JS includes(), including surrogate pairs.
export const CHAR_BUCKETS = 512;
export const PAIR_BUCKETS = 2048;
export function single(c: number) { return c % CHAR_BUCKETS; }
export function pair(a: number, b: number) {
  return CHAR_BUCKETS + ((a * 131 + b) % PAIR_BUCKETS);
}

const EXACT_BUCKETS = 2048;
export const BUCKET_COUNT = CHAR_BUCKETS + PAIR_BUCKETS + EXACT_BUCKETS;
export function exactField(field: string) {
  let hash = 0;
  for (let i = 0; i < field.length; i++) hash = (hash * 31 + field.charCodeAt(i)) | 0;
  return CHAR_BUCKETS + PAIR_BUCKETS + (hash & (EXACT_BUCKETS - 1));
}

export function unpack<T>(data: string): T {
  return JSON.parse(strFromU8(inflateSync(toByteArray(data))));
}

export type StoredVerse = Omit<SearchVerseEntry, 'norm' | 'fieldsNorm'> & { text: string };

export function* readVerses(data: SearchSnapshot): Generator<SearchVerseEntry> {
  let count = 0;
  for (const load of data.chunks) {
    const rows = unpack<StoredVerse[]>(load());
    for (const { text, ...row } of rows) {
      count++;
      // Keep just one string for matching. Reader navigation and result
      // previews need only the identifiers, labels and original first lines.
      yield {
        ...row, text,
        get fieldsNorm() { return text.slice(1, -1).split(SEPARATOR); },
        get norm() { return text.slice(1, -1).replace(/\u0001/g, ' '); },
      } as SearchVerseEntry;
    }
  }
  if (count !== data.count) throw new Error('Incomplete search snapshot');
}

/** Open only the posting lists used by the query. Each bit is one verse in
 * canonical order. The current prefix of rows can be searched during loading. */
export function createLookup(data: SearchSnapshot) {
  const lists = new Map<number, Uint8Array>();
  function bitmap(key: number) {
    let bits = lists.get(key);
    if (!bits) {
      bits = inflateSync(toByteArray(data.postings[key]));
      if (bits.length !== Math.ceil(data.count / 8)) throw new Error('Invalid search postings');
      if (lists.size >= 128) lists.delete(lists.keys().next().value!);
      lists.set(key, bits);
    }
    return bits;
  }

  return (rows: SearchIndex['verses'], q: string, limit: number): SearchHit<SearchVerseEntry>[] => {
    if (!rows.length || q.includes(SEPARATOR)) return [];
    // Bound work for pasted paragraphs. Matching below always uses the entire query.
    const bits = bitmap(q.length === 1 ? single(q.charCodeAt(0)) : pair(q.charCodeAt(0), q.charCodeAt(1))).slice();
    const length = Math.ceil(rows.length / 8);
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
    function collect(rank: MatchRank, mask: Uint8Array, needle: string) {
      for (let j = 0; j < length; j++) {
        let byte = bits[j] & mask[j];
        while (byte) {
          const at = j * 8 + 31 - Math.clz32(byte & -byte);
          byte &= byte - 1;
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
    if (collect(MatchRank.PREFIX, bitmap(pair(SEPARATOR.charCodeAt(0), q.charCodeAt(0))), prefix)) return hits;
    collect(MatchRank.SUBSTRING, bits, q);
    return hits;
  };
}
