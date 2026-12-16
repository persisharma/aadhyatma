import { BIRTH_FORM_ERROR_CODES, birthFormErrorText } from '@/utils/birthFormErrorText';
import { validateBirthProfile } from '@/panchang/birthProfiles';
import { validateGunaMilanPerson } from '@/panchang/gunaMilanState';
import { validateNamkaranInput } from '@/panchang/namkaranState';

const LANGS = ['hi', 'en', 'gu', 'kn', 'mr', 'te'] as const;

describe('birth-form error text (W5)', () => {
  test('every validator code the forms can show has copy in all six languages', () => {
    const produced = new Set<string>([
      ...Object.values(validateBirthProfile({ date: 'x', time: 'x', cityId: '' })),
      ...Object.values(validateBirthProfile({ date: '2001-02-29', time: '06:00', cityId: '' })),
      ...Object.values(validateGunaMilanPerson({ date: 'x', time: 'x' })),
      ...Object.values(validateNamkaranInput({ date: 'x', time: 'x' })),
    ]);
    for (const code of produced) expect(BIRTH_FORM_ERROR_CODES).toContain(code);
    for (const code of BIRTH_FORM_ERROR_CODES) {
      for (const lang of LANGS) {
        const text = birthFormErrorText(lang, code);
        expect(text.trim().length).toBeGreaterThan(0);
        // Never the storage format the code is named after.
        expect(text).not.toMatch(/YYYY|HH:mm/);
      }
    }
  });

  test('non-English languages are written in their own script', () => {
    const script: Record<string, RegExp> = {
      hi: /[ऀ-ॿ]/, mr: /[ऀ-ॿ]/, gu: /[઀-૿]/, kn: /[ಀ-೿]/, te: /[ఀ-౿]/,
    };
    for (const code of BIRTH_FORM_ERROR_CODES) {
      for (const [lang, re] of Object.entries(script)) {
        expect(birthFormErrorText(lang as 'hi', code)).toMatch(re);
      }
    }
  });

  test('an unknown code still gets a localized line', () => {
    expect(birthFormErrorText('kn', 'something-new' as never)).toMatch(/[ಀ-೿]/);
  });
});
