const languageControl = document.querySelector('#language');
const language = new URLSearchParams(location.search).get('lang') || 'en';

const copy = {
  en: ['Reading language', 'Chapter 2 · Verse 47', 'Bhagavad Gita', 'Read in Latin script', 'Meaning', 'Get Vedansh'],
  hi: ['पठन की भाषा', 'अध्याय २ · श्लोक ४७', 'श्रीमद्भगवद्गीता', 'रोमन लिपि में पढ़ें', 'अर्थ', 'वेदांश डाउनलोड करें'],
  gu: ['વાંચનની ભાષા', 'અધ્યાય ૨ · શ્લોક ૪૭', 'શ્રીમદ્ ભગવદ્ ગીતા', 'રોમન લિપિમાં વાંચો', 'અર્થ · ગુજરાતી લિપિમાં હિન્દી', 'વેદાંશ ડાઉનલોડ કરો'],
  kn: ['ಓದುವ ಭಾಷೆ', 'ಅಧ್ಯಾಯ ೨ · ಶ್ಲೋಕ ೪೭', 'ಶ್ರೀಮದ್ಭಗವದ್ಗೀತೆ', 'ರೋಮನ್ ಲಿಪಿಯಲ್ಲಿ ಓದಿ', 'ಅರ್ಥ · ಕನ್ನಡ ಲಿಪಿಯಲ್ಲಿ ಹಿಂದಿ', 'ವೇದಾಂಶ ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ'],
};

if (Object.hasOwn(copy, language)) {
  document.documentElement.lang = language;
  languageControl.value = language;
  const ids = ['language-label', 'reference', 'title', 'pronunciation', 'meaning-label', 'stores-label'];
  ids.forEach((id, index) => { document.getElementById(id).textContent = copy[language][index]; });

  if (language !== 'en') {
    const content = localizedVerse[language];
    const verse = document.querySelector('#verse');
    verse.lang = content.verseLang;
    verse.replaceChildren(...content.lines.map(line => {
      const p = document.createElement('p');
      p.textContent = line;
      return p;
    }));
    const meaning = document.querySelector('#meaning');
    meaning.lang = content.meaningLang;
    meaning.textContent = content.meaning;
    document.querySelector('.painting').alt = {
      hi: 'कृष्ण अर्जुन को कर्म करने और फल की आसक्ति छोड़ने का उपदेश देते हैं।',
      gu: 'કૃષ્ણ અર્જુનને ફળની આસક્તિ છોડીને કર્મ કરવાનો ઉપદેશ આપે છે.',
      kn: 'ಕೃಷ್ಣನು ಅರ್ಜುನನಿಗೆ ಫಲದ ಆಸಕ್ತಿಯನ್ನು ಬಿಟ್ಟು ಕರ್ಮ ಮಾಡುವಂತೆ ಬೋಧಿಸುತ್ತಾನೆ.',
    }[language];
  }
}
document.querySelector('#language-control').hidden = false;
languageControl.addEventListener('change', () => {
  const url = new URL(location.href);
  url.searchParams.set('lang', languageControl.value);
  // The previous history entry should retain the language displayed in its article.
  languageControl.value = document.documentElement.lang;
  location.assign(url);
});
