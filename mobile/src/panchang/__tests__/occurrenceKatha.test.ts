import test from 'node:test';
import assert from 'node:assert/strict';
import { getRuleById } from '../vratCatalog';
import { occurrenceKathaId, supplementaryKatha } from '../occurrenceKatha';
import { computeTithiAndMonth } from '../engine';
import { getKathaContent } from '../kathaContent';
import { getCityById, toPanchangLocation } from '../locations';
import { matchesRuleOnDate } from '../festivalEngine';
import { kathaBrowseTerms } from '../kathaBrowseTerms';

const city = (id: string) => toPanchangLocation(getCityById(id)!, 'manual');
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
