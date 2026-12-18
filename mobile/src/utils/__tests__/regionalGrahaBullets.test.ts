import { GRAHA_BHAVA_READINGS } from '@/panchang/grahaReadingContent';
import { kannadaTextKitSafe } from '../kannadaTextKitSafe';
import { regionalGrahaBullets } from '../regionalGrahaBullets';

const scripts = {
  gu: /[\u0a80-\u0aff]/u,
  kn: /[\u0c80-\u0cff]/u,
  mr: /[\u0900-\u097f]/u,
  te: /[\u0c00-\u0c7f]/u,
};

test.each(['gu', 'kn', 'mr', 'te'] as const)('preserves the order and boundaries of older card bullets in %s', lang => {
  let count = 0;
  for (const graha of ['sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn', 'rahu', 'ketu'] as const) {
    GRAHA_BHAVA_READINGS[graha].forEach(({ givesHi, givesEn, careHi, careEn }, n) => {
      const translated = regionalGrahaBullets(lang, graha, n + 1, givesHi, givesEn, careHi, careEn)!;
      expect(translated.gives).toHaveLength(givesHi.length);
      expect(translated.care).toHaveLength(careHi.length);
      for (const line of [...translated.gives, ...translated.care]) {
        count++;
        expect(line).toMatch(scripts[lang]);
        for (const letter of line.match(/[\p{L}\p{M}]/gu) ?? []) {
          if (!scripts[lang].test(letter)) throw new Error(`${lang} ${graha} ${n + 1}: ${line}`);
        }
        if (lang === 'kn') expect(kannadaTextKitSafe(line)).toEqual(line);
      }
      const guide = regionalGrahaBullets(lang, graha, n + 1, givesHi, givesEn, [careHi[0]], [careEn[0]])!;
      expect(guide.care).toEqual([translated.care[0]]);
      expect(regionalGrahaBullets(lang, graha, n + 1, ['पुराना'], givesEn, careHi, careEn)).toBeUndefined();
      expect(regionalGrahaBullets(lang, graha, n + 1, givesHi, givesEn, careHi, careEn.map(() => 'saved'))).toBeUndefined();
    });
  }
  expect(count).toEqual(517);
});

test('the Telugu Venus caution draws attention away from studies, preserving the direction of the warning', () => {
  const { givesHi, givesEn, careHi, careEn } = GRAHA_BHAVA_READINGS.venus[4];
  const reading = regionalGrahaBullets('te', 'venus', 5, givesHi, givesEn, careHi, careEn);
  expect(reading?.care[0]).toBe('ప్రేమ, సరదాల వల్ల చదువు లేదా బాధ్యతల నుంచి దృష్టి మళ్లవచ్చు');
});
