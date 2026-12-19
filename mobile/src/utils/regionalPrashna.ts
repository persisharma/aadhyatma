import type guidanceText from '@/data/kundali/regional-guidance.json';
import type { Lang } from '@/data/gita/language';
import type { PrashnaAnswer } from '@/panchang/prashna';
import type { PrashnaGuidance } from '@/panchang/prashnaGuidance';
import { getPurpose, type PrashnaPurpose } from '@/panchang/prashnaPurposes';
import { dateLabel, spanLabel } from './regionalDashaGuide';
import { regionalGrahaName } from './regionalGrahaFacts';
import { regionalLabel } from './regionalLabels';

type Regional = Exclude<Lang, 'hi' | 'en'>;
const index = { gu: 0, kn: 1, mr: 2, te: 3 } as const;
const tones = {
  supportive: ['સહાયક સંકેતો', 'ಅನುಕೂಲಕರ ಸೂಚನೆಗಳು', 'अनुकूल संकेत', 'అనుకూల సూచనలు'],
  mixed: ['ટેકાની સાથે ફેરફારની પણ જરૂર', 'ಬೆಂಬಲ ಮತ್ತು ಹೊಂದಾಣಿಕೆ ಎರಡೂ', 'पाठबळ आहे आणि काही बदलांचीही गरज आहे', 'తోడ్పాటు, సర్దుబాటు రెండూ'],
  careful: ['વધુ પ્રયત્નનો સંકેત', 'ಹೆಚ್ಚು ಪ್ರಯತ್ನದ ಸೂಚನೆ', 'अधिक प्रयत्नांचे संकेत', 'మరింత కృషి అవసరమనే సూచన'],
  limited: ['મર્યાદિત આધાર', 'ಸೀಮಿತ ಆಧಾರ', 'मर्यादित आधार', 'పరిమిత ఆధారం'],
};

export function purposeSpoken(lang: Lang, p: PrashnaPurpose, open: boolean) {
  if (lang === 'hi' || lang === 'en') return `Purpose ${p.nameEn}${open ? '' : `, closed until age ${p.minAge}`}`;
  const name = regionalLabel(lang, p.nameHi, p.nameEn);
  const n = p.minAge;
  return name + (open ? '' : [
    `, ${n} વર્ષની ઉંમરથી ઉપલબ્ધ`, `, ${n} ವರ್ಷ ವಯಸ್ಸಿನಿಂದ ಲಭ್ಯ`,
    `, वयाच्या ${n} वर्षांपासून उपलब्ध`, `, ${n} ఏళ్ల నుంచి అందుబాటులో ఉంటుంది`,
  ][index[lang]]);
}

// Match only the two complete labels produced for this reading. Never pass
// user names or free text through the substitutions. The chart, evidence,
// timing and share model retain the original bilingual values.
export function regionalPrashna(lang: Lang, answer: PrashnaAnswer, guidance?: PrashnaGuidance | null) {
  if (lang === 'hi' || lang === 'en') return;
  const i = index[lang];
  const values = new Map<string, string>();
  const key = (hi: string, en: string) => hi + '\0' + en;
  const put = (hi: string, en: string, text: string) => values.set(key(hi, en), text);
  const get = (hi: string, en: string) => values.get(key(hi, en)) ?? regionalLabel(lang, hi, en);
  const purpose = getPurpose(answer.purposeId);
  const name = regionalLabel(lang, purpose.nameHi, purpose.nameEn);
  const age = spanLabel(lang, answer.ageLabelEn);
  const day = dateLabel(lang, answer.asOfLabelEn);
  put(`आयु ${answer.ageLabelHi} · ${answer.asOfLabelHi}`, `Age ${answer.ageLabelEn} · ${answer.asOfLabelEn}`,
    ['ઉંમર ', 'ವಯಸ್ಸು ', 'वय ', 'వయసు '][i] + age + ' · ' + day);
  put(answer.footerHi, answer.footerEn, [
    `${day}ની સ્થિતિ મુજબ. આ પરંપરાગત જ્યોતિષનો દૃષ્ટિકોણ છે, નિશ્ચિત આગાહી નથી. જ્યોતિષનો આધાર વિગતે જોઈ શકો છો.`,
    `${day}ರ ಸ್ಥಿತಿಯ ಪ್ರಕಾರ. ಇದು ಪಾರಂಪರಿಕ ಜ್ಯೋತಿಷ್ಯದ ದೃಷ್ಟಿಕೋನ, ಖಚಿತ ಭವಿಷ್ಯವಾಣಿಯಲ್ಲ. ಜ್ಯೋತಿಷ್ಯದ ಆಧಾರವನ್ನು ವಿವರವಾಗಿ ನೋಡಬಹುದು.`,
    `${day} रोजीच्या स्थितीनुसार. हा पारंपरिक ज्योतिषाचा दृष्टिकोन आहे, निश्चित भविष्यवाणी नाही. ज्योतिषाचा आधार सविस्तर पाहता येईल.`,
    `${day} నాటి స్థితి ప్రకారం. ఇది సంప్రదాయ జ్యోతిష దృక్పథం, ఖచ్చితమైన జోస్యం కాదు. జ్యోతిష ఆధారాన్ని వివరంగా చూడవచ్చు.`,
  ][i]);
  if (answer.gated && answer.gateReasonHi && answer.gateReasonEn) {
    const n = purpose.minAge;
    put(answer.gateReasonHi, answer.gateReasonEn, [
      `${name} વિશેનું વિવેચન ${n} વર્ષની ઉંમરથી જ થાય છે. આ કુંડળી મુજબ હાલની ઉંમર ${age} છે.`,
      `${name} ಕುರಿತು ${n} ವರ್ಷ ವಯಸ್ಸಿನಿಂದ ಮಾತ್ರ ವಿವರಣೆ ನೀಡಲಾಗುತ್ತದೆ. ಈ ಜಾತಕದ ಪ್ರಕಾರ ಈಗಿನ ವಯಸ್ಸು ${age}.`,
      `${name} या विषयाचे विवेचन वयाच्या ${n} वर्षांपासूनच केले जाते. या कुंडलीनुसार सध्याचे वय ${age} आहे.`,
      `${name} గురించి ${n} ఏళ్ల వయసు నుంచే వివరిస్తారు. ఈ జాతకం ప్రకారం ప్రస్తుత వయసు ${age}.`,
    ][i]);
    return get;
  }
  const names = purpose.karakas.map(g => regionalGrahaName(lang, g));
  const single = names.length === 1;
  const planets = single ? names[0] : names.slice(0, -1).join(', ') + [' અને ', ' ಮತ್ತು ', ' आणि ', ' మరియు '][i] + names[names.length - 1];
  put(answer.practiceNoteHi, answer.practiceNoteEn, [
    `${name} માટેના કારક ${single ? 'ગ્રહનું' : 'ગ્રહોનું'} સ્મરણ કરવાની પરંપરાગત રીત — ${planets}.`,
    `${name} ವಿಷಯದ ಕಾರಕ ${single ? 'ಗ್ರಹವನ್ನು' : 'ಗ್ರಹಗಳನ್ನು'} ಸ್ಮರಿಸುವ ಪಾರಂಪರಿಕ ವಿಧಾನ — ${planets}.`,
    `${name} या विषयाच्या कारक ${single ? 'ग्रहाचे' : 'ग्रहांचे'} स्मरण करण्याची पारंपरिक पद्धत — ${planets}.`,
    `${name} అనే అంశానికి సంబంధించిన కారక ${single ? 'గ్రహాన్ని' : 'గ్రహాలను'} స్మరించే సంప్రదాయ పద్ధతి — ${planets}.`,
  ][i]);
  if (!guidance) return get;
  const { regionalPrashnaBasis }: typeof import('./regionalPrashnaBasis') = require('./regionalPrashnaBasis');
  const basis = regionalPrashnaBasis(lang, answer);
  const intro = basis.intro();
  if (intro) put(answer.aadhaarIntroHi, answer.aadhaarIntroEn, intro);
  for (const f of [...answer.supports, ...answer.resists, ...answer.qualifies]) {
    const line = basis.factor(f);
    if (line) put(f.textHi, f.textEn, line);
  }
  for (const w of answer.windows) {
    const range = dateLabel(lang, w.labelEn);
    put(w.labelHi, w.labelEn, range.endsWith(' onward')
      ? range.slice(0, -7) + ['થી', 'ರಿಂದ', ' पासून', ' నుంచి'][i] : range);
    const explanation = basis.windowText(w);
    if (explanation) put(w.labelHi + ' · ' + w.textHi, w.labelEn + ' · ' + w.textEn,
      get(w.labelHi, w.labelEn) + ' · ' + explanation);
  }
  const data = require('@/data/kundali/regional-guidance.json') as typeof guidanceText;
  const column = i + 2;
  for (const item of guidance.insights) {
    const row = data.themes[item.id as keyof typeof data.themes];
    if (!row) continue;
    const { support, caution, action } = row;
    put(action[0], action[1], action[column]);
    const meaning = item.tone === 'supportive' ? support[column] : item.tone === 'careful' ? caution[column]
      : item.tone === 'mixed' ? support[column] + [' સાથે જ, ', ' ಜೊತೆಗೆ, ', ' त्याच वेळी, ', ' అదే సమయంలో, '][i] + caution[column]
      : [
        'આ વિષય પર સ્પષ્ટ તારણ કાઢવા માટે પૂરતો આધાર નથી. ',
        'ಈ ವಿಷಯದ ಬಗ್ಗೆ ಸ್ಪಷ್ಟ ತೀರ್ಮಾನಕ್ಕೆ ಬರಲು ಸಾಕಷ್ಟು ಆಧಾರವಿಲ್ಲ. ',
        'या विषयावर स्पष्ट निष्कर्ष काढण्यासाठी पुरेसा आधार नाही. ',
        'ఈ అంశంపై స్పష్టమైన నిర్ధారణకు తగిన ఆధారం లేదు. ',
      ][i] + action[column];
    const link = data.connections.find(([hi, en]) =>
      item.meaning.hi.startsWith(`इस विषय का संबंध ${hi} से बनता है। `)
      && item.meaning.en.startsWith(`Traditionally, this theme connects with ${en}. `));
    const prefix = link ? [
      `પરંપરા મુજબ આ વિષય સાથે જોડાયેલી બાબતો — ${link[column]}. `,
      `ಪರಂಪರೆಯ ಪ್ರಕಾರ ಈ ವಿಷಯಕ್ಕೆ ಸಂಬಂಧಿಸಿದ ಅಂಶಗಳು — ${link[column]}. `,
      `परंपरेनुसार या विषयाशी संबंधित बाबी — ${link[column]}. `,
      `సంప్రదాయం ప్రకారం ఈ అంశంతో సంబంధం ఉన్నవి — ${link[column]}. `,
    ][i] : '';
    put(item.meaning.hi, item.meaning.en, prefix + meaning);
  }
  // Parent guidance can replace all three actions. A job change can
  // substitute a specific third step. Only selected actions are displayed.
  if (['swasthya', 'santan', 'man'].includes(answer.purposeId)) return get;
  const items = guidance.insights;
  if (!items.length) {
    put(guidance.summary.hi, guidance.summary.en, '');
    return get;
  }
  const support = items.find(x => x.tone === 'supportive' || x.tone === 'mixed');
  const caution = items.slice(1).find(x => x.tone === 'mixed' || x.tone === 'careful')
    ?? items.find(x => x.tone === 'mixed' || x.tone === 'careful');
  const title = (item: typeof items[number]) => get(item.title.hi, item.title.en);
  const a = support && title(support);
  const b = caution && title(caution);
  const headline = a && b ? support?.id === caution?.id ? [
    `${a} — ટેકો મળે છે, સાથે કેટલાક ફેરફાર પણ જરૂરી છે.`, `${a} — ಬೆಂಬಲವಿದೆ, ಹೊಂದಾಣಿಕೆಯೂ ಬೇಕು.`,
    `${a} — पाठबळ आहे, पण जुळवूनही घ्यावे लागेल.`, `${a} — తోడ్పాటు ఉంది, సర్దుబాటు కూడా అవసరం.`,
  ] : [
    `${a} — આગળની દિશા તપાસો. ${b} — અહીં વધુ ધ્યાન આપો.`,
    `${a} — ಮುಂದಿನ ದಾರಿಯನ್ನು ಪರಿಶೀಲಿಸಿ. ${b} — ಇಲ್ಲಿ ಹೆಚ್ಚು ಗಮನ ಕೊಡಿ.`,
    `${a} — पुढची दिशा तपासा. ${b} — इथे अधिक लक्ष द्या.`,
    `${a} — ముందున్న మార్గాన్ని పరిశీలించండి. ${b} — ఇక్కడ ఎక్కువ శ్రద్ధ పెట్టండి.`,
  ] : a ? [
    `${a} — સહાયક સંકેતોને તમારા અનુભવ સાથે સરખાવી જુઓ.`,
    `${a} — ಅನುಕೂಲಕರ ಸೂಚನೆಗಳನ್ನು ನಿಮ್ಮ ಅನುಭವದೊಂದಿಗೆ ಹೋಲಿಸಿ ನೋಡಿ.`,
    `${a} — अनुकूल संकेत तुमच्या अनुभवाशी ताडून पाहा.`,
    `${a} — అనుకూల సూచనలను మీ అనుభవంతో పోల్చి చూడండి.`,
  ] : b ? [
    `${b} — તૈયારી અને મદદ પર ધ્યાન આપો.`, `${b} — ಸಿದ್ಧತೆ ಮತ್ತು ನೆರವಿನತ್ತ ಗಮನ ಕೊಡಿ.`,
    `${b} — तयारी आणि मदतीकडे लक्ष द्या.`, `${b} — సన్నద్ధత, సహాయంపై శ్రద్ధ పెట్టండి.`,
  ] : null;
  if (headline) put(guidance.title.hi, guidance.title.en, headline[i]);
  put(guidance.summary.hi, guidance.summary.en,
    items.map(item => title(item) + ' — ' + tones[item.tone][i] + '.').join(' '));
  return get;
}
