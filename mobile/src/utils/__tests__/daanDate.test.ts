import { daanMonthLabel, daanTithiLabel } from '../daanDate';
import { contentByLang } from '../localize';
import { LUNAR_MONTH_NAMES_EN, LUNAR_MONTH_NAMES_HI, TITHI_NAMES_HI, TITHI_NAMES_EN, VARA_NAMES_HI, VARA_NAMES_EN } from '@/panchang/names';

const hi = 'आषाढ़ कृष्ण द्वितीया, मंगलवार';
const en = 'Ashadha Krishna Dwitiya, Tuesday';

test.each([
  ['gu', 'અષાઢ વદ બીજ, મંગળવાર', 'નવેમ્બર'],
  ['kn', 'ಆಷಾಢ ಕೃಷ್ಣ ಬಿದಿಗೆ, ಮಂಗಳವಾರ', 'ನವೆಂಬರ್'],
  ['mr', 'आषाढ वद्य द्वितीया, मंगळवार', 'नोव्हेंबर'],
  ['te', 'ఆషాఢం బహుళ విదియ, మంగళవారం', 'నవంబర్'],
  ['en', en, 'Nov'],
  ['hi', hi, 'नवंबर'],
] as const)('renders a saved stamp and civil month in %s without recalculating', (lang, expected, month) => {
  expect(daanTithiLabel(lang, hi, en)).toBe(expected);
  expect(daanMonthLabel('2026-11', lang)).toBe(month + ' 2026');
  expect(daanTithiLabel(lang, hi, 'Legacy date')).toBe(contentByLang(lang, hi, 'Legacy date'));
});

test('both half-months, all lunar dates, months and weekdays are readable', () => {
  for (let i = 0; i < 30; i++) {
    const h = `${LUNAR_MONTH_NAMES_HI[i%12]} ${i<15?'शुक्ल':'कृष्ण'} ${TITHI_NAMES_HI[i]}, ${VARA_NAMES_HI[i%7]}`;
    const e = `${LUNAR_MONTH_NAMES_EN[i%12]} ${i<15?'Shukla':'Krishna'} ${TITHI_NAMES_EN[i]}, ${VARA_NAMES_EN[i%7]}`;
    expect(daanTithiLabel('gu', h, e)).toContain(i < 15 ? ' સુદ ' : ' વદ ');
    expect(daanTithiLabel('mr', h, e)).toContain(i < 15 ? ' शुद्ध ' : ' वद्य ');
    expect(daanTithiLabel('te', h, e)).toMatch(/వారం$/);
    expect(daanTithiLabel('kn', h, e)).toMatch(/ವಾರ$/);
  }
});
