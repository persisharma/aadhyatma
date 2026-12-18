import assert from 'node:assert/strict';
import { test } from 'node:test';

import { computeKundali } from '../kundali';
import { divisionalPosition, divisionalSensitivity, divisionalView, type Division } from '../kundaliDivisions';
import corpus from './fixtures/kundali-swiss-ephemeris-150.json';

// BPHS ch. 6, vv. 12–14, worked forward from each of the twelve starting
// signs. One-based sign numbers in natal order Mesha through Meena.
// These rows are independent of both the implementation and Swiss positions.
const signs = {
  d9: [
    [1, 2, 3, 4, 5, 6, 7, 8, 9],
    [10, 11, 12, 1, 2, 3, 4, 5, 6],
    [7, 8, 9, 10, 11, 12, 1, 2, 3],
    [4, 5, 6, 7, 8, 9, 10, 11, 12],
  ],
  d10: [
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
    [10, 11, 12, 1, 2, 3, 4, 5, 6, 7],
    [3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    [12, 1, 2, 3, 4, 5, 6, 7, 8, 9],
    [5, 6, 7, 8, 9, 10, 11, 12, 1, 2],
    [2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
    [7, 8, 9, 10, 11, 12, 1, 2, 3, 4],
    [4, 5, 6, 7, 8, 9, 10, 11, 12, 1],
    [9, 10, 11, 12, 1, 2, 3, 4, 5, 6],
    [6, 7, 8, 9, 10, 11, 12, 1, 2, 3],
    [11, 12, 1, 2, 3, 4, 5, 6, 7, 8],
    [8, 9, 10, 11, 12, 1, 2, 3, 4, 5],
  ],
};

function expectedSign(degrees: number, division: Division) {
  const rows = signs[division];
  const row = rows[Math.floor(degrees / 30) % rows.length];
  return row[Math.floor((degrees % 30) * row.length / 30)] - 1;
}

function birth(iso: string, city = corpus.locations[0]) {
  const { latitude, longitude, elevation } = city;
  return computeKundali({
    date: new Date(iso), latitude, longitude, elevation, timezone: 'Asia/Kolkata',
  });
}

for (const division of ['d9', 'd10'] as const) {
  test(`${division} owns all starting edges and identifies the actual sign on the other side`, () => {
    const parts = signs[division][0].length;
    for (let i = 0; i < 12 * parts; i++) {
      const edge = i * 30 / parts;
      const sign = expectedSign(edge + 1, division);
      const previous = expectedSign((edge + 359) % 360, division);
      const at = divisionalPosition(edge, division);
      assert.equal(at.part, i % parts + 1);
      assert.equal(at.rashiIndex, sign);
      assert.equal(at.boundary?.adjacentRashiIndex, sign === previous ? undefined : previous);
      const before = divisionalPosition(edge - 1e-8, division);
      assert.equal(before.rashiIndex, previous);
      assert.equal(before.part, (i + parts - 1) % parts + 1);
      assert.equal(before.boundary?.adjacentRashiIndex, sign === previous ? undefined : sign);
      assert.equal(divisionalPosition(edge + 1e-8, division).rashiIndex, sign);
      assert.equal(divisionalPosition(edge + 0.012, division).boundary !== null, sign !== previous);
      assert.equal(divisionalPosition(edge + 0.012001, division).boundary, null);
    }
    for (const turn of [-360, 360, 720]) {
      assert.deepEqual(divisionalPosition(turn, division), divisionalPosition(0, division));
    }
    assert.throws(() => divisionalPosition(NaN, division), /Invalid longitude/);
  });

  test(`${division} uses its own Lagna and all nine Swiss positions in 150 charts without changing D1`, () => {
    const origins = new Set<number>();
    for (const { dateUtc, expected } of corpus.instants) {
      for (const city of corpus.locations) {
        const chart = birth(dateUtc, city);
        const original = JSON.stringify(chart);
        const view = divisionalView(chart, division);
        const lagna = expectedSign(expected.lagnaByCity[city.id as keyof typeof expected.lagnaByCity], division);
        origins.add(lagna);
        assert.equal(view.lagna.rashiIndex, lagna);
        assert.deepEqual(view.houses, Array.from({ length: 12 }, (_, i) => (lagna + i) % 12));
        assert.deepEqual(view.placements.map(p => p.graha), Object.keys(expected.grahas));
        for (const placement of view.placements) {
          const sign = expectedSign(expected.grahas[placement.graha].longitude, division);
          assert.equal(placement.rashiIndex, sign);
          assert.equal(view.houses[placement.house - 1], sign);
        }
        assert.equal('vimshottari' in view, false);
        assert.equal(JSON.stringify(chart), original);
      }
    }
    assert.equal(origins.size, 12);
  });
}

test('sensitivity compares both endpoints and includes house-only changes for stable signs', () => {
  const chart = birth('2000-01-01T18:30:00Z'); // IST midnight
  const before = JSON.stringify(chart);
  const { d9, d10 } = divisionalSensitivity(chart, 1);
  assert.deepEqual(d9.map(e => e.offsetMinutes), [-1, 1]);
  assert.equal(d9[0].date.toISOString(), '2000-01-01T18:29:00.000Z');
  assert.deepEqual(d9[0].placements, []);
  assert.equal(d9[1].lagnaChanged, true);
  assert.equal(d9[1].lagnaRashiIndex, 0);
  assert.equal(d9[1].placements.length, 9);
  assert.ok(d9[1].placements.every(p => !p.signChanged && p.houseChanged));
  assert.deepEqual(d10[0].placements, []);
  assert.equal(JSON.stringify(chart), before);
  assert.throws(() => divisionalSensitivity(chart, 0), /positive whole/);
});

test('offset sign and house changes agree with fresh endpoint charts on both grids', () => {
  for (const { dateUtc } of corpus.instants) {
    const chart = birth(dateUtc);
    const review = divisionalSensitivity(chart, 15);
    for (const division of ['d9', 'd10'] as const) {
      const natal = divisionalView(chart, division);
      for (const endpoint of review[division]) {
        const actual = divisionalView(birth(endpoint.date.toISOString()), division);
        assert.equal(endpoint.lagnaRashiIndex, actual.lagna.rashiIndex);
        assert.deepEqual(endpoint.placements, actual.placements.flatMap(({ graha, rashiIndex, house }, i) => {
          const signChanged = natal.placements[i].rashiIndex !== rashiIndex;
          const houseChanged = natal.placements[i].house !== house;
          return signChanged || houseChanged ? [{ graha, rashiIndex, house, signChanged, houseChanged }] : [];
        }));
      }
    }
  }
});

test('near-edge model disagreements are flagged independently of birth-time changes', () => {
  // Pinned Swiss longitudes from four 3,000-chart audits (seeds 20261216–19).
  // A future accuracy improvement may resolve a disagreement. Do not require it to persist.
  const cases = [
    ['d10', '1979-09-13T02:46Z', 'saturn', 143.9999377837069],
    ['d9', '2025-11-18T06:49Z', 'venus', 199.9998599316888],
    ['d10', '2009-06-11T13:05Z', 'jupiter', 303.001582114419],
    ['d10', '2018-06-30T23:44Z', 'mars', 285.0003519773437],
    ['d9', '2019-02-28T10:09Z', 'mercury', 333.3329553283014],
    ['d10', '2016-01-08T16:35Z', 'mercury', 275.9983694070925],
    ['d9', '2010-08-09T13:35Z', 'mercury', 139.9993015182393],
    ['d9', '2019-04-22T20:04Z', 'jupiter', 239.99939352794362],
    ['d10', '2019-04-22T20:04Z', 'jupiter', 239.99939352794362],
    ['d10', '1976-11-01T22:06Z', 'moon', 320.99983665828756],
  ] as const;
  for (const [division, utc, body, swiss] of cases) {
    const chart = birth(utc);
    const position = divisionalView(chart, division).placements.find(p => p.graha === body)!;
    assert.ok(position.boundary);
    const expected = expectedSign(swiss, division);
    assert.ok(position.rashiIndex === expected || position.boundary.adjacentRashiIndex === expected);
  }
  const saturn = divisionalSensitivity(birth('1979-09-13T02:46Z'), 1).d10;
  assert.deepEqual(saturn.map(e => e.placements.some(p => p.graha === 'saturn' && p.signChanged)), [true, false]);
  const jupiter = divisionalSensitivity(birth('2009-06-11T13:05Z'), 1).d10;
  assert.ok(jupiter.every(e => !e.placements.some(p => p.graha === 'jupiter' && p.signChanged)));
});
