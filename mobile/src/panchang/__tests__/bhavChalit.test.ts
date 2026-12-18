import assert from 'node:assert/strict';
import { test } from 'node:test';

import { bhavaForLongitude, bhavChalitView, sripatiHouses } from '../bhavChalit';
import { computeKundali } from '../kundali';
import { dignityOf, dignityOfPosition } from '../kundaliBasis';
import { buildKundaliReport } from '../kundaliReport';
import { wholeSignView } from '../kundaliViews';
import reference from './fixtures/kundali-sripati.json';
import corpus from './fixtures/kundali-swiss-ephemeris-150.json';

test('unequal quadrants, angular houses and the 12 → 1 sandhi', () => {
  // MC → Lagna spans 60°, Lagna → IC spans 120°. The first house
  // extends 10° before Lagna and 20° after it.
  const houses = sripatiHouses(5, 305);
  assert.deepEqual(houses.map(h => h.centre), [5, 45, 85, 125, 145, 165, 185, 225, 265, 305, 325, 345]);
  assert.deepEqual(houses.map(h => h.start), [355, 25, 65, 105, 135, 155, 175, 205, 245, 285, 315, 335]);
  for (const angle of [-5, 355, -1, 0, 360, 720, 24.999999999]) {
    assert.equal(bhavaForLongitude(houses, angle), 1);
  }
  assert.equal(bhavaForLongitude(houses, 25), 2);
  assert.throws(() => bhavaForLongitude(houses, NaN), RangeError);
  for (const mc of [5, 185, 10, Infinity]) {
    assert.throws(() => sripatiHouses(5, mc), RangeError);
  }
});

test('each house owns its exact start, including the zero-degree edge in every house', () => {
  for (let i = 0; i < 12; i++) {
    const lagna = 15 - 30 * i;
    const houses = sripatiHouses(lagna, lagna - 90);
    assert.equal(houses[i].start, 0);
    assert.equal(bhavaForLongitude(houses, 360), i + 1);
    assert.equal(bhavaForLongitude(houses, -1e-10), i || 12);
  }
});

test('Swiss Lahiri MC, Porphyry centres, Sripati starts and nine houses across 150 charts', t => {
  const maxima = { mc: 0, centre: 0, start: 0 };
  let moved = 0;
  assert.equal(reference.length, 150);
  for (const instant of corpus.instants) {
    for (const city of corpus.locations) {
      const ref = reference.find(r => r.instant === instant.id && r.city === city.id);
      assert.ok(ref);
      const chart = computeKundali({ ...city, date: new Date(instant.dateUtc), timezone: 'Asia/Kolkata' });
      const before = JSON.stringify(chart);
      const view = bhavChalitView(chart);
      const check = (key: keyof typeof maxima, value: number, expected: number) => {
        assert.ok(value >= 0 && value < 360);
        const delta = Math.abs(value - expected);
        const error = Math.min(delta, 360 - delta);
        assert.ok(error <= 0.012, `${instant.id} ${city.id} ${key} error ${error}°`);
        maxima[key] = Math.max(maxima[key], error);
      };
      check('mc', view.midheaven, ref.mc);
      assert.equal(view.houses.length, 12);
      assert.equal(view.houses[0].centre, chart.lagnaLongitude);
      assert.equal(view.houses[9].centre, view.midheaven);
      for (const [i, h] of view.houses.entries()) {
        check('centre', h.centre, ref.centres[i]);
        check('start', h.start, ref.starts[i]);
        assert.equal(h.end, view.houses[(i + 1) % 12].start);
        assert.equal(bhavaForLongitude(view.houses, h.centre), i + 1);
        assert.equal(bhavaForLongitude(view.houses, h.start - 1e-10), i || 12);
        assert.equal(bhavaForLongitude(view.houses, h.start), i + 1);
        assert.equal(bhavaForLongitude(view.houses, h.start + 1e-10), i + 1);
      }
      assert.equal(view.placements.length, 9);
      for (const [i, p] of view.placements.entries()) {
        const natal = chart.grahas[i];
        assert.equal(p.graha, natal.graha);
        assert.equal(p.rashiIndex, natal.rashiIndex);
        assert.equal(p.siderealLongitude, natal.siderealLongitude);
        assert.equal(p.natalHouse, natal.house);
        assert.equal(dignityOf(p.graha, p.rashiIndex), dignityOfPosition(natal));
        // Independent lookup from Swiss graha and boundary longitudes.
        const angle = instant.expected.grahas[p.graha].longitude;
        const arcs: number[] = ref.starts.map(edge => (angle - edge + 360) % 360);
        assert.equal(p.chalitHouse, arcs.indexOf(Math.min(...arcs)) + 1, `${instant.id} ${city.id} ${p.graha}`);
        if (p.chalitHouse !== natal.house) moved++;
      }
      assert.equal(JSON.stringify(chart), before);
    }
  }
  assert.ok(moved > 0 && moved < 1350);
  t.diagnostic(`Maximum angular errors (degrees) ${JSON.stringify(maxima)}, ${moved}/1350 houses differ from D1`);
});

test('Chennai comparison retains all houses, including the disputed Meena Saturn', () => {
  const chart = computeKundali({
    date: new Date('1966-11-03T11:45:00+05:30'), latitude: 13.0827, longitude: 80.2707,
    timezone: 'Asia/Kolkata',
  });
  const { placements } = bhavChalitView(chart);
  assert.ok(placements.every(p => p.natalHouse === p.chalitHouse));
  assert.equal(placements.find(p => p.graha === 'saturn')?.rashiIndex, 11);
});

test('Ujjain moves three grahas without changing whole-sign readings, Dasha or the natal report', () => {
  const chart = computeKundali({
    date: new Date('1992-08-14T05:42:00+05:30'), ...corpus.locations.find(c => c.id === 'ujjain')!,
    timezone: 'Asia/Kolkata',
  });
  const meta = {
    name: null, birthDateLabelHi: '१४ अगस्त १९९२', birthDateLabelEn: '14 Aug 1992',
    birthTimeLabel: '05:42', cityNameHi: 'उज्जैन', cityNameEn: 'Ujjain',
  };
  const snapshot = () => JSON.stringify({
    natal: wholeSignView(chart, 'lagna'), dasha: chart.vimshottari,
    report: buildKundaliReport(chart, meta, new Date('2026-12-17T06:00:00+05:30')),
  });
  const before = snapshot();
  const moved = bhavChalitView(chart).placements.filter(p => p.natalHouse !== p.chalitHouse);
  assert.deepEqual(moved.map(p => [p.graha, p.natalHouse, p.chalitHouse]), [
    ['moon', 8, 7], ['rahu', 6, 5], ['ketu', 12, 11],
  ]);
  assert.equal(snapshot(), before);
});
