// Development only. The reference process supplies synthetic inputs, never expected outputs.
import { readFileSync } from 'node:fs';
import { e_tilt, MakeTime } from 'astronomy-engine';
import { computeKundali, computeLagna } from '../src/panchang/kundali';

type Sample = { dateUtc: string; latitude: number; longitude: number; elevation: number };
const samples: Sample[] = JSON.parse(readFileSync(0, 'utf8'));
const rows = samples.map(({ dateUtc, ...location }) => {
  const input = { ...location, date: new Date(dateUtc), timezone: 'Asia/Kolkata' as const };
  const chart = computeKundali(input);
  const time = MakeTime(input.date);
  return {
    dateUtc,
    ayanamsa: chart.ayanamsa,
    // Audit-only candidate. Use Swiss mean Lahiri at JD 2451545 UT as epoch,
    // retain the current annual rate and account for nutation separately.
    epochMean: 23.857092353708822 + 0.01396 * time.ut / 365.25,
    nutation: e_tilt(time).dpsi / 3600,
    positions: {
      lagna: chart.lagnaLongitude,
      ...Object.fromEntries(chart.grahas.map(g => [g.graha, g.siderealLongitude])),
    },
    later: computeLagna({ ...input, date: new Date(input.date.getTime() + 60_000) }),
  };
});
process.stdout.write(JSON.stringify(rows));
