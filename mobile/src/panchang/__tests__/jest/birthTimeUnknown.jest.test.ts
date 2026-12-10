/**
 * W22 — a person can be saved with the birth time marked unknown.
 *
 * The stored shape grows by ONE optional field (`timeUnknown: true`, with
 * `time: ''`). These pin: the validator's time rule, the additive migration
 * (every record written before this change loads byte-for-byte the same), the
 * round trip of a timeless person, and that no timeless person can reach the
 * `HH:mm` parse in `birthProfileToInput`.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  addPersonToRoster,
  birthProfileToInput,
  EMPTY_ROSTER,
  hasBirthTime,
  normalizeBirthProfile,
  parseStoredBirthProfile,
  parseStoredRoster,
  serializeRoster,
  validateBirthProfile,
  type BirthProfile,
} from '../../birthProfiles';
import {
  BIRTH_PROFILES_STORAGE_KEY,
  LEGACY_BIRTH_PROFILE_STORAGE_KEY,
  addPerson,
  loadRoster,
  __resetBirthProfileStoreForTests,
} from '../../birthProfileStore';
import { janmaNakshatraIndex, janmaTithiRuleFromBirthDate } from '../../janmaTithi';
import { buildKulParamparaExport } from '../../kulParampara';
import { janmaForProfile, __resetJanmaMemoForTests } from '../../useMuhuratBala';

const AARAV: BirthProfile = { name: 'Aarav', date: '1992-08-14', time: '05:42', cityId: 'ujjain' };
const DADI: BirthProfile = { name: 'Dadi', date: '1948-03-21', time: '', timeUnknown: true, cityId: 'jaipur' };

beforeEach(async () => {
  await AsyncStorage.clear();
  __resetBirthProfileStoreForTests();
  __resetJanmaMemoForTests();
});

describe('the time rule', () => {
  test('a time marked unknown validates; a missing time that is NOT marked unknown still fails', () => {
    expect(validateBirthProfile(DADI)).toEqual({});
    expect(validateBirthProfile({ ...DADI, timeUnknown: undefined }).time).toBeDefined();
    expect(validateBirthProfile({ ...AARAV, time: '25:00' }).time).toBeDefined();
    // Unknown time does not relax the other fields.
    expect(validateBirthProfile({ ...DADI, date: 'nope' }).date).toBeDefined();
    expect(validateBirthProfile({ ...DADI, cityId: '' }).cityId).toBeDefined();
  });

  test('hasBirthTime is the single question every consumer asks', () => {
    expect(hasBirthTime(AARAV)).toBe(true);
    expect(hasBirthTime(DADI)).toBe(false);
    expect(hasBirthTime({ ...AARAV, time: '' })).toBe(false);
    // The flag wins over a leftover time: the form clears the flag when a time is set.
    expect(hasBirthTime(normalizeBirthProfile({ ...AARAV, timeUnknown: true }))).toBe(false);
  });

  test('normalizing keeps exactly one representation of "unknown": the flag with an empty time', () => {
    expect(normalizeBirthProfile({ ...DADI, time: '12:00' })).toEqual({ name: 'Dadi', date: '1948-03-21', time: '', timeUnknown: true, cityId: 'jaipur' });
    expect(normalizeBirthProfile(AARAV)).toEqual(AARAV);
    expect('timeUnknown' in normalizeBirthProfile(AARAV)).toBe(false);
  });
});

describe('additive storage', () => {
  test('records written before W22 load unchanged and re-serialize byte-for-byte', () => {
    const before = JSON.stringify({
      activeId: 'p2',
      people: [
        { id: 'p1', name: 'Aarav', date: '1992-08-14', time: '05:42', cityId: 'ujjain' },
        { id: 'p2', date: '2001-11-09', time: '06:00', cityId: 'varanasi' },
        { id: 'p3', name: 'Lakhimpur', date: '1988-01-02', time: '23:59', cityId: 'pin-787001', place: { labelHi: '७८७००१ · असम', labelEn: 'North Lakhimpur · 787001, Assam', latitude: 27.2351, longitude: 94.1054, elevation: 101 } },
      ],
    });
    const parsed = parseStoredRoster(before);
    expect(parsed.unreadable).toBe(false);
    expect(parsed.droppedInvalid).toBe(false);
    expect(parsed.roster.people.every(hasBirthTime)).toBe(true);
    expect(parsed.roster.people.some((person) => 'timeUnknown' in person)).toBe(false);
    expect(JSON.parse(serializeRoster(parsed.roster))).toEqual(JSON.parse(before));
  });

  test('the legacy single-profile record still parses exactly as before', () => {
    expect(parseStoredBirthProfile(JSON.stringify(AARAV))).toEqual(AARAV);
    // A pre-W22 record with a blank time and no flag is still invalid — only an
    // explicit choice makes a time "unknown".
    expect(parseStoredBirthProfile(JSON.stringify({ ...AARAV, time: '' }))).toBeNull();
  });

  test('a timeless person round-trips through the roster and a cold restart', async () => {
    const roster = addPersonToRoster(EMPTY_ROSTER, DADI, 'p1');
    const reparsed = parseStoredRoster(serializeRoster(roster));
    expect(reparsed.droppedInvalid).toBe(false);
    expect(reparsed.roster.people[0]).toEqual({ id: 'p1', ...DADI });

    const added = await addPerson(DADI);
    expect(added).not.toBeNull();
    __resetBirthProfileStoreForTests();
    const cold = await loadRoster();
    expect(cold.error).toBe(false);
    expect(cold.roster.people).toHaveLength(1);
    expect(cold.roster.people[0].timeUnknown).toBe(true);
    expect(cold.roster.people[0].time).toBe('');
    // No new key: still the one roster record.
    const keys = await AsyncStorage.getAllKeys();
    expect(keys.filter((key) => key !== LEGACY_BIRTH_PROFILE_STORAGE_KEY)).toEqual([BIRTH_PROFILES_STORAGE_KEY]);
  });

  test('a mixed household keeps both kinds of people', () => {
    let roster = addPersonToRoster(EMPTY_ROSTER, AARAV, 'p1');
    roster = addPersonToRoster(roster, DADI, 'p2');
    const reparsed = parseStoredRoster(serializeRoster(roster)).roster;
    expect(reparsed.people.map(hasBirthTime)).toEqual([true, false]);
  });
});

describe('no timeless person reaches an HH:mm parse', () => {
  test('birthProfileToInput refuses instead of inventing a time', () => {
    expect(() => birthProfileToInput(DADI)).toThrow(/birth time/i);
    expect(birthProfileToInput(AARAV).date.toISOString()).toBe('1992-08-14T00:12:00.000Z');
  });

  test('the muhurat-strip janma lookup refuses too (its caller treats a throw as "no strip")', () => {
    expect(() => janmaForProfile(DADI)).toThrow();
  });

  test('date-only tools still answer: janma tithi resolves, the nakshatra line is simply absent', () => {
    expect(janmaTithiRuleFromBirthDate(DADI.date)).toEqual(janmaTithiRuleFromBirthDate('1948-03-21'));
    expect(janmaTithiRuleFromBirthDate(DADI.date)).not.toBeNull();
    expect(janmaNakshatraIndex(DADI)).toBeNull();
  });

  test('the family export omits the time rather than writing an empty one', () => {
    const out = buildKulParamparaExport({
      record: {} as never,
      people: [{ id: 'p1', ...AARAV }, { id: 'p2', ...DADI }],
      smaranEntries: [],
      now: new Date('2026-12-10T00:00:00.000Z'),
      appVersion: 'test',
      ruleNames: () => null,
      relationLabelEn: () => '',
    });
    expect(out.people[0].birthTime).toBe('05:42');
    expect(out.people[1].birthDate).toBe('1948-03-21');
    expect('birthTime' in out.people[1]).toBe(false);
  });
});
