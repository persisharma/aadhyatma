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
