import { indiaDateKey, type KundaliChart } from './kundali';
import { CHARANA_TABLE } from './namkaranConvention';

// 27 nakshatras × 4 quarters = 12 signs × 9 quarters. A Latin spelling
// can refer to distinct sounds, so never collapse this list into a map.
export const nameSounds = CHARANA_TABLE.flatMap(({ charanaIndex, nakshatraIndex, pada, syllables }) =>
  syllables.map((s) => ({
    ...s,
    charanaIndex,
    nakshatraIndex,
    pada,
    sign: Math.floor(charanaIndex / 9),
  }))
);

export function matchNameSound(input: string) {
  const q = input.trim().normalize().toLowerCase();
  return nameSounds.filter((s) => s.latin.toLowerCase() === q || s.hi.normalize() === q);
}

/** Invalidate sheets and scroll state for a changed chart, even on a same-ID edit. */
export function kundaliViewKey(id: string | null, chart: KundaliChart, at: Date) {
  const { date, latitude, longitude, elevation } = chart.input;
  return [id, date.getTime(), latitude, longitude, elevation, indiaDateKey(at)].join('|');
}
