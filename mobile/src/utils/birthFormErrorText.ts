import type { Lang } from '@/data/gita/language';
import type { BirthFormErrorCode } from '@/panchang/birthFormErrorCodes';
import { pick, type LocalizedStrings } from '@/utils/localize';

/**
 * What a birth form shows under a field for each validator code (design.md
 * §52a). The forms take dates and times from pickers, so the copy tells the
 * user what to choose — never the storage format the code is named after.
 */
const TEXT: Record<BirthFormErrorCode, LocalizedStrings> = {
  'Use YYYY-MM-DD': {
    hi: 'जन्म तिथि चुनें',
    en: 'Choose the birth date',
    gu: 'જન્મ તારીખ પસંદ કરો',
    kn: 'ಜನ್ಮ ದಿನಾಂಕ ಆಯ್ಕೆಮಾಡಿ',
    mr: 'जन्म तारीख निवडा',
    te: 'పుట్టిన తేదీని ఎంచుకోండి',
  },
  'Enter a valid date': {
    hi: 'यह तिथि मान्य नहीं है। दूसरी तिथि चुनें।',
    en: 'This date does not exist. Choose another date.',
    gu: 'આ તારીખ માન્ય નથી. બીજી તારીખ પસંદ કરો.',
    kn: 'ಈ ದಿನಾಂಕ ಮಾನ್ಯವಲ್ಲ. ಬೇರೆ ದಿನಾಂಕ ಆಯ್ಕೆಮಾಡಿ.',
    mr: 'ही तारीख वैध नाही. दुसरी तारीख निवडा.',
    te: 'ఈ తేదీ చెల్లదు. మరో తేదీని ఎంచుకోండి.',
  },
  'Use a valid YYYY-MM-DD date': {
    hi: 'मान्य जन्म तिथि चुनें',
    en: 'Choose a valid birth date',
    gu: 'માન્ય જન્મ તારીખ પસંદ કરો',
    kn: 'ಮಾನ್ಯ ಜನ್ಮ ದಿನಾಂಕ ಆಯ್ಕೆಮಾಡಿ',
    mr: 'वैध जन्म तारीख निवडा',
    te: 'చెల్లుబాటు అయ్యే పుట్టిన తేదీని ఎంచుకోండి',
  },
  'Use 24-hour HH:mm': {
    hi: 'जन्म समय चुनें',
    en: 'Choose the birth time',
    gu: 'જન્મ સમય પસંદ કરો',
    kn: 'ಜನ್ಮ ಸಮಯ ಆಯ್ಕೆಮಾಡಿ',
    mr: 'जन्म वेळ निवडा',
    te: 'పుట్టిన సమయాన్ని ఎంచుకోండి',
  },
  'Use 24-hour HH:mm in IST': {
    hi: 'जन्म समय चुनें, या उसे अज्ञात चिह्नित करें',
    en: 'Choose the birth time, or mark it as not known',
    gu: 'જન્મ સમય પસંદ કરો, અથવા તેને અજ્ઞાત તરીકે ચિહ્નિત કરો',
    kn: 'ಜನ್ಮ ಸಮಯ ಆಯ್ಕೆಮಾಡಿ, ಅಥವಾ ಅದು ತಿಳಿದಿಲ್ಲ ಎಂದು ಗುರುತಿಸಿ',
    mr: 'जन्म वेळ निवडा, किंवा ती माहीत नाही असे नोंदवा',
    te: 'పుట్టిన సమయాన్ని ఎంచుకోండి, లేదా అది తెలియదని గుర్తించండి',
  },
  'Choose an Indian city': {
    hi: 'भारत का जन्म नगर चुनें',
    en: 'Choose an Indian city',
    gu: 'ભારતનું જન્મ નગર પસંદ કરો',
    kn: 'ಭಾರತದ ಜನ್ಮ ನಗರ ಆಯ್ಕೆಮಾಡಿ',
    mr: 'भारतातील जन्म नगर निवडा',
    te: 'భారతదేశంలోని జన్మ నగరాన్ని ఎంచుకోండి',
  },
};

/** A stored or future code this build does not know still gets a localized line. */
const UNKNOWN: LocalizedStrings = {
  hi: 'यह विवरण जाँचें',
  en: 'Check this detail',
  gu: 'આ વિગત તપાસો',
  kn: 'ಈ ವಿವರ ಪರಿಶೀಲಿಸಿ',
  mr: 'हा तपशील तपासा',
  te: 'ఈ వివరాన్ని సరిచూడండి',
};

export function birthFormErrorText(lang: Lang, code: BirthFormErrorCode): string {
  return pick(lang, (TEXT as Partial<Record<string, LocalizedStrings>>)[code] ?? UNKNOWN);
}

export const BIRTH_FORM_ERROR_CODES = Object.keys(TEXT) as BirthFormErrorCode[];
