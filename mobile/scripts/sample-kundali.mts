// Development only. The reference process supplies synthetic inputs, never expected outputs.
import { readFileSync } from 'node:fs';
import { computeKundali, computeLagna } from '../src/panchang/kundali';

type Sample = { dateUtc: string; latitude: number; longitude: number; elevation: number };
const samples: Sample[] = JSON.parse(readFileSync(0, 'utf8'));
const rows = samples.map(({ dateUtc, ...location }) => {
  const input = { ...location, date: new Date(dateUtc), timezone: 'Asia/Kolkata' as const };
  const chart = computeKundali(input);
  return {
    dateUtc,
    ayanamsa: chart.ayanamsa,
    positions: {
      lagna: chart.lagnaLongitude,
      ...Object.fromEntries(chart.grahas.map(g => [g.graha, g.siderealLongitude])),
    },
    later: computeLagna({ ...input, date: new Date(input.date.getTime() + 60_000) }),
  };
});
process.stdout.write(JSON.stringify(rows));
