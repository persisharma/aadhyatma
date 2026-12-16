import type { Lang } from '@/data/gita/language';
import type { DashaGuide, GuideText } from '@/panchang/dashaGuide';
import { BHAVA_PLAIN } from '@/panchang/grahaReadingContent';
import { GRAHA_NAMES_EN, GRAHA_NAMES_HI } from '@/panchang/kundali';
import { periodName, regionalBhava, regionalGrahaName, regionalSign, regionalStrength } from './regionalGrahaFacts';
import { regionalHouses } from './regionalNarrative';

type Regional = Exclude<Lang, 'hi' | 'en'>;
const index = { gu: 0, kn: 1, mr: 2, te: 3 } as const;
const months = {
  gu: 'જાન્યુઆરી ફેબ્રુઆરી માર્ચ એપ્રિલ મે જૂન જુલાઈ ઑગસ્ટ સપ્ટેમ્બર ઑક્ટોબર નવેમ્બર ડિસેમ્બર',
  kn: 'ಜನವರಿ ಫೆಬ್ರವರಿ ಮಾರ್ಚ್ ಏಪ್ರಿಲ್ ಮೇ ಜೂನ್ ಜುಲೈ ಆಗಸ್ಟ್ ಸೆಪ್ಟೆಂಬರ್ ಅಕ್ಟೋಬರ್ ನವೆಂಬರ್ ಡಿಸೆಂಬರ್',
  mr: 'जानेवारी फेब्रुवारी मार्च एप्रिल मे जून जुलै ऑगस्ट सप्टेंबर ऑक्टोबर नोव्हेंबर डिसेंबर',
  te: 'జనవరి ఫిబ్రవరి మార్చి ఏప్రిల్ మే జూన్ జూలై ఆగస్టు సెప్టెంబర్ అక్టోబర్ నవంబర్ డిసెంబర్',
};
const englishMonths = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');

// Only the guide's already-rounded spans and already-local IST dates enter
// these two formatters. No device calendar, time zone or new clock read.
export function dateLabel(lang: Regional, range: string) {
  return range.replace(/\b[A-Z][a-z]{2}\b/g, m => months[lang].split(' ')[englishMonths.indexOf(m)] ?? m);
}

export function spanLabel(lang: Regional, span: string) {
  const i = index[lang];
  return span.replace(/(\d+) ([ymd])\b/g, (_, number: string, unit: string) => {
    const one = number === '1';
    const unitName = unit === 'y'
      ? ['વર્ષ', one ? 'ವರ್ಷ' : 'ವರ್ಷಗಳು', one ? 'वर्ष' : 'वर्षं', one ? 'సంవత్సరం' : 'సంవత్సరాలు']
      : unit === 'm'
        ? [one ? 'મહિનો' : 'મહિના', one ? 'ತಿಂಗಳು' : 'ತಿಂಗಳುಗಳು', one ? 'महिना' : 'महिने', one ? 'నెల' : 'నెలలు']
        : ['દિવસ', one ? 'ದಿನ' : 'ದಿನಗಳು', 'दिवस', one ? 'రోజు' : 'రోజులు'];
    return number + ' ' + unitName[i];
  });
}

export function regionalDashaGuide(lang: Lang, g: DashaGuide) {
  if (lang === 'hi' || lang === 'en') return;
  const i = index[lang];
  const { regionalLabel }: typeof import('./regionalLabels') = require('./regionalLabels');
  const values = new Map<string, string>();
  const key = (pair: GuideText) => pair.hi + '\0' + pair.en;
  const put = (pair: GuideText, text: string) => values.set(key(pair), text);
  const name = regionalGrahaName(lang, g.lord);
  const periodLord = periodName(lang, g.lord);
  const day = regionalLabel(lang, g.upay.vaarHi, g.upay.vaarEn)!;
  const { startAge, endAge, fromBirth, nowLord, afterLord, untilStart, rashiIndex } = g.displayFacts;
  const period = ['મહાદશા', 'ಮಹಾದಶೆ', 'महादशा', 'మహాదశ'][i];
  const age = ['ઉંમર', 'ವಯಸ್ಸು', 'वय', 'వయసు'][i];
  const years = spanLabel(lang, g.years + ' y');
  const dates = (value: string) => dateLabel(lang, value);
  const span = (value: string) => spanLabel(lang, value);
  put(g.title, periodLord + ' ' + period);
  put({ hi: g.datesEn, en: g.datesEn }, dates(g.datesEn));
  put(g.facts[0].value, dates(g.facts[0].value.en));
  put(g.facts[1].value, dates(g.facts[1].value.en));
  put(g.facts[2].value, years);
  if (!fromBirth) put(g.facts[0].sub, age + ' ' + startAge);
  put(g.facts[1].sub, age + ' ' + endAge);
  if (g.begins && untilStart) {
    const wait = span(untilStart);
    const after = afterLord ? periodName(lang, afterLord) : '';
    const suffix = after ? ' — ' + [
      `${after} મહાદશા પછી`, `${after} ಮಹಾದಶೆಯ ನಂತರ`,
      `${after} महादशेनंतर`, `${after} మహాదశ తర్వాత`,
    ][i] : '';
    put(g.begins, [`${wait} પછી શરૂ થશે`, `${wait} ಕಳೆದ ಮೇಲೆ ಆರಂಭ`,
      `${wait} उलटल्यावर सुरुवात`, `${wait} గడిచాక మొదలవుతుంది`][i] + suffix);
  }
  const start = fromBirth ? ['જન્મથી', 'ಹುಟ್ಟಿನಿಂದ', 'जन्मापासून', 'పుట్టినప్పటి నుంచి'][i]
    : [`${startAge} વર્ષની ઉંમરથી`, `${startAge}ನೇ ವಯಸ್ಸಿನಿಂದ`, `वयाच्या ${startAge} वर्षांपासून`, `${startAge} ఏళ్ల వయసు నుంచి`][i];
  const timing = [
    `${name}ની મહાદશા ${years} ચાલે છે. તમારા માટે આ સમય ${start} ${endAge} વર્ષની ઉંમર સુધીનો છે.`,
    `${name} ಮಹಾದಶೆಯ ಅವಧಿ ${years}. ನಿಮ್ಮ ಪಾಲಿಗೆ ಇದು ${start} ${endAge}ನೇ ವಯಸ್ಸಿನವರೆಗೆ ಇರುತ್ತದೆ.`,
    `${name} महादशा ${years} चालते. तुमच्यासाठी हा काळ ${start} वयाच्या ${endAge} वर्षांपर्यंत आहे.`,
    `${periodLord} మహాదశ కాలం ${years}. మీకు ఇది ${start} ${endAge} ఏళ్ల వయసు వరకు ఉంటుంది.`,
  ][i];
  const left = g.progress ? span(g.progress.leftEn) : '';
  const current = nowLord ? periodName(lang, nowLord) : '';
  const status = left ? [
    `હમણાં આ જ દશા ચાલે છે. હજી ${left} બાકી છે.`, `ಈಗ ಇದೇ ದಶೆ ನಡೆಯುತ್ತಿದೆ. ಇನ್ನೂ ${left} ಉಳಿದಿದೆ.`,
    `सध्या हीच दशा चालू आहे. उरलेला काळ ${left}.`, `ఇప్పుడు ఈ దశే నడుస్తోంది. మిగిలిన కాలం ${left}.`,
  ][i] : current ? [
    `હમણાં ${current}ની દશા ચાલે છે.`, `ಈಗ ${current} ದಶೆ ನಡೆಯುತ್ತಿದೆ.`,
    `सध्या ${current} महादशा चालू आहे.`, `ప్రస్తుతం ${current} మహాదశ నడుస్తోంది.`,
  ][i] : '';
  put(g.turn, [timing, status].filter(Boolean).join(' '));
  const area = BHAVA_PLAIN[g.house - 1];
  const topics = regionalLabel(lang, area.hi, area.en)!;
  const short = regionalLabel(lang, area.shortHi, area.shortEn)!;
  const house = regionalBhava(lang, g.house);
  const ordinal = regionalHouses(lang, [g.house]);
  const sign = regionalSign(lang, rashiIndex);
  const lordHi = GRAHA_NAMES_HI[g.lord];
  const lordEn = GRAHA_NAMES_EN[g.lord];
  put(g.houseTile.value, house);
  put(g.signTile.value, sign);
  const sub = g.signTile.sub;
  const strength = regionalStrength(lang, g.lord, rashiIndex, sub.hi, sub.en, true);
  if (strength) put(sub, strength);
  put({ hi: `${lordHi} का अर्थ`, en: `What ${lordEn} stands for` }, [
    `${name} શું સૂચવે છે`, `${name} ಏನನ್ನು ಸೂಚಿಸುತ್ತಾನೆ`, `${name} काय दर्शवतो`, `${name} దేనిని సూచిస్తాడు`,
  ][i]);
  put(g.lessonsTitle, [
    `પરંપરામાં ${name}ની દશાને આ ત્રણ બાબતો સાથે જોડે છે`,
    `ಪರಂಪರೆಯಲ್ಲಿ ${name} ದಶೆಯನ್ನು ಈ ಮೂರು ವಿಷಯಗಳೊಂದಿಗೆ ಕಾಣುತ್ತಾರೆ`,
    `परंपरेनुसार ${name} महादशा या तीन गोष्टींशी जोडलेली आहे`,
    `సంప్రదాయంలో ${periodLord} మహాదశను ఈ మూడు విషయాలతో ముడిపెడతారు`,
  ][i]);
  put({ hi: g.houseTile.value.hi + ' · ' + g.signTile.value.hi,
    en: g.houseTile.value.en + ' · ' + g.signTile.value.en }, house + ' · ' + sign);
  put({ hi: `${lordHi} इन भावों का भी स्वामी है`, en: `${lordEn} also looks after these houses` }, [
    `${name} આ ભાવોનો પણ સ્વામી છે`, `${name} ಈ ಭಾವಗಳಿಗೂ ಅಧಿಪತಿ`,
    `${name} या भावांचाही स्वामी आहे`, `${name} ఈ భావాలకు కూడా అధిపతి`,
  ][i]);
  const placement = [
    `તમારી કુંડળીમાં ${name} ${ordinal} ભાવમાં છે.`,
    `ನಿಮ್ಮ ಜಾತಕದಲ್ಲಿ ${name} ${ordinal} ಭಾವದಲ್ಲಿದ್ದಾನೆ.`,
    `तुमच्या कुंडलीत ${name} ${ordinal} भावात आहे.`,
    `మీ జాతకంలో ${name} ${ordinal} భావంలో ఉన్నాడు.`,
  ][i];
  put(g.houseHelp, [
    'કુંડળીમાં 12 ભાવ હોય છે. દરેક ભાવ જીવનનો એક ભાગ દર્શાવે છે.',
    'ಜಾತಕದಲ್ಲಿ 12 ಭಾವಗಳಿವೆ. ಪ್ರತಿ ಭಾವವೂ ಬದುಕಿನ ಒಂದು ಭಾಗವನ್ನು ಸೂಚಿಸುತ್ತದೆ.',
    'कुंडलीत 12 भाव असतात. प्रत्येक भाव आयुष्याचा एक भाग दर्शवतो.',
    'జాతకంలో 12 భావాలు ఉంటాయి. ప్రతి భావం జీవితంలోని ఒక భాగాన్ని సూచిస్తుంది.',
  ][i] + ' ' + placement);
  put(g.chartQuestion.q, [
    `${short} પર આની શું અસર છે?`, `${short} ಇವುಗಳ ಮೇಲೆ ಇದರ ಪರಿಣಾಮವೇನು?`,
    `${short} यावर याचा काय परिणाम होतो?`, `${short} విషయాల్లో దీని ప్రభావం ఏమిటి?`,
  ][i]);
  put(g.chartQuestion.a, placement + ' ' + [
    `આ ભાવ સૂચવે છે — ${topics}. તેથી પરંપરામાં આ દશાને જીવનના આ જ ભાગને ધ્યાનમાં રાખીને સમજવામાં આવે છે.`,
    `ಈ ಭಾವ ಸೂಚಿಸುವ ವಿಷಯಗಳು — ${topics}. ಆದ್ದರಿಂದ ಪರಂಪರೆಯಲ್ಲಿ ಈ ದಶೆಯನ್ನು ಬದುಕಿನ ಈ ಭಾಗದ ಮೂಲಕ ಅರ್ಥಮಾಡಿಕೊಳ್ಳುತ್ತಾರೆ.`,
    `या भावाचे विषय आहेत — ${topics}. त्यामुळे परंपरेनुसार या दशेचा अर्थ आयुष्याच्या याच भागाच्या संदर्भात लावतात.`,
    `ఈ భావం సూచించే విషయాలు — ${topics}. అందుకే సంప్రదాయంలో ఈ దశను జీవితంలోని ఈ భాగం ఆధారంగా అర్థం చేసుకుంటారు.`,
  ][i]);

  const node = g.lord === 'rahu' || g.lord === 'ketu';
  put({ hi: 'वार · ' + g.upay.vaarHi, en: 'Day · ' + g.upay.vaarEn },
    ['વાર', 'ದಿನ', 'वार', 'వారం'][i] + ' · ' + day);
  put({ hi: g.upay.vaarHi + ' · दान · सेवा · मंत्र', en: g.upay.vaarEn + ' · daan · seva · mantra' },
    day + [' · દાન · સેવા · મંત્ર', ' · ದಾನ · ಸೇವೆ · ಮಂತ್ರ', ' · दान · सेवा · मंत्र', ' · దానం · సేవ · మంత్రం'][i]);
  const ownDay = [
    `${day} એ ${name}નો પોતાનો વાર છે.`, `${day} ${name} ಗ್ರಹದ ಸ್ವಂತ ದಿನ.`,
    `${day} हा ${name} या ग्रहाचा स्वतःचा वार आहे.`, `${day} ${periodLord} గ్రహానికి సొంత వారం.`,
  ][i];
  const nodeDay = [
    `આ દશામાં ${name} માટે ${day} રાખવામાં આવે છે.`, `ಈ ದಶೆಯಲ್ಲಿ ${name} ಗ್ರಹಕ್ಕೆ ${day} ಮೀಸಲಾಗಿದೆ.`,
    `या दशेत ${name} या ग्रहासाठी ${day} ठरवला आहे.`, `ఈ దశలో ${periodLord} గ్రహం కోసం ${day} కేటాయించారు.`,
  ][i];
  put(g.dayHelp, (node ? nodeDay : ownDay) + ' ' + [
    `નીચેની ત્રણેય બાબતો દર ${day}ે કરો.`, `ಕೆಳಗಿನ ಮೂರನ್ನೂ ಪ್ರತಿ ${day} ಮಾಡಿ.`,
    `खालील तिन्ही गोष्टी दर ${day}ी करा.`, `కింద ఉన్న మూడింటినీ ప్రతి ${day} చేయండి.`,
  ][i]);
  put(g.malaHelp, [
    `માળામાં 108 મણકા હોય છે. એક આખો ફેરો એટલે એક માળા. દર ${day}ે એક વાર.`,
    `ಮಾಲೆಯಲ್ಲಿ 108 ಮಣಿಗಳಿವೆ. ಒಂದು ಪೂರ್ಣ ಸುತ್ತು ಎಂದರೆ ಒಂದು ಮಾಲೆ. ಪ್ರತಿ ${day} ಒಮ್ಮೆ.`,
    `माळेत 108 मणी असतात. एक पूर्ण फेरा म्हणजे एक माळ. दर ${day}ी एकदा.`,
    `మాలలో 108 పూసలు ఉంటాయి. ఒక పూర్తి చుట్టు అంటే ఒక మాల. ప్రతి ${day} ఒక్కసారి.`,
  ][i]);
  const [practice, weekday, service, beads] = g.why;
  put(practice.q, [
    `${name}નો જ ઉપાય શા માટે?`, `${name} ಗ್ರಹದ ಉಪಾಯವೇ ಏಕೆ?`,
    `${name} याच ग्रहाचा उपाय का?`, `${periodLord} గ్రహ ఉపాయమే ఎందుకు?`,
  ][i]);
  put(practice.a, [
    `આ ${g.years} વર્ષનો સ્વામી ${name} છે. એટલે પરંપરા પ્રમાણે આ ગાળામાં ${name}નો જ ઉપાય કરવામાં આવે છે, બીજા કોઈ ગ્રહનો નહીં.`,
    `ಈ ${g.years} ವರ್ಷಗಳ ಅಧಿಪತಿ ${name}. ಆದ್ದರಿಂದ ಪರಂಪರೆಯಲ್ಲಿ ಈ ಅವಧಿಗೆ ${name} ಗ್ರಹದ ಉಪಾಯವನ್ನೇ ಇಟ್ಟಿದ್ದಾರೆ, ಬೇರೆ ಗ್ರಹದ ಉಪಾಯವನ್ನಲ್ಲ.`,
    `या ${g.years} वर्षांचा स्वामी ${name} आहे. म्हणून परंपरेनुसार या काळात याच ग्रहाचा उपाय करतात, दुसऱ्या ग्रहाचा नाही.`,
    `ఈ ${g.years} సంవత్సరాలకు అధిపతి ${name}. అందుకే సంప్రదాయంలో ఈ కాలానికి ఈ గ్రహానికి సంబంధించిన ఉపాయమే చెబుతారు, వేరే గ్రహానిది కాదు.`,
  ][i]);
  put(weekday.q, [`${day} જ શા માટે?`, `${day}ವೇ ಏಕೆ?`, `${day}च का?`, `${day} ఎందుకు?`][i]);
  const borrowed = g.lord === 'rahu'
    ? ['શનિનો વાર શનિવાર (શનિવત્ રાહુ)', 'ಶನಿಯ ದಿನವಾದ ಶನಿವಾರ (ಶನಿವತ್ ರಾಹು)', 'शनीचा वार शनिवार (शनिवत् राहू)', 'శని వారమైన శనివారం (శనివత్ రాహు)'][i]
    : ['મંગળનો વાર મંગળવાર (કુજવત્ કેતુ)', 'ಕುಜನ ದಿನವಾದ ಮಂಗಳವಾರ (ಕುಜವತ್ ಕೇತು)', 'मंगळाचा वार मंगळवार (कुजवत् केतू)', 'కుజుడి వారమైన మంగళవారం (కుజవత్ కేతు)'][i];
  put(weekday.a, node ? [
    `${name}નો પોતાનો વાર નથી. પરંપરામાં તેના માટે ${borrowed} રાખ્યો છે. દાન પણ એ જ વારની પરંપરા પ્રમાણે છે.`,
    `${name} ಗ್ರಹಕ್ಕೆ ಸ್ವಂತ ದಿನವಿಲ್ಲ. ಪರಂಪರೆಯಲ್ಲಿ ಅದಕ್ಕೆ ${borrowed} ಮೀಸಲಾಗಿದೆ. ದಾನವೂ ಅದೇ ದಿನದ ಪರಂಪರೆಯಿಂದ ಬಂದಿದೆ.`,
    `${name} या ग्रहाचा स्वतःचा वार नाही. परंपरेनुसार त्यासाठी ${borrowed} ठरवला आहे. दानही त्याच वाराच्या परंपरेतून आलं आहे.`,
    `${periodLord} గ్రహానికి సొంత వారం లేదు. సంప్రదాయంలో ఈ గ్రహానికి ${borrowed} కేటాయించారు. దానం కూడా ఆ వార సంప్రదాయం నుంచే వచ్చింది.`,
  ][i] : ownDay + ' ' + [
    'વાર અને દાન બંને વારની પરંપરા પ્રમાણે છે.', 'ದಿನ ಮತ್ತು ದಾನ ಎರಡೂ ವಾರದ ಪರಂಪರೆಯಿಂದ ಬಂದಿವೆ.',
    'वार आणि दान दोन्ही वाराच्या परंपरेतून आले आहेत.', 'రోజు, దానం రెండూ వార సంప్రదాయం నుంచి వచ్చాయి.',
  ][i]);
  const keywords = g.lessons.map(({ word }) => regionalLabel(lang, word.hi, word.en)).join(', ');
  put(service.a, [
    `આ સેવા ${name}ના સ્વભાવને અનુરૂપ છે — ${keywords}.`,
    `ಈ ಸೇವೆ ${name} ಗ್ರಹದ ಸ್ವಭಾವಕ್ಕೆ ಅನುಗುಣವಾಗಿದೆ — ${keywords}.`,
    `ही सेवा ${name} या ग्रहाच्या स्वभावाला अनुसरून आहे — ${keywords}.`,
    `ఈ సేవ ${periodLord} గ్రహం స్వభావానికి అనుగుణంగా ఉంటుంది — ${keywords}.`,
  ][i]);
  put(beads.a, [
    `આ ${name}નો બીજમંત્ર છે. દર ${day}ે એક માળા. હેતુ નિયમિત અભ્યાસનો છે, કોઈ ગણતરી પૂરી કરવાનો નથી.`,
    `ಇದು ${name} ಗ್ರಹದ ಬೀಜಮಂತ್ರ. ಪ್ರತಿ ${day} ಒಂದು ಮಾಲೆ. ಉದ್ದೇಶ ನಿಯಮಿತ ಅಭ್ಯಾಸ, ಎಣಿಕೆ ಮುಗಿಸುವುದಲ್ಲ.`,
    `हा ${name} या ग्रहाचा बीजमंत्र आहे. दर ${day}ी एक माळ. उद्देश नियमित सरावाचा आहे, ठरलेली संख्या पूर्ण करण्याचा नाही.`,
    `ఇది ${periodLord} బీజమంత్రం. ప్రతి ${day} ఒక మాల. క్రమం తప్పకుండా సాధన చేయడమే ఉద్దేశం, లెక్క పూర్తి చేయడం కాదు.`,
  ][i]);
  const accessibility = {
    back: ['દશા ટૅબ પર પાછા જાઓ', 'ದಶೆ ಟ್ಯಾಬಿಗೆ ಹಿಂತಿರುಗಿ', 'दशेच्या टॅबवर परत जा', 'దశ ట్యాబ్‌కు తిరిగి వెళ్లండి'][i],
    index: ['માર્ગદર્શિકાની સૂચિ', 'ಮಾರ್ಗದರ್ಶಿಯ ಸೂಚಿ', 'मार्गदर्शिकेची अनुक्रमणिका', 'మార్గదర్శిని సూచిక'][i],
    backToIndex: ['માર્ગદર્શિકાની સૂચિ પર પાછા જાઓ', 'ಮಾರ್ಗದರ್ಶಿಯ ಸೂಚಿಗೆ ಹಿಂತಿರುಗಿ', 'मार्गदर्शिकेच्या अनुक्रमणिकेवर परत जा', 'మార్గదర్శిని సూచికకు తిరిగి వెళ్లండి'][i],
    read: ['વાંચ્યું', 'ಓದಲಾಗಿದೆ', 'वाचलं', 'చదివారు'][i],
    thisPeriod: ['આ દશા', 'ಈ ದಶೆ', 'ही दशा', 'ఈ దశ'][i],
    running: ['હાલ ચાલુ છે', 'ಈಗ ನಡೆಯುತ್ತಿದೆ', 'सध्या चालू आहे', 'ప్రస్తుతం నడుస్తోంది'][i],
    highlightedHouse: [
      `12માંથી ${house} દર્શાવ્યો છે`, `12 ಭಾವಗಳಲ್ಲಿ ${house} ಗುರುತಿಸಲಾಗಿದೆ`,
      `12 पैकी ${house} ठळक केला आहे`, `12 భావాల్లో ${house} గుర్తించారు`,
    ][i],
    highlightedDay: [`${day} દર્શાવ્યો છે`, `${day} ಗುರುತಿಸಲಾಗಿದೆ`, `${day} ठळक केला आहे`, `${day} గుర్తించారు`][i],
    causes: [
      'આ સેવાક્ષેત્રો વિશે વાંચવા અને ચકાસેલી સંસ્થાઓ જોવા દાન-પુણ્ય ખોલો',
      'ಈ ಸೇವಾ ಕ್ಷೇತ್ರಗಳ ಬಗ್ಗೆ ಓದಲು ಮತ್ತು ಪರಿಶೀಲಿಸಿದ ಸಂಸ್ಥೆಗಳನ್ನು ನೋಡಲು ದಾನ ಪುಣ್ಯ ತೆರೆಯಿರಿ',
      'या सेवाक्षेत्रांविषयी वाचण्यासाठी आणि पडताळलेल्या संस्था पाहण्यासाठी दान-पुण्य उघडा',
      'ఈ సేవా రంగాల గురించి చదవడానికి, ధృవీకరించిన సంస్థలను చూడడానికి దానపుణ్యం తెరవండి',
    ][i],
    chant: [
      `માળા પર ${name}ના બીજમંત્રનો જપ કરો`, `ಮಾಲೆಯಲ್ಲಿ ${name} ಗ್ರಹದ ಬೀಜಮಂತ್ರ ಜಪಿಸಿ`,
      `माळेवर ${name} या ग्रहाच्या बीजमंत्राचा जप करा`, `మాలతో ${periodLord} బీజమంత్రాన్ని జపించండి`,
    ][i],
    ask: ['પ્રશ્નમાં આ વિષે પૂછો', 'ಪ್ರಶ್ನೆಯಲ್ಲಿ ಇದರ ಬಗ್ಗೆ ಕೇಳಿ', 'प्रश्न विभागात याबद्दल विचारा', 'ప్రశ్న విభాగంలో దీని గురించి అడగండి'][i],
  };
  return { accessibility, get: (pair: GuideText) => values.get(key(pair)), dates, span };
}
