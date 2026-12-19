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

test('Gujarati uses charan for a nakshatra quarter and pad for a verse', () => {
  expect(dynamicLabel('gu', '', '', 'pada', 2)).toBe('ચરણ 2');
  expect(dynamicLabel('gu', '', '', 'padaArrow', 2, 'ચે')).toBe('ચરણ 2 → ચે');
  expect(dynamicLabel('gu', '', '', 'starPada', 'અશ્વિની', 2, 'ચે')).toBe('અશ્વિની · ચરણ 2 → ચે');
  expect(dynamicLabel('gu', '', '', 'star', 'અશ્વિની', 2)).toBe('અશ્વિની · ચરણ 2');
  expect(dynamicLabel('gu', '', '', 'birthStar', 'અશ્વિની', 2)).toContain('ચરણ 2');
  expect(dynamicLabel('gu', '', '', 'padas', 2)).toBe('2 પદ');
});

test.each(['1', '१', '૧', '೧', '౧', 1])('recognizes a single day written as %s without changing the digits', count => {
  expect(dynamicLabel('kn', '', '', 'daysLeft', count)).toBe(count + ' ದಿನ ಬಾಕಿ');
  expect(dynamicLabel('mr', '', '', 'inDays', count)).toBe(count + ' दिवसात');
  expect(dynamicLabel('te', '', '', 'days', count)).toBe(count + ' రోజు');
});

test('counts saved people, names and remaining supplies in the appropriate number', () => {
  expect(dynamicLabel('mr', '', '', 'names', 1)).toBe('1 नाव');
  expect(dynamicLabel('mr', '', '', 'names', 11)).toBe('11 नावे');
  expect(dynamicLabel('gu', '', '', 'remaining', 1)).toBe('1 વસ્તુ બાકી');
  expect(dynamicLabel('gu', '', '', 'remaining', 0)).toBe('0 વસ્તુઓ બાકી');
  expect(dynamicLabel('kn', '', '', 'people', 1)).toBe('1 ಸದಸ್ಯ');
  expect(dynamicLabel('te', '', '', 'reminders', 1)).toBe('1 వ్యక్తి వివరాలు');
  expect(dynamicLabel('te', '', '', 'reminders', 3)).toBe('3 మంది వివరాలు');
  expect(dynamicLabel('te', '', '', 'names', '౧౧')).toBe('౧౧ పేర్లు');
  expect(dynamicLabel('te', '', '', 'before', 1)).toBe('1 రోజు ముందు');
  expect(dynamicLabel('mr', '', '', 'minutes', 1)).toBe(dynamicLabel('mr', '', '', 'oneMinute', 1));
});

test('keeps sign and planet names intact when the form of a suffix would depend on the name', () => {
  expect(dynamicLabel('te', '', '', 'sign', 'మేషం')).toBe('రాశి · మేషం');
  expect(dynamicLabel('kn', '', '', 'weekday', 'ಗುರುವಾರ', 'ಗುರು')).toBe('ಗುರುವಾರ · ವಾರದ ಅಧಿಪತಿ ಗುರು');
  expect(dynamicLabel('te', '', '', 'weekday', 'ఆదివారం', 'సూర్యుడు')).toBe('ఆదివారం · వారాధిపతి సూర్యుడు');
  expect(dynamicLabel('mr', '', '', 'optionalName', 'वधू')).toBe('वधू · नाव, ऐच्छिक');
});
