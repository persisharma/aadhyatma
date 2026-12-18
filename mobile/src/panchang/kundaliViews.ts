import { grids, segmentIndex, type Grid } from './zodiacSegments';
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

// Diagnostic review band from the external angular gate, not a confidence
// interval. A slow planet can be close in angle without moving signs in a minute.
// Keep this separate from birthTimeSensitivity and from all house assignments.
export function rashiBoundaryReview(chart: KundaliChart) {
  const placements = [
    { graha: 'lagna' as const, siderealLongitude: chart.lagnaLongitude },
    ...chart.grahas,
  ];
  return placements.flatMap(({ graha, siderealLongitude }) => {
    const rashiIndex = segmentIndex(siderealLongitude, 'rashi');
    const within = siderealLongitude - rashiIndex * 30;
    const distanceDegrees = Math.min(within, 30 - within);
    if (distanceDegrees > 0.012) return [];
    const adjacentRashiIndex = (rashiIndex + (within < 15 ? 11 : 1)) % 12;
    return [{ body: graha, rashiIndex, adjacentRashiIndex, distanceDegrees }];
  });
}
