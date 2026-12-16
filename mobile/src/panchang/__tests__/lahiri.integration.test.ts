import assert from 'node:assert/strict';
import { test } from 'node:test';

import { activePerson, birthProfileToInput, parseStoredRoster, serializeRoster } from '../birthProfiles';
import { getSiderealMoonLng, getSiderealSunLng } from '../engine';
import { matchesRuleOnDate } from '../festivalEngine';
import { OBSERVANCE_RULES } from '../festivals';
import { birthTimeSensitivity, rashiBoundaryReview } from '../kundaliViews';
import { computeGocharSnapshot, findNextIngress } from '../gochar';
import { calculateExactGunaMilan, classifyMoonLongitude } from '../gunaMilan';
import { janmaNakshatraIndex } from '../janmaTithi';
import {
  ascendantSiderealLongitude, computeKundali, computeRashiTransits, computeVimshottariDasha,
  DASHA_ORDER, getSiderealPlanetLongitude,
} from '../kundali';
import { calculateNamkaran, charanaOf } from '../namkaran';
import { PRECOMPUTED_OBSERVANCES } from '../precomputedObservances';
import { janmaFromMoonLongitude } from '../taraChandraBala';
import ingress from './fixtures/kundali-swiss-ingress.json';

test('a saved IST birth near the Virgo exit has one Moon across all consumers', () => {
  const person = { id: 'edge', cityId: 'mumbai', date: '2025-10-21', time: '09:36' };
  const stored = serializeRoster({ people: [person], activeId: person.id });
  const { roster } = parseStoredRoster(stored);
  const saved = activePerson(roster)!;
  assert.deepEqual(saved, person);
  const input = birthProfileToInput(saved);
  const reference = ingress.find(i => i.graha === 'moon')!;
  assert.equal(input.date.toISOString(), reference.dateUtc);
  assert.ok(reference.longitude < 180 && reference.longitude > 179.99);
  const chart = computeKundali(input);
  assert.deepEqual(chart, computeKundali(birthProfileToInput(person)));
  const moon = chart.grahas.find(g => g.graha === 'moon')!;
  assert.equal(moon.siderealLongitude, getSiderealMoonLng(input.date));
  assert.deepEqual([moon.rashiIndex, moon.nakshatraIndex, moon.pada], [5, 13, 2]);
  assert.equal(chart.vimshottari[0].lord, 'mars');
  assert.equal(janmaNakshatraIndex(saved), 13);
  assert.deepEqual(janmaFromMoonLongitude(moon.siderealLongitude), { rashiIndex: 5, nakshatraIndex: 13 });
  const name = calculateNamkaran({ kind: 'instant', at: input.date });
  assert.ok(name.kind === 'exact');
  assert.equal(name.candidate.rashiIndex, 5);
  assert.equal(name.candidate.entry.charanaIndex, 53);
  const { groom, bride } = calculateExactGunaMilan(person, { ...person, time: '09:37' });
  assert.deepEqual([groom.rashiIndex, groom.nakshatraIndex, groom.padaIndex], [5, 13, 1]);
  assert.equal(bride.rashiIndex, 6);
  const snapshot = computeGocharSnapshot(chart, input.date);
  assert.equal(snapshot.janmaRashiIndex, 5);
  assert.deepEqual(snapshot.transits.map(t => t.houseFromMoon), computeRashiTransits(input.date, 5).map(t => t.house));
  assert.deepEqual(JSON.parse(serializeRoster(roster)), JSON.parse(stored));
});

test('continuous at both civil and UTC New Year, including the Muhurat Lagna sweep', () => {
  for (const boundary of ['2026-01-01T00:00:00+05:30', '2026-01-01T00:00:00Z']) {
    const date = new Date(boundary);
    const before = new Date(date.getTime() - 1000);
    for (const [graha, read] of [['moon', getSiderealMoonLng], ['sun', getSiderealSunLng]] as const) {
      assert.equal(read(date), getSiderealPlanetLongitude(graha, date));
      const motion = read(date) - read(before);
      assert.ok(motion > 0 && motion < 0.001);
    }
    const chart = computeKundali({ date, latitude: 23.1765, longitude: 75.7885, timezone: 'Asia/Kolkata' });
    assert.ok(Math.abs(chart.lagnaLongitude - ascendantSiderealLongitude(date, 23.1765, 75.7885)) < 1e-10);
  }
});

test('exact pada edges agree in naming, matching, personal Muhurat and Dasha balance', () => {
  const birth = new Date('2000-01-01T12:00:00Z');
  for (let i = 0; i <= 108; i++) {
    const edge = i * 360 / 108;
    const nak = Math.floor(i / 4) % 27;
    const match = classifyMoonLongitude(edge);
    assert.deepEqual([match.nakshatraIndex, match.padaIndex], [nak, i % 4]);
    assert.equal(charanaOf(edge), i % 108);
    assert.equal(janmaFromMoonLongitude(edge).nakshatraIndex, nak);
    if (i % 4 === 0) {
      const [first] = computeVimshottariDasha(edge, birth);
      assert.equal(first.lord, DASHA_ORDER[nak % 9]);
      assert.equal(first.start.getTime(), birth.getTime());
    }
  }
});

test('live Ujjain rules and both bundled calendars follow IST ingress and sunrise', () => {
  // Drik solar transit dates and Swiss sunrise Moon positions in KUNDALI_VERIFICATION.md.
  for (const [id, iso] of [
    ['vrishabha-sankranti', '2025-05-15'],
    ['karka-sankranti', '2030-07-17'],
    ['karthigai-vrat', '2031-10-05'],
  ]) {
    const rule = OBSERVANCE_RULES.find(r => r.id === id)!;
    const [year, month, day] = iso.split('-').map(Number);
    for (const system of ['amanta', 'purnimant'] as const) {
      const days = PRECOMPUTED_OBSERVANCES[`${system}:${year}`];
      for (const delta of [-1, 0]) {
        const date = new Date(year, month - 1, day + delta);
        const key = iso.slice(0, 8) + String(day + delta).padStart(2, '0');
        assert.equal(matchesRuleOnDate(rule, date, system), delta === 0, id);
        assert.equal(days.some(([ruleId, d]) => ruleId === id && d === key), delta === 0, id);
      }
    }
  }
});

test('retrograde Saturn remains in Meena at the holdout birth, then returns to Kumbha', () => {
  const input = birthProfileToInput({ cityId: 'chennai', date: '1966-11-03', time: '11:45' });
  const chart = computeKundali(input);
  const saturn = chart.grahas.find(g => g.graha === 'saturn')!;
  assert.equal(saturn.retrograde, true);
  assert.equal(saturn.rashiIndex, 11);
  assert.equal(chart.houses[saturn.house - 1], 11);
  const review = rashiBoundaryReview(chart).find(r => r.body === 'saturn')!;
  assert.equal(review.adjacentRashiIndex, 10);
  assert.ok(review.distanceDegrees > 0 && review.distanceDegrees < 0.001);
  const changed = (minutes: number) => birthTimeSensitivity(chart, minutes)
    .flatMap(s => s.changes.filter(c => c.grid === 'rashi' && c.body === 'saturn'));
  assert.deepEqual(changed(1), []);
  assert.deepEqual(changed(11), [{ body: 'saturn', grid: 'rashi', natal: 11, shifted: 10 }]);
});

test('Gochar brackets both directions of Saturn motion at the same instant as Kundali', () => {
  // Independently bisected Swiss SIDM_LAHIRI crossings. Compare ingress timing
  // separately from sign equality at the original chart and fixture instants.
  for (const [utc, from, to] of [
    ['1966-11-03T06:25:28.150Z', 11, 10],
    ['2025-03-29T16:15:09.163Z', 10, 11],
  ] as const) {
    const event = findNextIngress('saturn', new Date(Date.parse(utc) - 3_600_000), 1)!;
    assert.deepEqual([event.fromRashiIndex, event.toRashiIndex], [from, to]);
    assert.ok(Math.abs(event.at.getTime() - Date.parse(utc)) < 60_000);
    for (const [offset, sign] of [[-1, from], [0, to]]) {
      const longitude = getSiderealPlanetLongitude('saturn', new Date(event.at.getTime() + offset));
      assert.equal(Math.floor(longitude / 30), sign);
    }
  }
});

test('the minute straddling the direct Saturn crossing is explicitly sensitive', () => {
  const chart = computeKundali(birthProfileToInput({
    cityId: 'chennai', date: '2025-03-29', time: '21:45',
  }));
  // Swiss SIDM_LAHIRI gives 329.999987° at 16:15 UTC. Keep the reference
  // visible even if a future refinement moves our crossing into the next minute.
  const swiss = 329.99998719109834;
  const saturn = chart.grahas.find(g => g.graha === 'saturn')!;
  assert.ok(Math.abs(saturn.siderealLongitude - swiss) < 0.0001);
  const review = rashiBoundaryReview(chart).find(r => r.body === 'saturn')!;
  assert.equal(review.rashiIndex, Math.floor(saturn.siderealLongitude / 30));
  const possible = new Set([review.rashiIndex, review.adjacentRashiIndex]);
  assert.deepEqual(possible, new Set([10, 11]));
  const [before, after] = birthTimeSensitivity(chart, 1).map(sample =>
    sample.changes.find(c => c.body === 'saturn' && c.grid === 'rashi')?.shifted ?? review.rashiIndex
  );
  assert.deepEqual([before, after], [10, 11]);
});
