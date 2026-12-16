import {
  computeLagna,
  computeWholeSignHouses,
  getSiderealPlanetLongitude,
  houseForRashi,
  type Graha,
  type KundaliChart,
} from './kundali';

export type ChartOrigin = 'lagna' | 'moon' | 'sun';

// Deliberately narrower than KundaliChart. A rotated house must never become
// a natal placement in reports, Dasha, yogas or saved-profile guidance.
export function wholeSignView(chart: KundaliChart, origin: ChartOrigin) {
  const firstSign = origin === 'lagna'
    ? chart.lagnaRashiIndex
    : chart.grahas.find(g => g.graha === origin)?.rashiIndex;
  if (firstSign === undefined) throw new Error(`Missing chart origin: ${origin}`);

  return {
    origin,
    houses: computeWholeSignHouses(firstSign),
    lagnaHouse: houseForRashi(chart.lagnaRashiIndex, firstSign),
    placements: chart.grahas.map(({ graha, rashiIndex, siderealLongitude }) => ({
      graha, rashiIndex, siderealLongitude, house: houseForRashi(rashiIndex, firstSign),
    })),
  };
}

// Equal sectors only. 108 is both the pada grid and the D9 segment grid.
// Segment number is not the rashi in a divisional chart.
const grids = { rashi: 12, nakshatra: 27, pada: 108, d10: 120, d60: 720 } as const;
type Grid = keyof typeof grids;

export function segmentIndex(longitude: number, grid: Grid): number {
  if (!Number.isFinite(longitude)) throw new RangeError('Invalid longitude');
  const remainder = longitude % 360;
  const degrees = remainder < 0 ? remainder + 360 : remainder;
  const count = grids[grid];
  // Compare to the rational edge itself. Dividing by a rounded sector width
  // can put an exact edge in the previous sector (e.g. 7 * 360 / 27).
  const index = Math.min(count - 1, Math.floor(degrees * count / 360));
  if (degrees < index * 360 / count) return index - 1;
  if (index + 1 < count && degrees >= (index + 1) * 360 / count) return index + 1;
  return index || 0; // normalize -0 at a negative full turn
}

type SegmentChange = {
  body: Graha | 'lagna';
  grid: Grid;
  natal: number;
  shifted: number;
};

/** Compare two specific instants to birth on demand. No claim about intervening instants. */
export function birthTimeSensitivity(chart: KundaliChart, minutes: number) {
  if (!Number.isSafeInteger(minutes) || minutes <= 0) {
    throw new RangeError('Expected a positive whole number of minutes');
  }
  return [-minutes, minutes].map(offsetMinutes => {
    const date = new Date(chart.input.date.getTime() + offsetMinutes * 60_000);
    const changes: SegmentChange[] = [];
    function compare(body: SegmentChange['body'], before: number, after: number) {
      for (const grid of Object.keys(grids) as Grid[]) {
        const natal = segmentIndex(before, grid);
        const shifted = segmentIndex(after, grid);
        if (natal !== shifted) changes.push({ body, grid, natal, shifted });
      }
    }
    compare('lagna', chart.lagnaLongitude, computeLagna({ ...chart.input, date }));
    for (const { graha, siderealLongitude } of chart.grahas) {
      compare(graha, siderealLongitude, getSiderealPlanetLongitude(graha, date));
    }
    return { offsetMinutes, date, changes };
  });
}
