import assert from 'node:assert/strict';
import { test } from 'node:test';

import { computeKundali } from '../kundali';
import { birthTimeSensitivity, wholeSignView } from '../kundaliViews';
import { segmentIndex } from '../zodiacSegments';
import { charanaOf } from '../namkaran';
import corpus from './fixtures/kundali-swiss-ephemeris-150.json';

function birth(iso: string, location = corpus.locations[0]) {
  const { latitude, longitude, elevation } = location;
  return computeKundali({
    date: new Date(iso), latitude, longitude, elevation, timezone: 'Asia/Kolkata',
  });
}

test('whole-sign projections preserve D1 and invert correctly for all 150 reference charts', () => {
  for (const instant of corpus.instants) {
    for (const city of corpus.locations) {
      const chart = birth(instant.dateUtc, city);
      const before = JSON.stringify(chart);
      for (const origin of ['lagna', 'moon', 'sun'] as const) {
        const view = wholeSignView(chart, origin);
        const expected = instant.expected;
        const first = origin === 'lagna' ? chart.lagnaRashiIndex
          : Math.floor(expected.grahas[origin].longitude / 30);
        assert.equal(view.origin, origin);
        assert.deepEqual(view.houses, Array.from({ length: 12 }, (_, i) => (first + i) % 12));
        assert.equal(view.houses[view.lagnaHouse - 1], chart.lagnaRashiIndex);
        assert.equal(view.placements.length, 9);
        for (const [i, item] of view.placements.entries()) {
          const natal = chart.grahas[i];
          assert.equal(item.graha, natal.graha);
          assert.equal(item.siderealLongitude, natal.siderealLongitude);
          assert.equal(item.rashiIndex, natal.rashiIndex);
          assert.equal(view.houses[item.house - 1], natal.rashiIndex);
          if (origin === 'lagna') assert.equal(item.house, natal.house);
          if (item.graha === origin) assert.equal(item.house, 1);
        }
      }
      assert.equal(JSON.stringify(chart), before);
    }
  }
});

test('coincident Sun and Moon origins retain distinct labels, missing origins fail explicitly', () => {
  const chart = birth('2024-04-08T18:30:00Z');
  const sun = wholeSignView(chart, 'sun');
  const moon = wholeSignView(chart, 'moon');
  assert.equal(sun.origin, 'sun');
  assert.equal(moon.origin, 'moon');
  assert.deepEqual(sun.houses, moon.houses);
  assert.deepEqual(sun.placements, moon.placements);
  assert.throws(() => wholeSignView({ ...chart, grahas: [] }, 'sun'), /Missing chart origin/);
});

test('equal sectors own their starting edge, including wrap and every nakshatra and pada', () => {
  const grids = { rashi: 12, nakshatra: 27, pada: 108, d10: 120, d60: 720 } as const;
  for (const grid of Object.keys(grids) as (keyof typeof grids)[]) {
    const count = grids[grid];
    for (let i = 0; i < count; i++) {
      const edge = i * 360 / count;
      assert.equal(segmentIndex(edge - 1e-8, grid), (i + count - 1) % count);
      assert.equal(segmentIndex(edge, grid), i);
      assert.equal(segmentIndex(edge + 1e-8, grid), i);
      if (grid === 'pada') {
        assert.equal(charanaOf(edge), i);
        assert.equal(segmentIndex(edge, 'nakshatra'), Math.floor(i / 4));
        assert.equal(segmentIndex(edge, 'rashi'), Math.floor(i / 9));
      }
    }
    for (const turn of [-720, -360, 360, 720]) assert.equal(segmentIndex(turn, grid), 0);
    assert.throws(() => segmentIndex(NaN, grid), /Invalid longitude/);
  }
});

test('birth sensitivity checks both endpoints, crosses IST midnight and preserves the input', () => {
  const chart = birth('2000-01-01T18:30:00Z');
  const before = JSON.stringify(chart);
  const [earlier, later] = birthTimeSensitivity(chart, 1);
  assert.equal(earlier.date.toISOString(), '2000-01-01T18:29:00.000Z');
  assert.equal(later.date.toISOString(), '2000-01-01T18:31:00.000Z');
  assert.equal(earlier.offsetMinutes, -1);
  assert.equal(later.offsetMinutes, 1);
  assert.deepEqual(earlier.changes, []);
  assert.deepEqual(later.changes.filter(c => c.grid === 'pada'), [
    { body: 'lagna', grid: 'pada', natal: 47, shifted: 48 },
  ]);
  assert.equal(JSON.stringify(chart), before);
  for (const invalid of [0, -1, 0.5, NaN, Infinity]) {
    assert.throws(() => birthTimeSensitivity(chart, invalid), /positive whole/);
  }
});

test('a crossing on the earlier side is reported for a graha, independently of Lagna', () => {
  // Swiss places the Sun just short of 330° at 19:20 UTC. Start ten minutes later.
  const chart = birth('1987-03-14T19:30:00Z');
  const [earlier, later] = birthTimeSensitivity(chart, 10);
  const sun = (change: typeof earlier.changes[number]) => change.body === 'sun' && change.grid === 'rashi';
  assert.deepEqual(earlier.changes.filter(sun), [{ body: 'sun', grid: 'rashi', natal: 11, shifted: 10 }]);
  assert.equal(later.changes.some(sun), false);
});
