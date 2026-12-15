import type { Lang } from '@/data/gita/language';
import { contentByLang } from './localize';
import {
  LUNAR_MONTH_NAMES_HI, LUNAR_MONTH_NAMES_EN, TITHI_NAMES_HI, TITHI_NAMES_EN,
  VARA_NAMES_HI, VARA_NAMES_EN,
} from '@/panchang/names';

const months: Record<Lang, readonly string[]> = {
  hi: ['जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर'],
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  gu: ['જાન્યુઆરી', 'ફેબ્રુઆરી', 'માર્ચ', 'એપ્રિલ', 'મે', 'જૂન', 'જુલાઈ', 'ઑગસ્ટ', 'સપ્ટેમ્બર', 'ઑક્ટોબર', 'નવેમ્બર', 'ડિસેમ્બર'],
  kn: ['ಜನವರಿ', 'ಫೆಬ್ರವರಿ', 'ಮಾರ್ಚ್', 'ಏಪ್ರಿಲ್', 'ಮೇ', 'ಜೂನ್', 'ಜುಲೈ', 'ಆಗಸ್ಟ್', 'ಸೆಪ್ಟೆಂಬರ್', 'ಅಕ್ಟೋಬರ್', 'ನವೆಂಬರ್', 'ಡಿಸೆಂಬರ್'],
  mr: ['जानेवारी', 'फेब्रुवारी', 'मार्च', 'एप्रिल', 'मे', 'जून', 'जुलै', 'ऑगस्ट', 'सप्टेंबर', 'ऑक्टोबर', 'नोव्हेंबर', 'डिसेंबर'],
  te: ['జనవరి', 'ఫిబ్రవరి', 'మార్చి', 'ఏప్రిల్', 'మే', 'జూన్', 'జూలై', 'ఆగస్టు', 'సెప్టెంబర్', 'అక్టోబర్', 'నవంబర్', 'డిసెంబర్'],
};

export function daanMonthLabel(isoMonth: string, lang: Lang): string {
  const [year, month] = isoMonth.split('-');
  const name = months[lang][Number(month) - 1];
  return name ? `${name} ${year}` : isoMonth;
}

// The ledger preserves the Panchang answer at the time of entry. Translate
// only the exact pair produced by makeTithiStamp, without a fresh date solve.
export function daanTithiLabel(lang: Lang, hi: string, en: string): string {
  if (lang === 'hi') return hi;
  if (lang === 'en') return en;
  const parts = /^(\S+) (शुक्ल|कृष्ण) (\S+), (\S+)$/.exec(hi);
  if (!parts) return contentByLang(lang, hi, en);
  const [, month, paksha, tithi, day] = parts;
  const m = LUNAR_MONTH_NAMES_HI.indexOf(month);
  const t = TITHI_NAMES_HI.indexOf(tithi);
  const d = VARA_NAMES_HI.indexOf(day);
  const monthEn = month === 'कार्तिक' && en.startsWith('Kartika ') ? 'Kartika' : LUNAR_MONTH_NAMES_EN[m];
  const pakshaEn = paksha === 'शुक्ल' ? 'Shukla' : 'Krishna';
  if (m < 0 || t < 0 || d < 0 || en !== `${monthEn} ${pakshaEn} ${TITHI_NAMES_EN[t]}, ${VARA_NAMES_EN[d]}`) {
    return contentByLang(lang, hi, en);
  }
  const local = (h: string, e: string) => contentByLang(lang, h, e);
  const half = { gu: ['સુદ', 'વદ'], kn: ['ಶುಕ್ಲ', 'ಕೃಷ್ಣ'], mr: ['शुद्ध', 'वद्य'], te: ['శుక్ల', 'బహుళ'] }[lang];
  return `${local(month, monthEn)} ${half[paksha === 'शुक्ल' ? 0 : 1]} ${local(tithi, TITHI_NAMES_EN[t])}, ${local(day, VARA_NAMES_EN[d])}`;
}
