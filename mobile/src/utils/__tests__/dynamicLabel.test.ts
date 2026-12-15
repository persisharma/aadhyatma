import { dynamicLabel, messages } from '../dynamicLabel';

test('each regional template retains every argument once, including reordered values', () => {
  for (const [name, row] of Object.entries(messages)) {
    const parts = row[0].match(/@\d+/g)!.sort();
    expect(parts).toEqual(parts.map((_, i) => '@' + i));
    for (const template of row) {
      expect([name, template.match(/@\d+/g)?.sort()]).toEqual([name, parts]);
    }
  }
});

test('people, numbers and replacement tokens are opaque and never interpreted as copy', () => {
  const person = 'મીરા @0 $&';
  expect(dynamicLabel('gu', '', '', 'removeBirth', person)).toBe(person + 'ની જન્મવિગતો કાઢી નાખવી છે?');
  expect(dynamicLabel('kn', '', '', 'moonrise', '18:07')).toBe('ಚಂದ್ರೋದಯ 18:07');
  expect(dynamicLabel('mr', '', '', 'stepOf', 2, 9)).toBe('टप्पा 2 / 9');
  expect(dynamicLabel('te', '', '', 'todayOf', 2, 9)).toBe('ఈరోజు 9 రోజుల్లో 2వ రోజు');
  expect(dynamicLabel('hi', 'एक दिन', 'One day', 'days', 1)).toBe('एक दिन');
  expect(dynamicLabel('en', 'एक दिन', 'One day', 'days', 1)).toBe('One day');
});
