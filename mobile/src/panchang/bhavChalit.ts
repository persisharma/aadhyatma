import { e_tilt, MakeTime, SiderealTime } from 'astronomy-engine';

import type { KundaliChart, KundaliInput } from './kundali';
import { apparentLahiri } from './lahiri';

const DEG = Math.PI / 180;

function wrap(angle: number) {
  if (!Number.isFinite(angle)) throw new RangeError('Invalid longitude');
  const remainder = angle % 360;
  return remainder < 0 ? remainder + 360 : remainder || 0;
}

function midheaven({ date, longitude }: KundaliInput) {
  const time = MakeTime(date);
  const theta = (SiderealTime(time) * 15 + longitude) * DEG;
  // Project the upper meridian's right ascension onto the true ecliptic
  // of date, then use the same apparent equinox as the natal Lagna.
  const epsilon = e_tilt(time).tobl * DEG;
  const tropical = Math.atan2(Math.sin(theta), Math.cos(theta) * Math.cos(epsilon));
  return wrap(tropical / DEG - apparentLahiri(time));
}

type Bhava = {
  house: number;
  start: number;
  centre: number;
  end: number;
};

/** Sripati madhyas and sandhis, in sidereal degrees. Indian birth locations only. */
export function sripatiHouses(lagna: number, mc: number): readonly Bhava[] {
  const anchors = [wrap(lagna), wrap(mc + 180), wrap(lagna + 180), wrap(mc)];
  const quadrant = wrap(anchors[0] - anchors[3]);
  if (quadrant <= 0 || quadrant >= 180) throw new RangeError('Invalid Lagna and MC order');

  const centres = anchors.flatMap((start, i) => {
    const step = wrap(anchors[(i + 1) % 4] - start) / 3;
    return [start, wrap(start + step), wrap(start + 2 * step)];
  });
  // Compute each shared edge just once. The two sides of an angular
  // house can come from different quadrants and need not be equal.
  const starts = centres.map((centre, i) => {
    const previous = centres[(i + 11) % 12];
    return wrap(previous + wrap(centre - previous) / 2);
  });
  return centres.map((centre, i) => ({
    house: i + 1, start: starts[i], centre, end: starts[(i + 1) % 12],
  }));
}

export function bhavaForLongitude(houses: readonly Bhava[], longitude: number): number {
  const angle = wrap(longitude);
  const found = houses.find(({ start, end }) => start < end
    ? angle >= start && angle < end
    : angle >= start || angle < end);
  if (!found) throw new RangeError('Incomplete house boundaries');
  return found.house;
}

/** Comparison only. Keep D1 grahas intact for dignity, readings and reports. */
export function bhavChalitView(chart: KundaliChart) {
  const mc = midheaven(chart.input);
  const houses = sripatiHouses(chart.lagnaLongitude, mc);
  return {
    system: 'sripati' as const,
    midheaven: mc,
    houses,
    placements: chart.grahas.map(({ graha, siderealLongitude, rashiIndex, house }) => ({
      graha, siderealLongitude, rashiIndex, natalHouse: house,
      chalitHouse: bhavaForLongitude(houses, siderealLongitude),
    })),
  };
}
