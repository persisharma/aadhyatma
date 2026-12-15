import { toByteArray } from 'base64-js';
import { inflateSync, strFromU8 } from 'fflate';
import type { ReadingLanguage } from './regionalProse';

export type Translation = string | readonly string[];
export type EditionData = {
  index: string;
  page: (lang: ReadingLanguage, page: number) => string;
};
export const pageSize = 32;
type Kind = 'meaning' | 'label' | 'paragraphs';

// The compiler rejects collisions and conflicting readings. Include the kind,
// both original editions and paragraph boundaries, even for blank glosses.
export function editionKey(kind: Kind, hi: Translation, en: Translation) {
  const input = JSON.stringify([kind, hi, en]);
  let a = 2166136261;
  let b = 5381;
  for (let i = 0; i < input.length; i++) {
    a = Math.imul(a ^ input.charCodeAt(i), 16777619);
    b = Math.imul(b, 33) ^ input.charCodeAt(i);
  }
  return [a >>> 0, b >>> 0] as const;
}

// Binary search the packed directory without allocating a JS object per verse.
function locate(index: DataView, [a, b]: readonly [number, number]) {
  let lo = 0;
  let hi = index.byteLength / 12;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    const i = mid * 12;
    const delta = index.getUint32(i) - a || index.getUint32(i + 4) - b;
    if (!delta) return index.getUint32(i + 8);
    if (delta < 0) lo = mid + 1;
    else hi = mid;
  }
  return -1;
}

export function openEdition(data: EditionData) {
  const index = new DataView(toByteArray(data.index).buffer);
  const cache = new Map<string, (Translation | null)[]>();
  return (lang: ReadingLanguage, kind: Kind, hi: Translation, en: Translation) => {
    const offset = locate(index, editionKey(kind, hi, en));
    if (offset < 0) return undefined;
    const page = Math.floor(offset / pageSize);
    const key = lang + page;
    let rows = cache.get(key);
    if (!rows) {
      rows = JSON.parse(strFromU8(inflateSync(toByteArray(data.page(lang, page))))) as (Translation | null)[];
      if (cache.size >= 8) cache.delete(cache.keys().next().value!);
      cache.set(key, rows);
    }
    return rows[offset % pageSize] ?? undefined;
  };
}

// Metro substitutes a content-addressed module for release builds. Avoid even
// loading its directory until a regional reader needs a missing native field.
let lookup: ReturnType<typeof openEdition> | null | undefined;
export function regionalEdition(lang: ReadingLanguage, kind: 'meaning' | 'label', hi: string, en: string): string | undefined;
export function regionalEdition(lang: ReadingLanguage, kind: 'paragraphs', hi: readonly string[], en: readonly string[]): readonly string[] | undefined;
export function regionalEdition(lang: ReadingLanguage, kind: Kind, hi: Translation, en: Translation) {
  if (lookup === undefined) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- defer the embedded directory
    const data: EditionData | null = require('./regionalEditionData').edition;
    lookup = data ? openEdition(data) : null;
  }
  return lookup?.(lang, kind, hi, en);
}
