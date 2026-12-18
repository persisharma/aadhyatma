import {
  computeWholeSignHouses,
  houseForRashi,
  type Graha,
  type KundaliChart,
} from './kundali';
import { birthTimeSensitivity } from './kundaliViews';
import { grids, segmentIndex } from './zodiacSegments';

export type Division = 'd9' | 'd10';
const REVIEW_BAND = 0.012;
const gridFor = { d9: 'pada', d10: 'd10' } as const;

// BPHS 6.12–14. Count signs forward, including the starting sign.
// Zero-based signs: Mesha is 0 (an odd sign in the traditional count).
function signForSegment(segment: number, division: Division): number {
  const parts = division === 'd9' ? 9 : 10;
  const sign = Math.floor(segment / parts);
  const offset = division === 'd9'
    ? [0, 8, 4][sign % 3] // movable, fixed, dual
    : sign % 2 === 0 ? 0 : 8;
  return (sign + offset + segment % parts) % 12;
}

/** A position in a divisional chart, never a replacement for the natal position. */
export function divisionalPosition(longitude: number, division: Division) {
  const grid = gridFor[division];
  const count = grids[grid];
  const segment = segmentIndex(longitude, grid);
  const remainder = longitude % 360;
  const degrees = remainder < 0 ? remainder + 360 : remainder || 0; // normalise -0
  const start = segment * 360 / count;
  const end = (segment + 1) * 360 / count;
  const fromStart = degrees - start;
  const toEnd = end - degrees;
  const nearEdge = degrees <= start + REVIEW_BAND || degrees >= end - REVIEW_BAND;
  const rashiIndex = signForSegment(segment, division);
  const neighbour = (segment + (fromStart < toEnd ? -1 : 1) + count) % count;
  const adjacentRashiIndex = signForSegment(neighbour, division);
  return {
    rashiIndex,
    part: segment % (count / 12) + 1,
    // Same angular review band as D1, measured on the original longitude.
    // D10 can skip signs or retain the same one at a natal sign boundary.
    boundary: nearEdge && adjacentRashiIndex !== rashiIndex
      ? { distanceDegrees: Math.min(fromStart, toEnd), adjacentRashiIndex } : null,
  };
}

export function divisionalView(chart: KundaliChart, division: Division) {
  const lagna = divisionalPosition(chart.lagnaLongitude, division);
  return {
    division,
    lagna,
    houses: computeWholeSignHouses(lagna.rashiIndex),
    placements: chart.grahas.map(({ graha, siderealLongitude }) => {
      const position = divisionalPosition(siderealLongitude, division);
      return { graha, ...position, house: houseForRashi(position.rashiIndex, lagna.rashiIndex) };
    }),
  };
}

/** Reuse one comparison for both charts. A change in Lagna moves even sign-stable grahas. */
function compareEndpoints(
  view: ReturnType<typeof divisionalView>,
  endpoints: ReturnType<typeof birthTimeSensitivity>,
) {
  return endpoints.map(({ offsetMinutes, date, changes }) => {
    const shifted = new Map<Graha | 'lagna', number>();
    for (const change of changes) {
      if (change.grid === gridFor[view.division]) {
        shifted.set(change.body, signForSegment(change.shifted, view.division));
      }
    }
    const lagnaRashiIndex = shifted.get('lagna') ?? view.lagna.rashiIndex;
    const placements = view.placements.flatMap(({ graha, rashiIndex, house }) => {
      const nextSign = shifted.get(graha) ?? rashiIndex;
      const nextHouse = houseForRashi(nextSign, lagnaRashiIndex);
      return nextSign === rashiIndex && nextHouse === house ? [] : [{
        graha, rashiIndex: nextSign, house: nextHouse,
        signChanged: nextSign !== rashiIndex, houseChanged: nextHouse !== house,
      }];
    });
    return {
      offsetMinutes, date, lagnaRashiIndex,
      lagnaChanged: lagnaRashiIndex !== view.lagna.rashiIndex,
      placements,
    };
  });
}

/** Compute the two instants once, always for the same person as the natal views. */
export function divisionalSensitivity(chart: KundaliChart, minutes: number) {
  const endpoints = birthTimeSensitivity(chart, minutes);
  return {
    d9: compareEndpoints(divisionalView(chart, 'd9'), endpoints),
    d10: compareEndpoints(divisionalView(chart, 'd10'), endpoints),
  };
}
