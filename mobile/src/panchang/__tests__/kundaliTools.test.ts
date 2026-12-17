import test from 'node:test';
import assert from 'node:assert/strict';
import { nameSounds, matchNameSound } from '../kundaliTools';
import { CHARANA_TABLE } from '../namkaranConvention';

test('Naam Rashi retains all charanas and ambiguous Latin spellings', () => {
  assert.equal(nameSounds.length, CHARANA_TABLE.flatMap(c => c.syllables).length);
  for (const entry of nameSounds) {
    assert.ok(matchNameSound(entry.hi).includes(entry));
    assert.ok(matchNameSound(entry.latin.toUpperCase()).includes(entry));
    assert.equal(entry.sign, Math.floor(entry.charanaIndex / 9));
  }
  const results = matchNameSound(' Ta ');
  assert.ok(results.length > 1);
  assert.ok(new Set(results.map(r => r.sign)).size > 1);
  assert.deepEqual(matchNameSound(''), []);
  assert.deepEqual(matchNameSound('not a sound'), []);
});
