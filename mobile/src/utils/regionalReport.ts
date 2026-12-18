import type { Lang } from '@/data/gita/language';
import { getCurrentDasha, HOUSE_THEME_EN, HOUSE_THEME_HI, type Graha, type KundaliChart } from '@/panchang/kundali';
import { formatIstDateEn } from '@/panchang/reportFormat';
import { RASHI_LORD, notablePlacements } from '@/panchang/kundaliReport';
import type { KundaliReportModel, KundaliReportSection } from '@/panchang/kundaliReportModel';
import { computeCombinations } from '@/panchang/kundaliYoga';
import { regionalCombination } from './regionalCombinations';
import { regionalPeriods } from './regionalPeriods';
import { regionalBhava, regionalGrahaName, regionalInBhava, regionalSign } from './regionalGrahaFacts';
import { dateLabel, spanLabel } from './regionalDashaGuide';
import { contentByLang, meaningByLang } from './localize';

type Regional = Exclude<Lang, 'hi' | 'en'>;
const index = { gu: 0, kn: 1, mr: 2, te: 3 } as const;

// The twelve signs and the 27 birth stars follow the engine's order.
const qualities = [
  ['પહેલ, નિખાલસતા અને ઊર્જા', 'ಮುಂದಾಳತ್ವ, ನೇರ ನುಡಿ ಮತ್ತು ಚೈತನ್ಯ', 'पुढाकार, स्पष्टवक्तेपणा आणि ऊर्जा', 'చొరవ, సూటిదనం, శక్తి'],
  ['સ્થિરતા, ધીરજ અને સંચય', 'ಸ್ಥಿರತೆ, ತಾಳ್ಮೆ ಮತ್ತು ಸಂಗ್ರಹ', 'स्थैर्य, संयम आणि संचय', 'స్థిరత్వం, ఓర్పు, పొదుపు'],
  ['જિજ્ઞાસા, સંવાદ અને ચપળતા', 'ಕುತೂಹಲ, ಸಂವಾದ ಮತ್ತು ಚುರುಕುತನ', 'कुतूहल, संवाद आणि चपळता', 'జిజ్ఞాస, సంభాషణ, చురుకుదనం'],
  ['પોષણ, સ્મૃતિ અને સંવેદનશીલતા', 'ಪೋಷಣೆ, ನೆನಪು ಮತ್ತು ಸೂಕ್ಷ್ಮಸಂವೇದನೆ', 'संगोपन, स्मरणशक्ती आणि संवेदनशीलता', 'పోషణ, జ్ఞాపకశక్తి, సున్నితత్వం'],
  ['તેજ, નેતૃત્વ અને આત્મવિશ્વાસ', 'ತೇಜಸ್ಸು, ನಾಯಕತ್ವ ಮತ್ತು ಆತ್ಮವಿಶ್ವಾಸ', 'तेज, नेतृत्व आणि आत्मविश्वास', 'తేజస్సు, నాయకత్వం, ఆత్మవిశ్వాసం'],
  ['વિશ્લેષણ, સેવા અને શુદ્ધતા', 'ವಿಶ್ಲೇಷಣೆ, ಸೇವೆ ಮತ್ತು ಶುದ್ಧತೆ', 'विश्लेषण, सेवा आणि शुद्धता', 'విశ్లేషణ, సేవ, శుద్ధి'],
  ['સંતુલન, સૌંદર્ય અને સંબંધો', 'ಸಮತೋಲನ, ಸೌಂದರ್ಯ ಮತ್ತು ಸಂಬಂಧಗಳು', 'समतोल, सौंदर्य आणि नाती', 'సమతుల్యత, సౌందర్యం, బంధాలు'],
  ['ઊંડાણ, દૃઢતા અને પરિવર્તન', 'ಆಳ, ದೃಢತೆ ಮತ್ತು ಪರಿವರ್ತನೆ', 'खोली, निर्धार आणि परिवर्तन', 'లోతు, దృఢత్వం, పరివర్తన'],
  ['વિસ્તાર, ધર્મ અને આશા', 'ವಿಸ್ತಾರ, ಧರ್ಮ ಮತ್ತು ಆಶಾವಾದ', 'विस्तार, धर्म आणि आशावाद', 'విస్తరణ, ధర్మం, ఆశాభావం'],
  ['શિસ્ત, કર્મ અને વ્યવહારુ અભિગમ', 'ಶಿಸ್ತು, ಕೆಲಸ ಮತ್ತು ವ್ಯಾವಹಾರಿಕತೆ', 'शिस्त, काम आणि व्यवहारज्ञान', 'క్రమశిక్షణ, పని, ఆచరణాత్మకత'],
  ['ચિંતન, સમુદાય અને નવીનતા', 'ಚಿಂತನೆ, ಸಮುದಾಯ ಮತ್ತು ಹೊಸತನ', 'चिंतन, समुदाय आणि नावीन्य', 'చింతన, సమాజం, నవ్యత'],
  ['કરુણા, કલ્પના અને શ્રદ્ધા', 'ಕರುಣೆ, ಕಲ್ಪನೆ ಮತ್ತು ಶ್ರದ್ಧೆ', 'करुणा, कल्पनाशक्ती आणि श्रद्धा', 'కరుణ, ఊహాశక్తి, శ్రద్ధ'],
];
const stars = {
  gu: 'અશ્વિની|ભરણી|કૃત્તિકા|રોહિણી|મૃગશિરા|આર્દ્રા|પુનર્વસુ|પુષ્ય|આશ્લેષા|મઘા|પૂર્વા ફાલ્ગુની|ઉત્તરા ફાલ્ગુની|હસ્ત|ચિત્રા|સ્વાતિ|વિશાખા|અનુરાધા|જ્યેષ્ઠા|મૂળ|પૂર્વાષાઢા|ઉત્તરાષાઢા|શ્રવણ|ધનિષ્ઠા|શતભિષા|પૂર્વાભાદ્રપદ|ઉત્તરાભાદ્રપદ|રેવતી',
  kn: 'ಅಶ್ವಿನಿ|ಭರಣಿ|ಕೃತ್ತಿಕಾ|ರೋಹಿಣಿ|ಮೃಗಶಿರಾ|ಆರ್ದ್ರಾ|ಪುನರ್ವಸು|ಪುಷ್ಯ|ಆಶ್ಲೇಷಾ|ಮಘಾ|ಪೂರ್ವ ಫಲ್ಗುಣಿ|ಉತ್ತರ ಫಲ್ಗುಣಿ|ಹಸ್ತ|ಚಿತ್ರಾ|ಸ್ವಾತಿ|ವಿಶಾಖಾ|ಅನುರಾಧಾ|ಜ್ಯೇಷ್ಠಾ|ಮೂಲ|ಪೂರ್ವಾಷಾಢ|ಉತ್ತರಾಷಾಢ|ಶ್ರವಣ|ಧನಿಷ್ಠಾ|ಶತಭಿಷಾ|ಪೂರ್ವಾಭಾದ್ರಪದ|ಉತ್ತರಾಭಾದ್ರಪದ|ರೇವತಿ',
  mr: 'अश्विनी|भरणी|कृत्तिका|रोहिणी|मृगशीर्ष|आर्द्रा|पुनर्वसू|पुष्य|आश्लेषा|मघा|पूर्वा फाल्गुनी|उत्तरा फाल्गुनी|हस्त|चित्रा|स्वाती|विशाखा|अनुराधा|ज्येष्ठा|मूळ|पूर्वाषाढा|उत्तराषाढा|श्रवण|धनिष्ठा|शतभिषा|पूर्वाभाद्रपदा|उत्तराभाद्रपदा|रेवती',
  te: 'అశ్విని|భరణి|కృత్తిక|రోహిణి|మృగశిర|ఆరుద్ర|పునర్వసు|పుష్యమి|ఆశ్లేష|మఖ|పుబ్బ|ఉత్తర|హస్త|చిత్త|స్వాతి|విశాఖ|అనూరాధ|జ్యేష్ఠ|మూల|పూర్వాషాఢ|ఉత్తరాషాఢ|శ్రవణం|ధనిష్ఠ|శతభిషం|పూర్వాభాద్ర|ఉత్తరాభాద్ర|రేవతి',
};
const starQualities = [
  ['તત્પરતા અને આરોગ્ય', 'ಚುರುಕುತನ ಮತ್ತು ಆರೋಗ್ಯ', 'तत्परता आणि आरोग्य', 'చురుకుదనం, ఆరోగ్యం'],
  ['ધારણશક્તિ અને સંયમ', 'ಧಾರಣಶಕ್ತಿ ಮತ್ತು ಸಂಯಮ', 'धारणाशक्ती आणि संयम', 'ధారణశక్తి, నిగ్రహం'],
  ['તેજ અને શુદ્ધિ', 'ತೇಜಸ್ಸು ಮತ್ತು ಶುದ್ಧಿ', 'तेज आणि शुद्धी', 'తేజస్సు, శుద్ధి'],
  ['સર્જન અને પોષણ', 'ಸೃಷ್ಟಿ ಮತ್ತು ಪೋಷಣೆ', 'निर्मिती आणि पोषण', 'సృష్టి, పోషణ'],
  ['શોધ અને કોમળતા', 'ಹುಡುಕಾಟ ಮತ್ತು ಮೃದುತ್ವ', 'शोध आणि कोमलता', 'అన్వేషణ, మృదుత్వం'],
  ['તીવ્રતા અને નવી શરૂઆત', 'ತೀವ್ರತೆ ಮತ್ತು ನವೀಕರಣ', 'तीव्रता आणि नवी सुरुवात', 'తీవ్రత, పునరుద్ధరణ'],
  ['પુનરાગમન અને આશ્રય', 'ಮರಳಿ ಬರುವುದು ಮತ್ತು ಆಶ್ರಯ', 'पुनरागमन आणि आश्रय', 'తిరిగి రావడం, ఆశ్రయం'],
  ['પોષણ અને શ્રદ્ધા', 'ಪೋಷಣೆ ಮತ್ತು ಶ್ರದ್ಧೆ', 'पोषण आणि श्रद्धा', 'పోషణ, శ్రద్ధ'],
  ['સૂક્ષ્મતા અને અંતર્દૃષ્ટિ', 'ಸೂಕ್ಷ್ಮತೆ ಮತ್ತು ಒಳನೋಟ', 'सूक्ष्मता आणि अंतर्दृष्टी', 'సూక్ష్మత, అంతర్దృష్టి'],
  ['પરંપરા અને ગૌરવ', 'ಪರಂಪರೆ ಮತ್ತು ಘನತೆ', 'परंपरा आणि प्रतिष्ठा', 'సంప్రదాయం, గౌరవం'],
  ['વિશ્રામ અને આનંદ', 'ವಿಶ್ರಾಂತಿ ಮತ್ತು ಆನಂದ', 'विश्रांती आणि आनंद', 'విశ్రాంతి, ఆనందం'],
  ['મૈત્રી અને વચનપાલન', 'ಮೈತ್ರಿ ಮತ್ತು ಮಾತು ಉಳಿಸಿಕೊಳ್ಳುವುದು', 'मैत्री आणि वचनपालन', 'మైత్రి, మాట నిలబెట్టుకోవడం'],
  ['કૌશલ્ય અને હસ્તકલા', 'ಕೌಶಲ ಮತ್ತು ಕರಕುಶಲ', 'कौशल्य आणि हस्तकला', 'నైపుణ్యం, చేతివృత్తి'],
  ['રચના અને સૌંદર્ય', 'ವಿನ್ಯಾಸ ಮತ್ತು ಸೌಂದರ್ಯ', 'रचना आणि सौंदर्य', 'రచన, సౌందర్యం'],
  ['સ્વતંત્રતા અને લવચીકતા', 'ಸ್ವಾತಂತ್ರ್ಯ ಮತ್ತು ಹೊಂದಿಕೊಳ್ಳುವ ಗುಣ', 'स्वातंत्र्य आणि लवचीकपणा', 'స్వాతంత్ర్యం, అనుకూలత'],
  ['લક્ષ્ય અને નિષ્ઠા', 'ಗುರಿ ಮತ್ತು ನಿಷ್ಠೆ', 'ध्येय आणि निष्ठा', 'లక్ష్యం, నిష్ఠ'],
  ['મિત્રતા અને ભક્તિ', 'ಸ್ನೇಹ ಮತ್ತು ಭಕ್ತಿ', 'मैत्री आणि भक्ती', 'స్నేహం, భక్తి'],
  ['વરિષ્ઠતા અને રક્ષણ', 'ಹಿರಿತನ ಮತ್ತು ರಕ್ಷಣೆ', 'ज्येष्ठत्व आणि संरक्षण', 'పెద్దరికం, రక్షణ'],
  ['મૂળ અને જિજ્ઞાસા', 'ಬೇರುಗಳು ಮತ್ತು ಕುತೂಹಲ', 'मुळे आणि जिज्ञासा', 'మూలాలు, జిజ్ఞాస'],
  ['ઉત્સાહ અને દૃઢ આશા', 'ಉತ್ಸಾಹ ಮತ್ತು ದೃಢವಾದ ಭರವಸೆ', 'उत्साह आणि दृढ आशा', 'ఉత్సాహం, దృఢమైన ఆశ'],
  ['સતત પ્રયત્ન અને સિદ્ધાંતનિષ્ઠા', 'ನಿರಂತರ ಪ್ರಯತ್ನ ಮತ್ತು ತತ್ತ್ವನಿಷ್ಠೆ', 'सातत्यपूर्ण प्रयत्न आणि तत्त्वनिष्ठा', 'నిరంతర కృషి, సూత్రాల పట్ల నిబద్ధత'],
  ['સાંભળવું અને શીખવું', 'ಆಲಿಸುವುದು ಮತ್ತು ಕಲಿಯುವುದು', 'ऐकणे आणि शिकणे', 'వినడం, నేర్చుకోవడం'],
  ['લય અને સમૃદ્ધિ', 'ಲಯ ಮತ್ತು ಸಮೃದ್ಧಿ', 'लय आणि समृद्धी', 'లయ, సమృద్ధి'],
  ['એકાંત અને ઉપચાર', 'ಏಕಾಂತ ಮತ್ತು ಚಿಕಿತ್ಸೆ', 'एकांत आणि उपचार', 'ఏకాంతం, చికిత్స'],
  ['તપ અને ગહન ચિંતન', 'ತಪಸ್ಸು ಮತ್ತು ಆಳವಾದ ಚಿಂತನೆ', 'तप आणि सखोल चिंतन', 'తపస్సు, గాఢమైన చింతన'],
  ['સ્થિરતા અને કરુણા', 'ಸ್ಥಿರತೆ ಮತ್ತು ಕರುಣೆ', 'स्थैर्य आणि करुणा', 'స్థిరత్వం, కరుణ'],
  ['કરુણા અને માર્ગદર્શન', 'ಕರುಣೆ ಮತ್ತು ಮಾರ್ಗದರ್ಶನ', 'करुणा आणि मार्गदर्शन', 'కరుణ, మార్గదర్శనం'],
];

// A view of the freshly built report. Keep the bilingual model, the separate
// handoff, section order, age gates and evidence unchanged.
export function regionalReport(lang: Regional, chart: KundaliChart, report: KundaliReportModel, birthDate: string, now: Date) {
  const i = index[lang];
  const { ageBand: band, name, moonNakshatraIndex: star, moonPada: pada, lagnaRashiIndex: lagna } = report;
  const sign = (n: number) => regionalSign(lang, n);
  const planet = (g: Graha) => regionalGrahaName(lang, g);
  const bhava = (h: number) => regionalBhava(lang, h);
  const theme = (h: number) => contentByLang(lang, HOUSE_THEME_HI[h - 1], HOUSE_THEME_EN[h - 1]);
  const position = (g: Graha) => chart.grahas.find(p => p.graha === g)!;
  const moon = position('moon');
  const starName = stars[lang].split('|')[star];
  const lagnaLord = RASHI_LORD[lagna];
  const lordName = planet(lagnaLord);
  const seat = position(lagnaLord).house;
  const age = spanLabel(lang, report.ageLabelEn);
  const date = dateLabel(lang, report.asOfLabelEn);
  const owner = band === 'adult' ? ['તમારી', 'ನಿಮ್ಮ', 'तुमची', 'మీ'][i]
    : name ? [name + 'ની', name + ' ಅವರ', name + ' यांची', name + ' గారి'][i]
      : ['બાળકની', 'ಮಗುವಿನ', 'मुलाची', 'చిన్నారి'][i];
  const subject = [owner + ' કુંડળી', owner + ' ಜಾತಕ', owner + ' कुंडली', owner + ' జాతకం'][i];
  const inChart = [subject + 'માં', subject + 'ದಲ್ಲಿ', owner.slice(0, -1) + '्या कुंडलीत', owner + ' జాతకంలో'][i];
  const starTitle = [starName + ' નક્ષત્ર', starName + ' ನಕ್ಷತ್ರ', starName + ' नक्षत्र', starName + ' నక్షత్రం'][i];
  const starFoot = [`પદ ${pada}`, `ಪಾದ ${pada}`, `चरण ${pada}`, `పాదం ${pada}`][i];
  const rising = sign(lagna) + [' લગ્ન', ' ಲಗ್ನ', ' लग्न', ' లగ్నం'][i];
  const lunar = sign(moon.rashiIndex);
  const moonTitle = [`${lunar} રાશિમાં ચંદ્ર`, `${lunar} ರಾಶಿಯಲ್ಲಿ ಚಂದ್ರ`, `${lunar} राशीत चंद्र`, `${lunar} రాశిలో చంద్రుడు`][i];
  const inHouse = (h: number) => regionalInBhava(lang, h, theme(h));
  const notable = notablePlacements(chart).map(p => {
    const strength = p.dignity === 'own' ? ['સ્વરાશિ', 'ಸ್ವರಾಶಿ', 'स्वराशी', 'స్వరాశి'][i]
      : p.dignity === 'exalted' ? ['ઉચ્ચ', 'ಉಚ್ಚ', 'उच्च', 'ఉచ్చ'][i] : '';
    return [planet(p.graha), strength, bhava(p.house)].filter(Boolean).join(' ');
  }).join(' · ') || ['કોઈ ખાસ સ્થિતિ નથી', 'ವಿಶೇಷ ಗ್ರಹಸ್ಥಿತಿ ಇಲ್ಲ', 'विशेष ग्रहस्थिती नाही', 'ప్రత్యేక గ్రహస్థితి లేదు'][i];

  function life(h: number) {
    const r = chart.houses[h - 1];
    const l = RASHI_LORD[r];
    const occupants = chart.grahas.filter(g => g.house === h).map(g => planet(g.graha)).join(', ');
    const placement = occupants
      ? [`આ ભાવમાં — ${occupants}.`, `ಈ ಭಾವದಲ್ಲಿ — ${occupants}.`, `या भावात — ${occupants}.`, `ఈ భావంలో — ${occupants}.`][i]
      : ['આ ભાવમાં કોઈ ગ્રહ નથી. ત્યારે પરંપરા મુજબ તેના સ્વામીની સ્થિતિ પરથી ભાવનું ફળ જોવાય છે.',
        'ಈ ಭಾವದಲ್ಲಿ ಗ್ರಹಗಳಿಲ್ಲ. ಆಗ ಪರಂಪರೆಯಂತೆ ಭಾವದ ಅಧಿಪತಿಯ ಸ್ಥಾನದಿಂದ ಈ ಭಾವವನ್ನು ಅರ್ಥೈಸುತ್ತಾರೆ.',
        'या भावात कोणताही ग्रह नाही. अशा वेळी परंपरेनुसार भावस्वामीच्या स्थानावरून या भावाचा विचार करतात.',
        'ఈ భావంలో గ్రహాలేవీ లేవు. అప్పుడు సంప్రదాయం ప్రకారం భావాధిపతి స్థానాన్ని బట్టి ఈ భావాన్ని అర్థం చేసుకుంటారు.'][i];
    const quality = qualities[r][i];
    const at = bhava(position(l).house);
    return {
      label: bhava(h),
      value: sign(r) + [' · સ્વામી ', ' · ಅಧಿಪತಿ ', ' · स्वामी ', ' · అధిపతి '][i] + planet(l),
      text: [
        `${inHouse(h)} ${sign(r)} રાશિ છે. પરંપરા મુજબ આ રાશિના ગુણ છે — ${quality}. ભાવનો સ્વામી ${planet(l)} ${inChart} ${at}માં છે.`,
        `${inHouse(h)} ${sign(r)} ರಾಶಿ ಇದೆ. ಪರಂಪರೆಯ ಪ್ರಕಾರ ಈ ರಾಶಿಯ ಗುಣಗಳು — ${quality}. ಭಾವದ ಅಧಿಪತಿ ${planet(l)} ${inChart} ${at}ದಲ್ಲಿದ್ದಾನೆ.`,
        `${inHouse(h)} ${sign(r)} रास आहे. परंपरेनुसार या राशीचे गुण आहेत — ${quality}. भावाचा स्वामी ${planet(l)} ${inChart} ${at}ात आहे.`,
        `${inHouse(h)} ఉన్న రాశి ${sign(r)}. సంప్రదాయం ఈ రాశితో ముడిపెట్టే లక్షణాలు — ${quality}. ${inChart} ఈ భావాధిపతి ${planet(l)} ${at}లో ఉన్నాడు.`,
      ][i] + ' ' + placement,
    };
  }
  const closing = {
    adult: ['આ ભાવોને સાથે વાંચો. વિષયને ક્યાંથી બળ મળે છે તે સ્વામીના સ્થાન પરથી સમજાય છે. તે કેવી રીતે વ્યક્ત થાય છે તે ભાવમાં રહેલા ગ્રહો પરથી સમજાય છે.',
      'ಈ ಭಾವಗಳನ್ನು ಒಟ್ಟಾಗಿ ಓದಿ. ವಿಷಯಕ್ಕೆ ಎಲ್ಲಿಂದ ಬಲ ಸಿಗುತ್ತದೆ ಎಂಬುದನ್ನು ಅಧಿಪತಿಯ ಸ್ಥಾನ ಸೂಚಿಸುತ್ತದೆ. ಅದು ಹೇಗೆ ವ್ಯಕ್ತವಾಗುತ್ತದೆ ಎಂಬುದನ್ನು ಭಾವದಲ್ಲಿರುವ ಗ್ರಹಗಳು ಸೂಚಿಸುತ್ತವೆ.',
      'या भावांचा एकत्र विचार करा. विषयाला बळ कुठून मिळते हे स्वामीच्या स्थानावरून, तर तो कसा प्रकट होतो हे भावातील ग्रहांवरून दिसते.',
      'ఈ భావాలను కలిపి చదవండి. అంశానికి ఎక్కడి నుంచి బలం వస్తుందో భావాధిపతి స్థానం సూచిస్తుంది. అది ఎలా వ్యక్తమవుతుందో ఆ భావంలోని గ్రహాలు సూచిస్తాయి.'],
    child: ['આ ભાગ માતા-પિતાને બાળકનું અવલોકન કરવામાં અને તેને પ્રોત્સાહન આપવામાં મદદ કરે છે. બાળકનો સ્વભાવ હજી ઘડાય છે. આ તો તેની પહેલી રૂપરેખા છે.',
      'ಮಗುವನ್ನು ಗಮನಿಸಿ ಪ್ರೋತ್ಸಾಹಿಸಲು ಪೋಷಕರಿಗಾಗಿ ಈ ಭಾಗ. ಮಗುವಿನ ಸ್ವಭಾವ ಇನ್ನೂ ರೂಪುಗೊಳ್ಳುತ್ತಿದೆ. ಇದು ಅದರ ಮೊದಲ ಸ್ಥೂಲ ಚಿತ್ರ.',
      'पालकांनी निरीक्षण करून प्रोत्साहन द्यावे यासाठी हा भाग आहे. मुलाचा स्वभाव अजून घडतो आहे. ही त्याची पहिली रूपरेषा आहे.',
      'తల్లిదండ్రులు గమనించి ప్రోత్సహించడానికి ఈ భాగం. చిన్నారి స్వభావం ఇంకా రూపుదిద్దుకుంటోంది. ఇది దాని తొలి రూపురేఖ మాత్రమే.'],
    adolescent: ['માતા-પિતા અહીં જોઈ શકે છે કે ક્યાં સહજ બળ છે અને ક્યાં ધીરજની જરૂર છે. આનો ઉપયોગ પ્રોત્સાહન આપવા માટે કરો. સરખામણી કે દબાણ ટાળો.',
      'ಎಲ್ಲಿ ಸಹಜ ಬಲವಿದೆ, ಎಲ್ಲಿ ತಾಳ್ಮೆ ಬೇಕು ಎಂಬುದನ್ನು ಪೋಷಕರಿಗೆ ಈ ಭಾಗ ತಿಳಿಸುತ್ತದೆ. ಪ್ರೋತ್ಸಾಹಿಸಲು ಬಳಸಿ. ಹೋಲಿಕೆ ಅಥವಾ ಒತ್ತಡ ಬೇಡ.',
      'सहज बळ कुठे आहे आणि संयम कुठे हवा हे पालकांना या भागातून दिसते. याचा उपयोग प्रोत्साहन देण्यासाठी करा. तुलना किंवा दबाव टाळा.',
      'సహజ బలం ఎక్కడ ఉందో, ఓర్పు ఎక్కడ అవసరమో తల్లిదండ్రులకు ఈ భాగం చెబుతుంది. ప్రోత్సహించడానికి ఉపయోగించండి. పోల్చడం, ఒత్తిడి తేవడం మానండి.'],
  }[band][i];

  const readings: Record<string, string[]> = {
    summary: [[
      `આ વિવેચન ${owner} સાચવેલી જન્મકુંડળી પરથી તૈયાર કર્યું છે. ઍપની કુંડળીની જેમ અહીં પણ લાહિરી (ચિત્રપક્ષ) અયનાંશ અને પૂર્ણ રાશિ ભાવ પદ્ધતિ વપરાય છે.`,
      `ಉಳಿಸಿದ ${owner} ಜನ್ಮಜಾತಕದಿಂದ ಈ ವಿವರಣೆಯನ್ನು ಸಿದ್ಧಪಡಿಸಲಾಗಿದೆ. ಆ್ಯಪ್‌ನ ಜಾತಕದಲ್ಲಿರುವ ಲಾಹಿರಿ (ಚಿತ್ರಪಕ್ಷ) ಅಯನಾಂಶ ಮತ್ತು ಪೂರ್ಣ ರಾಶಿ ಭಾವ ಪದ್ಧತಿಯನ್ನೇ ಇಲ್ಲಿ ಬಳಸಲಾಗಿದೆ.`,
      `हे विवेचन ${inChart} नोंदवलेल्या जन्मतपशिलांवरून तयार केले आहे. अ‍ॅपमधील कुंडलीप्रमाणेच लाहिरी (चित्रपक्ष) अयनांश आणि पूर्ण राशी भावपद्धत वापरली आहे.`,
      `భద్రపరచిన ${owner} జన్మ జాతకం ఆధారంగా ఈ వివరణ రూపొందింది. యాప్‌లోని జాతకంలో వాడిన లాహిరి (చిత్రపక్ష) అయనాంశం, పూర్ణ రాశి భావ పద్ధతినే ఇక్కడా వాడాం.`,
    ][i]],
    lagna: [[
      `જન્મ સમયે પૂર્વ ક્ષિતિજે ${sign(lagna)} રાશિ ઊગતી હતી. પરંપરા મુજબ તેના ગુણો છે — ${qualities[lagna][i]}. પ્રથમ ભાવ અહીંથી શરૂ થાય છે.`,
      `ಜನನದ ಸಮಯದಲ್ಲಿ ಪೂರ್ವ ದಿಗಂತದಲ್ಲಿ ${sign(lagna)} ರಾಶಿ ಉದಯಿಸುತ್ತಿತ್ತು. ಪರಂಪರೆಯ ಪ್ರಕಾರ ಈ ರಾಶಿಯ ಗುಣಗಳು — ${qualities[lagna][i]}. ಮೊದಲ ಭಾವ ಇಲ್ಲಿಂದ ಆರಂಭವಾಗುತ್ತದೆ.`,
      `जन्मवेळी पूर्व क्षितिजावर ${sign(lagna)} रास उगवत होती. परंपरेनुसार या राशीचे गुण आहेत — ${qualities[lagna][i]}. इथूनच पहिला भाव सुरू होतो.`,
      `పుట్టినప్పుడు తూర్పు క్షితిజంపై ఉదయిస్తున్న రాశి ${sign(lagna)}. సంప్రదాయం ఈ రాశితో ముడిపెట్టే లక్షణాలు — ${qualities[lagna][i]}. మొదటి భావం ఇక్కడే మొదలవుతుంది.`,
    ][i], [
      `${inChart} લગ્નેશ ${lordName} ${inHouse(seat)} છે. પરંપરામાં લગ્નેશનું સ્થાન સમગ્ર વિવેચનનો એક મુખ્ય આધાર ગણાય છે. આગળ સંયોગોના વિભાગમાં તેની વિગત છે.`,
      `${inChart} ಲಗ್ನಾಧಿಪತಿ ${lordName} ${inHouse(seat)} ಇದ್ದಾನೆ. ಪರಂಪರೆಯಲ್ಲಿ ಲಗ್ನಾಧಿಪತಿಯ ಸ್ಥಾನವು ಇಡೀ ವಿವರಣೆಯ ಮುಖ್ಯ ಆಧಾರಗಳಲ್ಲಿ ಒಂದು. ಮುಂದೆ ಸಂಯೋಗಗಳ ವಿಭಾಗದಲ್ಲಿ ಇದರ ವಿವರವಿದೆ.`,
      `${inChart} लग्नेश ${lordName} ${inHouse(seat)} आहे. परंपरेत लग्नेशाचे स्थान हा संपूर्ण विवेचनाचा एक प्रमुख आधार मानतात. पुढे संयोगांच्या विभागात याचा विस्ताराने विचार केला आहे.`,
      `${inChart} లగ్నాధిపతి ${lordName} ${inHouse(seat)} ఉన్నాడు. సంప్రదాయంలో లగ్నాధిపతి స్థానం మొత్తం వివరణకు ప్రధాన ఆధారాల్లో ఒకటి. ముందున్న సంయోగాల విభాగంలో దీని వివరాలు ఉన్నాయి.`,
    ][i]],
    moon: [[
      `${inChart} ચંદ્ર ${lunar} રાશિમાં, ${inHouse(moon.house)} છે. પરંપરા મુજબ મનની લયને આ રાશિના ગુણો (${qualities[moon.rashiIndex][i]}) અને આ ભાવના વિષયો પરથી સમજવામાં આવે છે.`,
      `${inChart} ಚಂದ್ರ ${lunar} ರಾಶಿಯಲ್ಲಿ, ${inHouse(moon.house)} ಇದ್ದಾನೆ. ಈ ರಾಶಿಯ ಗುಣಗಳು (${qualities[moon.rashiIndex][i]}) ಮತ್ತು ಈ ಭಾವದ ವಿಷಯಗಳ ಮೂಲಕ ಮನಸ್ಸಿನ ಲಯವನ್ನು ಅರ್ಥೈಸುವುದು ಪರಂಪರೆ.`,
      `${inChart} चंद्र ${lunar} राशीत, ${inHouse(moon.house)} आहे. परंपरेनुसार या राशीचे गुण (${qualities[moon.rashiIndex][i]}) आणि या भावाचे विषय यांवरून मनाची लय समजून घेतात.`,
      `${inChart} చంద్రుడు ${lunar} రాశిలో, ${inHouse(moon.house)} ఉన్నాడు. ఈ రాశి లక్షణాలు (${qualities[moon.rashiIndex][i]}), ఈ భావానికి చెందిన అంశాల ద్వారా మనసు లయను అర్థం చేసుకోవడం సంప్రదాయం.`,
    ][i], [
      `જન્મ નક્ષત્ર ${starName} (${starFoot}) છે. પરંપરા તેને આ ગુણો સાથે જોડે છે — ${starQualities[star][i]}. આ જ નક્ષત્ર વિંશોત્તરી દશાક્રમ અને તારાબળનો પણ આધાર છે.`,
      `ಜನ್ಮ ನಕ್ಷತ್ರ ${starName} (${starFoot}). ಪರಂಪರೆ ಇದಕ್ಕೆ ಸಂಬಂಧಿಸುವ ಗುಣಗಳು — ${starQualities[star][i]}. ವಿಂಶೋತ್ತರಿ ದಶಾಕ್ರಮ ಮತ್ತು ತಾರಾಬಲಕ್ಕೂ ಇದೇ ನಕ್ಷತ್ರ ಆಧಾರ.`,
      `जन्मनक्षत्र ${starName} (${starFoot}) आहे. परंपरेनुसार त्याचे गुण आहेत — ${starQualities[star][i]}. हेच नक्षत्र विंशोत्तरी दशाक्रम आणि ताराबळ यांचाही आधार आहे.`,
      `జన్మ నక్షత్రం ${starName} (${starFoot}). సంప్రదాయం దీనితో ముడిపెట్టే లక్షణాలు — ${starQualities[star][i]}. వింశోత్తరి దశాక్రమానికి, తారాబలానికి కూడా ఇదే నక్షత్రం ఆధారం.`,
    ][i], [
      'આ ઉંમરે આ ગુણોને માત્ર અવલોકનની દૃષ્ટિએ જુઓ. બાળકનો સ્વભાવ હજી ઘડાય છે. આ લક્ષણો કાયમી છે એવું ન માનો.',
      'ಈ ವಯಸ್ಸಿನಲ್ಲಿ ಈ ಗುಣಗಳನ್ನು ಗಮನಿಸಿ ಅಷ್ಟೇ. ಮಗುವಿನ ಸ್ವಭಾವ ಇನ್ನೂ ರೂಪುಗೊಳ್ಳುತ್ತಿದೆ. ವ್ಯಕ್ತಿತ್ವ ಈಗಲೇ ನಿಶ್ಚಿತವಾಗಿದೆ ಎಂದು ಭಾವಿಸಬೇಡಿ.',
      'या वयात या गुणांचे फक्त निरीक्षण करा. मुलाचा स्वभाव अजून घडतो आहे. हेच त्याचे कायमचे व्यक्तिमत्त्व असे समजू नका.',
      'ఈ వయసులో ఈ లక్షణాలను గమనిస్తే చాలు. చిన్నారి స్వభావం ఇంకా రూపుదిద్దుకుంటోంది. వ్యక్తిత్వం ఇలాగే స్థిరపడిందని భావించకండి.',
    ][i]],
  };
  const cards = report.sections.find(s => s.id === 'grahas')?.grahaCards;
  const glance = (['supportive', 'care'] as const).map(tone => {
    const group = cards?.filter(c => c.tone === tone);
    if (!group?.length) return '';
    return contentByLang(lang, group[0].toneLabelHi, group[0].toneLabelEn) + ' — ' + group.map(c => planet(c.graha)).join(', ');
  }).filter(Boolean).join(' · ');
  const minor = band === 'child'
    ? ['શીખવું · સંવાદ · સર્જનાત્મકતા · સામાજિક વિકાસ — માતા-પિતાના અવલોકન માટે',
      'ಕಲಿಕೆ · ಸಂವಾದ · ಸೃಜನಶೀಲತೆ · ಸಾಮಾಜಿಕ ಬೆಳವಣಿಗೆ — ಪೋಷಕರು ಗಮನಿಸಲು',
      'शिक्षण · संवाद · सर्जनशीलता · सामाजिक विकास — पालकांनी निरीक्षण करण्यासाठी',
      'అభ్యాసం · సంభాషణ · సృజనాత్మకత · సామాజిక వికాసం — తల్లిదండ్రులు గమనించడానికి'][i]
    : ['શીખવું · પ્રતિભા · મિત્રતા · દિશા — માતા-પિતા માટે', 'ಕಲಿಕೆ · ಪ್ರತಿಭೆ · ಸ್ನೇಹ · ದಿಕ್ಕು — ಪೋಷಕರಿಗಾಗಿ',
      'शिक्षण · प्रतिभा · मैत्री · दिशा — पालकांसाठी', 'అభ్యాసం · ప్రతిభ · స్నేహం · దిశ — తల్లిదండ్రుల కోసం'][i];
  const titles: Record<string, string> = {
    snapshot: [subject + ' એક નજરે', subject + ' ಒಂದೇ ನೋಟದಲ್ಲಿ', subject + ' एका नजरेत', subject + ' ఒక్క చూపులో'][i],
    lagna: rising, moon: moonTitle + ' · ' + starTitle,
  };
  const values: Record<string, Record<string, string | undefined>> = {
    snapshot: {
      lagna: rising + ' · ' + ['લગ્નેશ ', 'ಲಗ್ನಾಧಿಪತಿ ', 'लग्नेश ', 'లగ్నాధిపతి '][i] + lordName + ' · ' + bhava(seat),
      moon: `${moonTitle} · ${starName} ${pada} · ${bhava(moon.house)}`,
      summary: notable, grahas: glance || undefined,
      career: ['ઉંમર ', 'ವಯಸ್ಸು ', 'वय ', 'వయసు '][i] + age + ' · ' + minor,
    },
    summary: {
      name: name ?? undefined, 'birth-date': birthDate, 'birth-time': report.birthTimeLabel ?? undefined,
      age, lagna: sign(lagna), 'moon-rashi': lunar, nakshatra: starName + ' · ' + starFoot, 'notable-placements': notable,
    },
    lagna: { 'lagna-lord': lordName + ' · ' + bhava(seat) },
    observations: { 'as-of': date },
  };

  // Use the report's dated transit and active periods. Do not run a new
  // ingress scan or use today's clock when the screen is rendered.
  const observations = report.sections.find(s => s.id === 'observations');
  const transit = observations?.basis?.find(node => node.kind === 'gochar');
  if (observations && transit?.kind === 'gochar') {
    const fromMoon = transit.fromMoonHouse;
    const overMoon = [
      `શનિ ${owner} ચંદ્રરાશિમાં જ છે`, `ಶನಿ ${owner} ಚಂದ್ರರಾಶಿಯಲ್ಲೇ ಇದ್ದಾನೆ`,
      `शनी ${owner.slice(0, -1)}्या चंद्रराशीतच आहे`, `శని ${owner} చంద్ర రాశిలోనే ఉన్నాడు`,
    ][i];
    const saturn = fromMoon === 1 ? overMoon : [
      `શનિ ચંદ્રરાશિથી ${bhava(fromMoon)}માં છે`, `ಶನಿ ಚಂದ್ರರಾಶಿಯಿಂದ ${bhava(fromMoon)}ದಲ್ಲಿದ್ದಾನೆ`,
      `शनी चंद्रराशीपासून ${bhava(fromMoon)}ात आहे`, `శని చంద్ర రాశి నుంచి ${bhava(fromMoon)}లో ఉన్నాడు`,
    ][i];
    const phase = observations.facts.find(f => f.id === 'sade-sati');
    const headline = phase ? contentByLang(lang, 'साढ़े साती · ' + phase.valueHi, 'Sade Sati · ' + phase.valueEn) : saturn;
    values.snapshot.observations = headline + ' · ' + date;
    values.observations['saturn-transit'] = saturn;
    const qualified = observations.bodyEn[0].includes('(an adult reading would call this a Sade Sati period)');
    const qualifier = qualified ? [
      ' પુખ્ત વ્યક્તિના વિવેચનમાં આ સમયને સાડાસાતી કહે છે.', ' ವಯಸ್ಕರ ಜಾತಕ ವಿವರಣೆಯಲ್ಲಿ ಇದನ್ನು ಸಾಡೇಸಾತಿಯ ಅವಧಿ ಎಂದು ಕರೆಯುತ್ತಾರೆ.',
      ' प्रौढांच्या विवेचनात या काळाला साडेसाती म्हणतात.', ' పెద్దల జాతక వివరణలో ఈ కాలాన్ని ఏలినాటి శని అంటారు.',
    ][i] : '';
    const childNote = [
      `પરંપરાગત જ્યોતિષ મુજબ ${saturn}.${qualifier} બાળક માટે આ ગોચર સાથે પુખ્ત વ્યક્તિનું અર્થઘટન જોડ્યું નથી. માત્ર પરંપરાગત ગોચર સ્થિતિ નોંધી છે.`,
      `ಪಾರಂಪರಿಕ ಜ್ಯೋತಿಷ್ಯದ ಪ್ರಕಾರ ${saturn}.${qualifier} ಮಗುವಿಗೆ ಈ ಗೋಚಾರದ ವಯಸ್ಕರ ಅರ್ಥವಿವರಣೆ ಅನ್ವಯಿಸಿಲ್ಲ. ಪಾರಂಪರಿಕ ಗೋಚಾರ ಸ್ಥಾನವನ್ನು ಮಾತ್ರ ದಾಖಲಿಸಲಾಗಿದೆ.`,
      `पारंपरिक ज्योतिषानुसार ${saturn}.${qualifier} या गोचराचा प्रौढांसाठी लावलेला अर्थ मुलाला लागू केलेला नाही. केवळ पारंपरिक गोचरस्थिती नोंदवली आहे.`,
      `సంప్రదాయ జ్యోతిషం ప్రకారం ${saturn}.${qualifier} చిన్నారికి ఈ గోచారం విషయంలో పెద్దల వ్యాఖ్యానాన్ని జోడించలేదు. సంప్రదాయ గోచార స్థితిని మాత్రమే నమోదు చేశాం.`,
    ][i];
    const first = band === 'child' ? childNote : meaningByLang(lang,
      observations.bodyHi[0].slice((report.asOfLabelHi + ' की स्थिति: ').length),
      observations.bodyEn[0].slice(('As of ' + report.asOfLabelEn + ': ').length));
    const next = observations.bodyEn[1].match(/^Saturn’s next sign change falls on (\d+ [A-Z][a-z]{2} \d+) —/);
    const change = next && dateLabel(lang, next[1]);
    readings.observations = [date + ' · ' + first, change ? [
      `શનિનું આગામી રાશિ પરિવર્તન ${change}ના રોજ છે. તે દિવસથી આ અવલોકન બદલાશે.`,
      `ಶನಿಯ ಮುಂದಿನ ರಾಶಿ ಬದಲಾವಣೆ ${change} ರಂದು. ಆ ದಿನದಿಂದ ಈ ಅವಲೋಕನ ಬದಲಾಗುತ್ತದೆ.`,
      `शनीचा पुढील राशिबदल ${change} रोजी होईल. त्या दिवसापासून हे निरीक्षण बदलेल.`,
      `శని తదుపరి రాశి మార్పు ${change}న జరుగుతుంది. ఆ రోజు నుంచి ఈ పరిశీలన మారుతుంది.`,
    ][i] : [
      'આ અવલોકન ઉપરની તારીખનું છે. શનિની રાશિ બદલાતાં તે બદલાય છે. તેને કાયમી ન માનો.',
      'ಈ ಅವಲೋಕನ ಮೇಲಿನ ದಿನಾಂಕಕ್ಕೆ ಸಂಬಂಧಿಸಿದೆ. ಶನಿಯ ರಾಶಿ ಬದಲಾದಾಗ ಇದು ಬದಲಾಗುತ್ತದೆ. ಶಾಶ್ವತವೆಂದು ಭಾವಿಸಬೇಡಿ.',
      'हे निरीक्षण वरील तारखेचे आहे. शनीची रास बदलली की ते बदलते. ते कायमचे समजू नका.',
      'ఈ పరిశీలన పైన ఇచ్చిన తేదీకి సంబంధించినది. శని రాశి మారితే ఇది మారుతుంది. శాశ్వతమని భావించకండి.',
    ][i]];
  }
  const current = getCurrentDasha(chart, now);
  const periods = regionalPeriods(lang, chart);
  readings.vimshottari = periods.reportBody(report, current);
  if (current) {
    const { maha, antar } = current;
    const active = periods.title(maha.lord, antar?.lord);
    const until = dateLabel(lang, formatIstDateEn((antar ?? maha).end));
    values.snapshot.vimshottari = active + ' · ' + until + [' સુધી', ' ರವರೆಗೆ', ' पर्यंत', ' వరకు'][i];
    values.vimshottari = { 'current-dasha': active };
    for (const f of report.sections.find(s => s.id === 'vimshottari')?.facts ?? []) {
      if (f.id === 'current-maha-dates' || f.id === 'current-antar-dates') values.vimshottari[f.id] = dateLabel(lang, f.valueEn);
    }
  }
  // Recover the typed combination inputs using the report's own age band.
  // Match both authored readings before substituting anything into the view.
  const combinations = computeCombinations(chart, { band });
  const combined = report.sections.find(s => s.id === 'combinations');
  if (combined) {
    values.combinations = {};
    readings.combinations = [];
    for (const [n, fact] of combined.facts.entries()) {
      const c = combinations.find(item => item.id === fact.id);
      if (!c || c.titleHi !== fact.valueHi || c.titleEn !== fact.valueEn
        || combined.bodyHi[n] !== c.titleHi + ' — ' + c.bodyHi
        || combined.bodyEn[n] !== c.titleEn + ' — ' + c.bodyEn) continue;
      const display = regionalCombination(lang, chart, c, band);
      if (!display) continue;
      values.combinations[fact.id] = display.title;
      readings.combinations[n] = display.text;
    }
  }
  function section(s: KundaliReportSection) {
    const houses = s.basis?.flatMap(node => node.kind === 'bhava' ? [node.house] : []) ?? [];
    const area = houses.length > 0 && s.facts.every((f, n) => f.id === `${s.id}-house-${houses[n]}`) && houses.length === s.facts.length;
    const lines = area ? houses.map(life) : [];
    const title = titles[s.id] ?? contentByLang(lang, s.titleHi, s.titleEn);
    const facts = s.facts.map((f, n) => ({
      label: lines[n]?.label ?? contentByLang(lang, f.labelHi, f.labelEn),
      value: lines[n]?.value ?? values[s.id]?.[f.id] ?? contentByLang(lang, f.valueHi, f.valueEn),
    }));
    const body = s.bodyHi.map((hi, n) => area ? lines[n]?.text ?? closing
      : readings[s.id]?.[n] ?? meaningByLang(lang, hi, s.bodyEn[n]));
    return { title, facts, body, spoken: [title, ...facts.map(f => f.label + ': ' + f.value), ...body].join('\n') };
  }
  return { section, date, asOf: [date + ' મુજબ', date + ' ರಂದು', date + ' रोजी', date + ' నాటికి'][i] };
}

export type RegionalSection = ReturnType<ReturnType<typeof regionalReport>['section']>;
