import test from 'node:test';
import assert from 'node:assert/strict';
import { EKADASHI_RULES } from '../festivals';
import { getRuleById } from '../vratCatalog';
import { detailKathaId, occurrenceKathaId, supplementaryKatha } from '../occurrenceKatha';
import { computeTithiAndMonth } from '../engine';
import { getKathaContent } from '../kathaContent';
import { getCityById, toPanchangLocation } from '../locations';
import { matchesRuleOnDate } from '../festivalEngine';
import { kathaBrowseTerms } from '../kathaBrowseTerms';

const city = (id: string) => toPanchangLocation(getCityById(id)!, 'city');
const delhi = city('delhi');
const date = (day: string) => new Date(day + 'T00:00:00');
const rule = (id: string) => getRuleById(id)!;

test('monthly Chauth, named festivals and household vows keep distinct reader IDs', () => {
  const sankashti = rule('sankashti-chaturthi-vrat');
  const cases = [
    ['01-06','lambodara'], ['02-05','dwijapriya'], ['03-06','bhalachandra'], ['04-05','vikata'],
    ['05-05','ekadanta'], ['06-03','vibhuvana'], ['07-03','krishnapingala'], ['08-02','gajanana'],
    ['08-31','heramba'], ['09-29','vighnaraja'], ['10-29','vakratunda'], ['11-27','ganadhipa'], ['12-26','akhuratha'],
  ];
  for (const [day, name] of cases) {
    const occurrence = date('2026-' + day);
    for (const system of ['amanta', 'purnimant'] as const) {
      assert.ok(matchesRuleOnDate(sankashti, occurrence, system, city('ujjain')), day);
      const id = occurrenceKathaId(sankashti, occurrence, city('ujjain'));
      assert.equal(id, name + '-sankashti-katha');
      assert.ok(getKathaContent(id!)!.sections.length >= 2);
    }
  }
  assert.equal(occurrenceKathaId(sankashti, date('2026-06-04'), city('kolkata')), 'vibhuvana-sankashti-katha');
  assert.equal(occurrenceKathaId(sankashti, date('2026-12-27'), city('kolkata')), 'akhuratha-sankashti-katha');
  assert.equal(occurrenceKathaId(rule('sakat-chauth'), date('2026-01-06'), delhi), 'sakat-chauth-vrat-katha');
  assert.equal(occurrenceKathaId(rule('karwa-chauth'), date('2026-10-29'), delhi), 'karwa-chauth-vrat-katha');
  assert.equal(occurrenceKathaId(rule('vinayaka-chaturthi-vrat'), date('2026-07-17'), delhi), 'ganesha-parikrama-katha');
});

test('the selected Putrada occurrence survives packed rule metadata and a Vaishnava split', () => {
  assert.equal(occurrenceKathaId(rule('putrada-ekadashi'), date('2025-12-30'), delhi), 'pausha-putrada-ekadashi-katha');
  assert.equal(occurrenceKathaId(rule('putrada-ekadashi'), date('2026-08-23'), delhi), 'putrada-ekadashi-katha');
  assert.equal(occurrenceKathaId(rule('vaishnava-putrada-ekadashi'), date('2026-08-24'), delhi), 'putrada-ekadashi-katha');
  assert.equal(occurrenceKathaId(rule('putrada-ekadashi'), null, delhi), undefined);
  assert.match(kathaBrowseTerms('heramba-sankashti-katha'), /Bhadrapada/);
  assert.match(kathaBrowseTerms('heramba-sankashti-katha'), /Shravana/);
  assert.match(kathaBrowseTerms('pausha-putrada-ekadashi-katha'), /Pausha/);
  assert.match(kathaBrowseTerms('putrada-ekadashi-katha'), /Shravana/);
});

test('supplementary readings respect the extra lunation and local Ekadashi decision', () => {
  for (const system of ['amanta','purnimant'] as const) {
    for (const [day, expected] of [
      ['2026-05-27','padmini-ekadashi-katha'], ['2026-06-11','parama-ekadashi-katha'],
      ['2026-06-29','vat-savitri-vrat-katha'], ['2026-05-30',null], ['2026-06-10',null],
      ['2026-06-25',null], ['2026-07-29',null],
    ]) {
      const d = date(day!);
      const atSunrise = computeTithiAndMonth(d, { calendarSystem: system, location: delhi });
      const purnima = matchesRuleOnDate(rule('purnima-vrat'), d, system, delhi);
      assert.equal(supplementaryKatha(d, system, delhi, atSunrise.tithiIndex, purnima)?.id ?? null, expected, day!);
    }
  }
});

test('each of the 24 regular Ekadashis plus both intercalary readings has a distinct, bundled text', () => {
  const ids = new Set<string>();
  const occurrences = [
    ['2026-03-15','papmochani'], ['2026-03-29','kamada'], ['2026-04-13','varuthini'], ['2026-04-27','mohini'],
    ['2026-05-13','apara'], ['2026-06-25','nirjala'], ['2026-07-10','yogini'], ['2026-07-25','devshayani'],
    ['2026-08-09','kamika'], ['2026-08-23','putrada'], ['2026-09-07','aja'], ['2026-09-22','parivartini'],
    ['2026-10-06','indira'], ['2026-10-22','papankusha'], ['2026-11-05','rama'], ['2026-11-20','dev-uthani'],
    ['2026-12-04','utpanna'], ['2026-12-20','mokshada'], ['2025-12-15','saphala'], ['2025-12-30','putrada'],
    ['2026-01-14','shattila'], ['2026-01-29','jaya'], ['2026-02-13','vijaya'], ['2026-02-27','amalaki'],
  ];
  for (const [day, slug] of occurrences) {
    const d = date(day);
    const match = EKADASHI_RULES.find(r => r.id === slug + '-ekadashi' && matchesRuleOnDate(r, d, 'purnimant', city('ujjain')));
    assert.ok(match, day + ' ' + slug);
    const id = occurrenceKathaId(match, d, city('ujjain'))!;
    assert.notEqual(id, 'ekadashi-vrat-katha');
    assert.ok(getKathaContent(id)!.sections.length >= 2);
    ids.add(id);
  }
  for (const id of ['padmini-ekadashi-katha', 'parama-ekadashi-katha']) {
    assert.ok(getKathaContent(id)!.sections.length >= 2);
    ids.add(id);
  }
  assert.equal(ids.size, 26);
});

test('dated detail resolves before city-year hydration, including a moved Kolkata moonrise', () => {
  const sankashti = rule('sankashti-chaturthi-vrat');
  assert.equal(detailKathaId(sankashti, undefined, +date('2026-11-27'), 'amanta', delhi), 'ganadhipa-sankashti-katha');
  assert.equal(detailKathaId(sankashti, undefined, +date('2026-06-03'), 'amanta', city('kolkata')), 'vibhuvana-sankashti-katha');
  assert.equal(detailKathaId(rule('putrada-ekadashi'), undefined, +date('2026-08-23'), 'purnimant', delhi), 'putrada-ekadashi-katha');
  assert.equal(detailKathaId(rule('putrada-ekadashi'), undefined, +date('2025-12-30'), 'purnimant', delhi), 'pausha-putrada-ekadashi-katha');
  assert.equal(detailKathaId(sankashti, undefined, +date('2026-08-10'), 'amanta', delhi), undefined);
});

test('Bol Choth is one moonrise observance across month conventions and cities', () => {
  const day = date('2026-08-31');
  const bahula = rule('bahula-chaturthi');
  for (const location of [city('ahmedabad'), delhi]) {
    for (const system of ['amanta', 'purnimant'] as const) {
      assert.equal(computeTithiAndMonth(day, { calendarSystem: system, location }).lunarMonth, system === 'amanta' ? 5 : 6);
      assert.ok(matchesRuleOnDate(bahula, day, system, location));
      assert.equal(detailKathaId(bahula, day, +day, system, location), 'bahula-chauth-katha');
      assert.deepEqual(bahula.alternateKathaIds, ['bol-choth-ghaunlo-katha']);
      assert.equal(occurrenceKathaId(rule('sankashti-chaturthi-vrat'), day, location), 'heramba-sankashti-katha');
      assert.equal(rule('bhadwa-chauth').kathaId, undefined);
      assert.equal(rule('bhadwa-chauth').alternateKathaIds, undefined);
      assert.ok(matchesRuleOnDate(rule('bachh-baras'), date('2026-09-07'), system, location));
      assert.equal(rule('bachh-baras').kathaId, 'bachh-baras-vrat-katha');
    }
  }
});
