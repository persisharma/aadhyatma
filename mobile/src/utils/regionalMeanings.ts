import { regionalEdition } from './regionalEdition';
/** Carry only authored fields across reader, search and share boundaries.
 * Some source types have no regional edition. Do not persist a script fallback. */
export type RegionalMeanings = {
  meaningGu?: string;
  meaningKn?: string;
  meaningMr?: string;
  meaningTe?: string;
};

export function regionalMeanings(row: object): RegionalMeanings {
  const fields: RegionalMeanings = {};
  for (const key of ['meaningGu', 'meaningKn', 'meaningMr', 'meaningTe'] as const) {
    if (!Object.prototype.hasOwnProperty.call(row, key)) continue;
    const text = (row as RegionalMeanings)[key];
    if (typeof text === 'string' && text.trim()) fields[key] = text;
  }
  return fields;
}

export type RegionalBody = Partial<Record<'gu' | 'kn' | 'mr' | 'te', readonly string[]>>;

/** Garud Puran stores its paragraphs twice. Only project a meaning onto the
 * actual body when both source fields and every paragraph boundary agree. */
export function regionalBody(
  row: object,
  hi: readonly string[],
  en: readonly string[]
): RegionalBody {
  const source = row as { meaningHi?: string; meaningEn?: string };
  if (source.meaningHi !== hi.join('\n\n') || source.meaningEn !== en.join('\n\n')) return {};
  const fields = regionalMeanings(row);
  const body: RegionalBody = {};
  for (const [lang, text] of [
    ['gu', fields.meaningGu], ['kn', fields.meaningKn], ['mr', fields.meaningMr], ['te', fields.meaningTe],
  ] as const) {
    const value = text ?? regionalEdition(lang, 'meaning', source.meaningHi, source.meaningEn);
    const parts = value?.split('\n\n');
    if (parts && parts.length === hi.length && parts.length === en.length && parts.every(p => p.trim())) {
      body[lang] = parts;
    }
  }
  return body;
}
