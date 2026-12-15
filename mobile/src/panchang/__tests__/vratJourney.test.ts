import test from 'node:test';
import assert from 'node:assert/strict';
import { stageFor, adjacent, festivalStage } from '../vratJourney';
import { planVratReminders } from '../../notifications/vratReminderPure';

test('Ekadashi uses calendar labels across years and only highlights the three relevant days', () => {
  const date = new Date(2027, 0, 1);
  assert.deepEqual(
    [-2, -1, 0, 1, 2].map((n) =>
      stageFor({ dayRule: 'ekadashi', category: 'vrat' }, date, adjacent(date, n)),
    ),
    [undefined, 'prepare', 'vrat', 'parana', undefined],
  );
  assert.equal(stageFor({ category: 'festival' }, date, date), undefined);
});
test('a selected Indian city fires at 07 IST even on a phone in another zone', () => {
  const input = {
    ruleId: 'test',
    order: 0,
    nextDate: new Date(2026, 11, 20),
    city: { cityId: 'ujjain' },
    nameHi: 'व्रत',
    nameEn: 'Vrat',
    pref: { advanceDays: 0, dayOf: true, dayOfTime: { hour: 7, minute: 0 } },
  };
  const result = planVratReminders(
    [input as Parameters<typeof planVratReminders>[0][number]],
    new Date('2026-12-19T22:00Z'),
  );
  assert.equal(result.planned[0].fireDate.toISOString(), '2026-12-20T01:30:00.000Z');
});

test('festival stages preserve the civil day, never assigning an Ekadashi Parana', () => {
  for (const id of ['chaitra-navratri-start', 'navratri-start', 'maha-shivaratri',
    'janmashtami', 'janmashtami-vaishnava', 'karwa-chauth', 'ganesh-chaturthi',
    'diwali', 'sawan-somwar-vrat', 'mangala-gauri-vrat']) {
    for (const date of [new Date(2027, 0, 1), new Date(2026, 2, 8), new Date(2026, 10, 1)]) {
      assert.deepEqual([-2,-1,0,1,2].map(n => festivalStage(id, date, adjacent(date,n))),
        [undefined, 'prepare', 'today', 'yesterday', undefined]);
    }
  }
  assert.equal(festivalStage('unknown', new Date(), new Date()), undefined);
});
