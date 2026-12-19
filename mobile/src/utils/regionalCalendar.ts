import type { Lang } from '@/data/gita/language';

export const monthNames = {
  gu: 'જાન્યુઆરી ફેબ્રુઆરી માર્ચ એપ્રિલ મે જૂન જુલાઈ ઑગસ્ટ સપ્ટેમ્બર ઑક્ટોબર નવેમ્બર ડિસેમ્બર'.split(' '),
  kn: 'ಜನವರಿ ಫೆಬ್ರವರಿ ಮಾರ್ಚ್ ಏಪ್ರಿಲ್ ಮೇ ಜೂನ್ ಜುಲೈ ಆಗಸ್ಟ್ ಸೆಪ್ಟೆಂಬರ್ ಅಕ್ಟೋಬರ್ ನವೆಂಬರ್ ಡಿಸೆಂಬರ್'.split(' '),
  mr: 'जानेवारी फेब्रुवारी मार्च एप्रिल मे जून जुलै ऑगस्ट सप्टेंबर ऑक्टोबर नोव्हेंबर डिसेंबर'.split(' '),
  te: 'జనవరి ఫిబ్రవరి మార్చి ఏప్రిల్ మే జూన్ జూలై ఆగస్టు సెప్టెంబర్ అక్టోబర్ నవంబర్ డిసెంబర్'.split(' '),
};

// A short name ends at a complete syllable, even for conjuncts such as ಕ್ಟೋ.
export const monthChips = {
  gu: 'જાન્યુ ફેબ્રુ માર્ચ એપ્રિ મે જૂન જુલાઈ ઑગ સપ્ટે ઑક્ટો નવે ડિસે'.split(' '),
  kn: 'ಜನ ಫೆಬ್ರ ಮಾ ಏಪ್ರಿ ಮೇ ಜೂ ಜುಲೈ ಆಗ ಸೆಪ್ಟೆಂ ಅಕ್ಟೋ ನವೆಂ ಡಿಸೆಂ'.split(' '),
  mr: 'जाने फेब्रु मार्च एप्रि मे जून जुलै ऑग सप्टें ऑक्टो नोव्हें डिसें'.split(' '),
  te: 'జన ఫిబ్ర మార్చి ఏప్రి మే జూ జూలై ఆగ సెప్టెం అక్టో నవం డిసెం'.split(' '),
};

export const weekdayChips = {
  gu: 'ર સો મં બુ ગુ શુ શ'.split(' '),
  kn: 'ಭಾ ಸೋ ಮಂ ಬು ಗು ಶು ಶ'.split(' '),
  mr: 'र सो मं बु गु शु श'.split(' '),
  te: 'ఆ సో మం బు గు శు శ'.split(' '),
};

// Only the displayed month changes. The stored day is a civil date, not an instant.
export function birthDateText(value: string, lang: Lang) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const date = new Date(`${value}T00:00:00.000Z`);
  if (lang !== 'hi' && lang !== 'en') {
    if (!Number.isFinite(date.getTime())) return value;
    return `${value.slice(8)} ${monthNames[lang][date.getUTCMonth()]} ${value.slice(0, 4)}`;
  }
  return new Intl.DateTimeFormat('en-IN', { timeZone: 'UTC', day: '2-digit', month: 'short', year: 'numeric' }).format(date);
}
