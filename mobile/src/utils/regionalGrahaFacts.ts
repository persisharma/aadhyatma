import type { Lang } from '@/data/gita/language';
import { grahaInSentenceEn, lordshipFactor, ruledLabel } from '@/panchang/grahaReading';
import { BHAVA_PLAIN, EMPTY_HOUSE_LINE, FACTOR_REASON, SIGN_STRENGTH, type GrahaFactorId } from '@/panchang/grahaReadingContent';
import { GRAHA_NAMES_HI, indiaDateKey, RASHI_NAMES_EN, RASHI_NAMES_HI, RASHI_NAMES_WESTERN, type Graha } from '@/panchang/kundali';
import { signLordOf, type BasisNode } from '@/panchang/kundaliBasis';
import type { KundaliEmptyHouse, KundaliGrahaCard, KundaliGrahaReason } from '@/panchang/kundaliReportModel';
import { bhavaLabelHi, ordinalEn } from '@/panchang/reportFormat';
import { regionalHouses } from './regionalNarrative';

type Regional = Exclude<Lang, 'hi' | 'en'>;
type Four = readonly [gu: string, kn: string, mr: string, te: string];
const index = { gu: 0, kn: 1, mr: 2, te: 3 } as const;
const names: Record<Graha, Four> = {
  sun: ['સૂર્ય', 'ಸೂರ್ಯ', 'सूर्य', 'సూర్యుడు'],
  moon: ['ચંદ્ર', 'ಚಂದ್ರ', 'चंद्र', 'చంద్రుడు'],
  mars: ['મંગળ', 'ಮಂಗಳ', 'मंगळ', 'కుజుడు'],
  mercury: ['બુધ', 'ಬುಧ', 'बुध', 'బుధుడు'],
  jupiter: ['ગુરુ', 'ಗುರು', 'गुरू', 'గురువు'],
  venus: ['શુક્ર', 'ಶುಕ್ರ', 'शुक्र', 'శుక్రుడు'],
  saturn: ['શનિ', 'ಶನಿ', 'शनी', 'శని'],
  rahu: ['રાહુ', 'ರಾಹು', 'राहू', 'రాహువు'],
  ketu: ['કેતુ', 'ಕೇತು', 'केतू', 'కేతువు'],
};

// @ is the verified lord, house ordinal, ruled ordinals or angular distance.
const reasons: Record<GrahaFactorId, Four> = {
  'sign-exalted': [
    'ઉચ્ચ રાશિમાં હોવાથી પૂરા બળથી ફળ આપે છે.',
    'ಉಚ್ಚ ರಾಶಿಯಲ್ಲಿರುವುದರಿಂದ ಪೂರ್ಣ ಬಲದಿಂದ ಫಲ ಕೊಡುತ್ತಾನೆ.',
    'उच्च राशीत असल्याने पूर्ण बळाने फळ देतो.',
    'ఉచ్చరాశిలో ఉన్నందున పూర్తి బలంతో ఫలితమిస్తాడు.',
  ],
  'sign-own': [
    'પોતાની રાશિમાં સહજ અને સ્થિર રહે છે.',
    'ಸ್ವರಾಶಿಯಲ್ಲಿ ಸಹಜವಾಗಿ ಮತ್ತು ಸ್ಥಿರವಾಗಿ ಇರುತ್ತಾನೆ.',
    'स्वतःच्या राशीत सहज आणि स्थिर असतो.',
    'స్వరాశిలో సహజంగా, స్థిరంగా ఉంటాడు.',
  ],
  'sign-friend': [
    'મિત્ર ગ્રહ @ની રાશિમાં સહજતાથી કામ કરે છે.',
    'ಮಿತ್ರ ಗ್ರಹವಾದ @ ಆಳುವ ರಾಶಿಯಲ್ಲಿ ಸುಲಭವಾಗಿ ಕೆಲಸ ಮಾಡುತ್ತಾನೆ.',
    'मित्र असलेल्या @ या ग्रहाच्या राशीत सहज काम करतो.',
    'మిత్రగ్రహమైన @ పాలించే రాశిలో సులభంగా పని చేస్తాడు.',
  ],
  'sign-enemy': [
    'શત્રુ ગ્રહ @ની રાશિમાં કામ કરવા માટે વધુ પ્રયત્ન કરવો પડે છે.',
    'ಶತ್ರು ಗ್ರಹವಾದ @ ಆಳುವ ರಾಶಿಯಲ್ಲಿ ಕೆಲಸ ಮಾಡಲು ಹೆಚ್ಚು ಪ್ರಯತ್ನ ಬೇಕು.',
    'शत्रू असलेल्या @ या ग्रहाच्या राशीत काम करण्यासाठी अधिक प्रयत्न लागतात.',
    'శత్రు గ్రహమైన @ పాలించే రాశిలో పని చేయడానికి ఎక్కువ శ్రమ అవసరం.',
  ],
  'sign-debilitated': [
    'નીચ રાશિમાં ફળ મેળવવા વધારે પ્રયત્ન કરવો પડે છે.',
    'ನೀಚ ರಾಶಿಯಲ್ಲಿ ಫಲ ಪಡೆಯಲು ಹೆಚ್ಚಿನ ಪ್ರಯತ್ನ ಬೇಕು.',
    'नीच राशीत फळ मिळवण्यासाठी जास्त प्रयत्न लागतात.',
    'నీచరాశిలో ఫలితం పొందడానికి అదనపు శ్రమ అవసరం.',
  ],
  'house-digbala': [
    '@ ભાવમાં દિશાનું બળ એટલે કે દિગ્બળ મળે છે.',
    '@ ಭಾವದಲ್ಲಿ ದಿಕ್ಕಿನ ಬಲ ಅಂದರೆ ದಿಗ್ಬಲ ಸಿಗುತ್ತದೆ.',
    '@ भावात दिशेचं बळ म्हणजेच दिग्बळ मिळतं.',
    '@ భావంలో దిశాబలం అంటే దిగ్బలం లభిస్తుంది.',
  ],
  'house-gains': [
    'અગિયારમો ભાવ લાભનો છે. અહીં દરેક ગ્રહ કંઈક આપે છે.',
    'ಹನ್ನೊಂದನೇ ಭಾವ ಲಾಭದ ಭಾವ. ಇಲ್ಲಿ ಪ್ರತಿಯೊಂದು ಗ್ರಹವೂ ಏನಾದರೂ ಕೊಡುತ್ತದೆ.',
    'अकरावा भाव लाभाचा आहे. इथे प्रत्येक ग्रह काहीतरी देतो.',
    'పదకొండో భావం లాభస్థానం. ఇక్కడ ప్రతి గ్రహం ఏదో ఒక ఫలితమిస్తుంది.',
  ],
  'house-benefic-strong': [
    'શુભ ગ્રહ @ ભાવમાં છે. આ મુખ્ય ભાવ હોવાથી સારું ફળ આપે છે.',
    'ಶುಭ ಗ್ರಹ @ ಭಾವದಲ್ಲಿದ್ದಾನೆ. ಇದು ಮುಖ್ಯ ಭಾವವಾದ್ದರಿಂದ ಉತ್ತಮ ಫಲ ಕೊಡುತ್ತಾನೆ.',
    'शुभ ग्रह @ भावात आहे. हा मुख्य भाव असल्याने चांगलं फळ देतो.',
    'శుభగ్రహం @ భావంలో ఉంది. ఇది ప్రధాన భావం కాబట్టి మంచి ఫలితమిస్తుంది.',
  ],
  'house-malefic-growth': [
    'કઠોર ગ્રહ @ ભાવમાં છે. આ મહેનતનો ભાવ છે. અહીં તેનું બળ પ્રગતિમાં ફેરવાય છે.',
    'ಕಠೋರ ಗ್ರಹ @ ಭಾವದಲ್ಲಿದ್ದಾನೆ. ಇದು ಪರಿಶ್ರಮದ ಭಾವ. ಇಲ್ಲಿ ಅವನ ಬಲ ಪ್ರಗತಿಯಾಗಿ ಮಾರ್ಪಡುತ್ತದೆ.',
    'कठोर ग्रह @ भावात आहे. हा मेहनतीचा भाव आहे. इथे त्याच्या बळाचं रूपांतर प्रगतीत होतं.',
    'క్రూరగ్రహం @ భావంలో ఉంది. ఇది శ్రమకు సంబంధించిన భావం. ఇక్కడ గ్రహబలం పురోగతిగా మారుతుంది.',
  ],
  'house-benefic-dusthana': [
    'શુભ ગ્રહ @ ભાવમાં છે. આ પડકારોનો ભાવ હોવાથી ફળ ધીમે ધીમે મળે છે.',
    'ಶುಭ ಗ್ರಹ @ ಭಾವದಲ್ಲಿದ್ದಾನೆ. ಇದು ಸವಾಲುಗಳ ಭಾವವಾದ್ದರಿಂದ ಫಲ ನಿಧಾನವಾಗಿ ಸಿಗುತ್ತದೆ.',
    'शुभ ग्रह @ भावात आहे. हा आव्हानांचा भाव असल्याने फळ हळूहळू मिळतं.',
    'శుభగ్రహం @ భావంలో ఉంది. ఇది సవాళ్లకు సంబంధించిన భావం కాబట్టి ఫలితాలు నెమ్మదిగా వస్తాయి.',
  ],
  'house-malefic-hidden': [
    'કઠોર ગ્રહ @ ભાવમાં છે. આ ગુપ્ત બાબતો અને ખર્ચનો ભાવ છે. સંભાળીને આગળ વધો.',
    'ಕಠೋರ ಗ್ರಹ @ ಭಾವದಲ್ಲಿದ್ದಾನೆ. ಇದು ಗುಪ್ತ ವಿಷಯಗಳು ಮತ್ತು ಖರ್ಚಿನ ಭಾವ. ಎಚ್ಚರಿಕೆಯಿಂದ ಮುಂದೆ ಸಾಗಿ.',
    'कठोर ग्रह @ भावात आहे. हा गुप्त बाबी आणि खर्चाचा भाव आहे. जपून पुढे जा.',
    'క్రూరగ్రహం @ భావంలో ఉంది. ఇది రహస్య విషయాలకు, ఖర్చులకు సంబంధించిన భావం. జాగ్రత్తగా ముందుకు సాగండి.',
  ],
  'lord-lagna': [
    'આ તમારો લગ્નેશ છે. તેનું બળ એ તમારું પોતાનું બળ છે.',
    'ಇವನು ನಿಮ್ಮ ಲಗ್ನಾಧಿಪತಿ. ಅವನ ಬಲವೇ ನಿಮ್ಮ ಬಲ.',
    'हा तुमचा लग्नेश आहे. त्याचं बळ हे तुमचं स्वतःचं बळ आहे.',
    'ఇతను మీ లగ్నాధిపతి. అతని బలమే మీ బలం.',
  ],
  'lord-yogakaraka': [
    'યોગકારક ગ્રહ @ એ બંને ભાવોનો સ્વામી છે. એક કેન્દ્ર છે અને બીજો ત્રિકોણ.',
    'ಯೋಗಕಾರಕ ಗ್ರಹ @ ಭಾವಗಳ ಅಧಿಪತಿ. ಒಂದು ಕೇಂದ್ರ, ಇನ್ನೊಂದು ತ್ರಿಕೋಣ.',
    'योगकारक ग्रह @ या भावांचा स्वामी आहे. एक केंद्र आणि दुसरा त्रिकोण आहे.',
    'యోగకారక గ్రహం @ భావాలకు అధిపతి. ఒకటి కేంద్రం, మరొకటి త్రికోణం.',
  ],
  'lord-trikona': [
    '@ ભાવનો સ્વામી છે. આ શુભ ત્રિકોણ ભાવ છે.',
    'ಶುಭ ತ್ರಿಕೋಣವಾದ @ ಭಾವದ ಅಧಿಪತಿ.',
    '@ या शुभ त्रिकोण भावाचा स्वामी आहे.',
    'శుభ త్రికోణమైన @ భావానికి అధిపతి.',
  ],
  'lord-demanding': [
    'મહેનત માગતા @ ભાવનો સ્વામી છે.',
    'ಪರಿಶ್ರಮ ಬೇಕಾಗುವ @ ಭಾವದ ಅಧಿಪತಿ.',
    'परिश्रम आवश्यक असलेल्या @ भावाचा स्वामी आहे.',
    'శ్రమ అవసరమయ్యే @ భావానికి అధిపతి.',
  ],
  combust: [
    'સૂર્યથી લગભગ @° દૂર હોવાથી તેજ ઝાંખું પડ્યું છે. આને અસ્ત કહે છે.',
    'ಸೂರ್ಯನಿಂದ ಸುಮಾರು @° ದೂರದಲ್ಲಿ ತೇಜಸ್ಸು ಮಂಕಾಗಿದೆ. ಇದನ್ನು ಅಸ್ತ ಎನ್ನುತ್ತಾರೆ.',
    'सूर्यापासून सुमारे @° अंतरावर तेज मंदावलं आहे. याला अस्त म्हणतात.',
    'సూర్యుడికి సుమారు @° దూరంలో తేజస్సు తగ్గింది. దీన్నే అస్తంగతం అంటారు.',
  ],
};

const demandingPlural: Four = [
  'મહેનત માગતા @ એ બંને ભાવોનો સ્વામી છે.',
  'ಪರಿಶ್ರಮ ಬೇಕಾಗುವ @ ಭಾವಗಳ ಅಧಿಪತಿ.',
  'परिश्रम आवश्यक असलेल्या @ भावांचा स्वामी आहे.',
  'శ్రమ అవసరమయ్యే @ భావాలకు అధిపతి.',
];

// A saved report may use earlier wording. Only localize a reason if both
// source strings agree with the original composer and this card's facts.
export function regionalReason(lang: Lang, card: KundaliGrahaCard, reason: KundaliGrahaReason) {
  if (lang === 'en' || lang === 'hi' || !Object.prototype.hasOwnProperty.call(reasons, reason.id)) return;
  const { house, graha, rashiIndex } = card;
  if (!Number.isInteger(house) || house < 1 || house > 12 ||
      !Number.isInteger(rashiIndex) || rashiIndex < 0 || rashiIndex > 11) return;
  const id = reason.id as GrahaFactorId;
  const lord = signLordOf(rashiIndex);
  const ruled = card.basis.flatMap(b => b.kind === 'lord' && b.graha === graha && b.inHouse === house ? [b.ofHouse] : []);
  const factor = id.startsWith('lord-') ? lordshipFactor(ruled) : null;
  if (id.startsWith('lord-') && factor?.id !== id) return;
  const houses = factor?.houses ?? [];
  // Only the approved bullet retains the rounded separation. Never recompute
  // an angle from a display value or a new chart.
  const degrees = id === 'combust' ? Number(reason.textEn.match(/(\d{1,2})°/)?.[1]) : 0;
  if (!Number.isFinite(degrees)) return;
  const source = FACTOR_REASON[id]({
    grahaHi: GRAHA_NAMES_HI[graha], grahaEn: grahaInSentenceEn(graha),
    rashiHi: RASHI_NAMES_HI[rashiIndex], rashiEn: RASHI_NAMES_EN[rashiIndex] + ' (' + RASHI_NAMES_WESTERN[rashiIndex] + ')',
    lordHi: GRAHA_NAMES_HI[lord], lordEn: grahaInSentenceEn(lord),
    houseHi: bhavaLabelHi(house), houseEn: ordinalEn(house) + ' house',
    ruledHi: houses.length ? ruledLabel(houses, true) : '',
    ruledEn: houses.length ? ruledLabel(houses, false) : '',
    ruledCount: houses.length, degreesFromSun: degrees,
  });
  if (source.hi !== reason.textHi || source.en !== reason.textEn) return;
  const i = index[lang];
  const line = id === 'lord-demanding' && houses.length > 1 ? demandingPlural : reasons[id];
  const value = id === 'combust' ? String(degrees)
    : id.startsWith('sign-') ? names[lord][i]
    : regionalHouses(lang, houses.length ? houses : [house]);
  return line[i].replace('@', value);
}

const dignity = {
  exalted: ['ઉચ્ચ', 'ಉಚ್ಚ', 'उच्च', 'ఉచ్చ'],
  own: ['સ્વરાશિ', 'ಸ್ವರಾಶಿ', 'स्वराशी', 'స్వరాశి'],
  debilitated: ['નીચ', 'ನೀಚ', 'नीच', 'నీచ'],
};

export function regionalBhava(lang: Regional, house: number) {
  return regionalHouses(lang, [house]) + [' ભાવ', ' ಭಾವ', ' भाव', ' భావం'][index[lang]];
}

// Keep the locative ending on the house name, before its explanatory topic.
export function regionalInBhava(lang: Regional, house: number, topic: string) {
  return regionalBhava(lang, house) + ['માં', 'ದಲ್ಲಿ', 'ात', 'లో'][index[lang]] + ' (' + topic + ')';
}

const signs = {
  gu: 'મેષ વૃષભ મિથુન કર્ક સિંહ કન્યા તુલા વૃશ્ચિક ધનુ મકર કુંભ મીન',
  kn: 'ಮೇಷ ವೃಷಭ ಮಿಥುನ ಕರ್ಕಾಟಕ ಸಿಂಹ ಕನ್ಯಾ ತುಲಾ ವೃಶ್ಚಿಕ ಧನು ಮಕರ ಕುಂಭ ಮೀನ',
  mr: 'मेष वृषभ मिथुन कर्क सिंह कन्या तूळ वृश्चिक धनू मकर कुंभ मीन',
  te: 'మేషం వృషభం మిథునం కర్కాటకం సింహం కన్య తుల వృశ్చికం ధనుస్సు మకరం కుంభం మీనం',
};

const teluguNames: Record<Graha, [period: string, possessive: string]> = {
  sun: ['సూర్య', 'సూర్యుడి'], moon: ['చంద్ర', 'చంద్రుడి'], mars: ['కుజ', 'కుజుడి'],
  mercury: ['బుధ', 'బుధుడి'], jupiter: ['గురు', 'గురువు'], venus: ['శుక్ర', 'శుక్రుడి'],
  saturn: ['శని', 'శని'], rahu: ['రాహు', 'రాహువు'], ketu: ['కేతు', 'కేతువు'],
};

export function teluguGrahaPossessive(graha: Graha) {
  return teluguNames[graha][1];
}

export function periodName(lang: Regional, graha: Graha) {
  return lang === 'te' ? teluguNames[graha][0] : names[graha][index[lang]];
}

export function regionalGrahaName(lang: Regional, graha: Graha) {
  return names[graha][index[lang]];
}

export function regionalSign(lang: Regional, rashiIndex: number) {
  return signs[lang].split(' ')[rashiIndex];
}

// Match the sign subheading in a guide or the full line on an older card.
export function regionalStrength(
  lang: Lang, graha: Graha, rashiIndex: number, hi: string, en: string, short = false,
) {
  if (lang === 'hi' || lang === 'en' || !regionalSign(lang, rashiIndex)) return;
  const lord = signLordOf(rashiIndex);
  const context = {
    grahaHi: GRAHA_NAMES_HI[graha], grahaEn: grahaInSentenceEn(graha),
    rashiHi: RASHI_NAMES_HI[rashiIndex], rashiEn: RASHI_NAMES_EN[rashiIndex] + ' (' + RASHI_NAMES_WESTERN[rashiIndex] + ')',
    lordHi: GRAHA_NAMES_HI[lord], lordEn: grahaInSentenceEn(lord),
  };
  const match = (source: string) => short ? source.split(' — ').slice(1).join(' — ') : source;
  const kind = (Object.keys(SIGN_STRENGTH) as (keyof typeof SIGN_STRENGTH)[]).find(k => {
    const line = SIGN_STRENGTH[k](context);
    return match(line.hi) === hi && match(line.en) === en;
  });
  if (!kind) return;
  const i = index[lang];
  const ruler = names[lord][i];
  const name = names[graha][i];
  const prefix = short ? '' : regionalSign(lang, rashiIndex) + ' — ';
  const simple = {
    exalted: ['સૌથી બળવાન સ્થિતિ (ઉચ્ચ)', 'ಅತ್ಯಂತ ಬಲಿಷ್ಠ ಸ್ಥಾನ (ಉಚ್ಚ)', 'सर्वाधिक बळाची स्थिती (उच्च)', 'అత్యంత బలమైన స్థితి (ఉచ్చ)'],
    own: ['પોતાની જ રાશિ, જાણે પોતાનું ઘર (સ્વરાશિ)', 'ಸ್ವಂತ ಮನೆಯಂತಿರುವ ತನ್ನದೇ ರಾಶಿ (ಸ್ವರಾಶಿ)', 'स्वतःचीच रास, जणू स्वतःचं घर (स्वराशी)', 'సొంత ఇంటిలాంటి తన రాశి (స్వరాశి)'],
    debilitated: ['સૌથી નબળી સ્થિતિ (નીચ)', 'ಅತ್ಯಂತ ದುರ್ಬಲ ಸ್ಥಾನ (ನೀಚ)', 'सर्वांत कमकुवत स्थिती (नीच)', 'అత్యంత బలహీనమైన స్థితి (నీచ)'],
    node: [
      `છાયાગ્રહનું ફળ મુખ્યત્વે ભાવ પરથી સમજાય છે. રાશિનો સ્વામી ${ruler} છે.`,
      `ಛಾಯಾಗ್ರಹದ ಫಲವನ್ನು ಮುಖ್ಯವಾಗಿ ಭಾವದಿಂದ ತಿಳಿಯುತ್ತಾರೆ. ರಾಶಿಯ ಅಧಿಪತಿ ${ruler}.`,
      `छायाग्रहाचं फळ मुख्यतः भावावरून पाहतात. राशीचा स्वामी ${ruler} आहे.`,
      `ఛాయాగ్రహ ఫలితాన్ని ప్రధానంగా భావాన్ని బట్టి చూస్తారు. రాశి అధిపతి ${ruler}.`,
    ],
  };
  if (kind !== 'friend' && kind !== 'enemy' && kind !== 'neutral') return prefix + simple[kind][i];
  const relation = {
    friend: ['મિત્ર (મિત્ર રાશિ)', 'ಮಿತ್ರ (ಮಿತ್ರರಾಶಿ)', 'मित्र (मित्रराशी)', 'మిత్రుడు (మిత్రరాశి)'],
    enemy: ['શત્રુ (શત્રુ રાશિ)', 'ಶತ್ರು (ಶತ್ರುರಾಶಿ)', 'शत्रू (शत्रुराशी)', 'శత్రువు (శత్రురాశి)'],
    neutral: ['મિત્ર પણ નથી અને શત્રુ પણ નથી (સમ રાશિ)', 'ಮಿತ್ರನೂ ಅಲ್ಲ, ಶತ್ರುವೂ ಅಲ್ಲ (ಸಮರಾಶಿ)', 'मित्रही नाही आणि शत्रूही नाही (समराशी)', 'మిత్రుడూ కాదు, శత్రువూ కాదు (సమరాశి)'],
  }[kind][i];
  return prefix + [
    `રાશિનો સ્વામી ${ruler} છે. ${name} માટે તે ${relation}`,
    `ರಾಶಿಯ ಅಧಿಪತಿ ${ruler}. ${name} ಗ್ರಹಕ್ಕೆ ಅವನು ${relation}`,
    `राशीचा स्वामी ${ruler} आहे. ${name} या ग्रहासाठी तो ${relation}`,
    `రాశి అధిపతి ${ruler}. ${teluguGrahaPossessive(graha)} దృష్టిలో అతడు ${relation}`,
  ][i];
}

export function regionalEmptyHouse(lang: Lang, entry: KundaliEmptyHouse) {
  if (lang === 'hi' || lang === 'en') return;
  const { house, lordHouse, lord } = entry;
  const area = BHAVA_PLAIN[house - 1];
  const seat = BHAVA_PLAIN[lordHouse - 1];
  if (!area || !seat || !names[lord]) return;
  const source = EMPTY_HOUSE_LINE({
    houseHi: bhavaLabelHi(house), houseEn: ordinalEn(house) + ' house',
    shortHi: area.shortHi, shortEn: area.shortEn,
    lordHi: GRAHA_NAMES_HI[lord], lordEn: grahaInSentenceEn(lord),
    seatHi: bhavaLabelHi(lordHouse), seatEn: ordinalEn(lordHouse) + ' house',
    seatShortHi: seat.shortHi, seatShortEn: seat.shortEn,
  });
  if (source.hi !== entry.lineHi || source.en !== entry.lineEn) return;
  const { regionalLabel }: typeof import('./regionalLabels') = require('./regionalLabels');
  const topic = regionalLabel(lang, area.shortHi, area.shortEn);
  const seatTopic = regionalLabel(lang, seat.shortHi, seat.shortEn);
  if (!topic || !seatTopic) return;
  const i = index[lang];
  const from = `${regionalBhava(lang, house)} (${topic})`;
  const to = `${regionalBhava(lang, lordHouse)} (${seatTopic})`;
  const name = names[lord][i];
  return [
    `${from} — સ્વામી ${name} · તેનું સ્થાન ${to}`,
    `${from} — ಅಧಿಪತಿ ${name} · ಅವನ ಸ್ಥಾನ ${to}`,
    `${from} — स्वामी ${name} · त्याचं स्थान ${to}`,
    `${from} — అధిపతి ${name} · అతని స్థానం ${to}`,
  ][i];
}

export function regionalGrahaBasis(lang: Lang, node: BasisNode) {
  if (lang === 'hi' || lang === 'en') return;
  const i = index[lang];
  if (node.kind === 'lord') {
    const from = regionalHouses(lang, [node.ofHouse]);
    const to = regionalHouses(lang, [node.inHouse]);
    const name = names[node.graha][i];
    return [
      `${from} ભાવનો સ્વામી ${name} · ${to} ભાવમાં`,
      `${from} ಭಾವದ ಅಧಿಪತಿ ${name} · ${to} ಭಾವದಲ್ಲಿ`,
      `${from} भावाचा स्वामी ${name} · ${to} भावात`,
      `${from} భావాధిపతి ${name} · ${to} భావంలో`,
    ][i];
  }
  if (node.kind === 'bhava') {
    const sign = regionalSign(lang, node.rashiIndex);
    return sign ? `${regionalBhava(lang, node.house)} = ${sign}` : undefined;
  }
  if (node.kind === 'yoga') {
    const editions: typeof import('@/data/kundali/regional-yoga.json') = require('@/data/kundali/regional-yoga.json');
    const id = node.yogaId as keyof typeof editions;
    // Keep unknown IDs legible on saved reports without treating pack metadata as a yoga.
    if (id !== 'source' && Object.prototype.hasOwnProperty.call(editions, id)) return editions[id][lang].title;
    return ['યોગ', 'ಯೋಗ', 'योग', 'యోగం'][i] + ' · ' + node.yogaId;
  }
  if (node.kind === 'relation') {
    const from = names[node.from][i];
    const to = names[node.to][i];
    const relation = {
      friend: ['મિત્ર', 'ಮಿತ್ರ', 'मित्र', 'మిత్రుడు'],
      neutral: ['સમ', 'ಸಮ', 'सम', 'సముడు'],
      enemy: ['શત્રુ', 'ಶತ್ರು', 'शत्रू', 'శత్రువు'],
    }[node.relation][i];
    return [
      `${from} માટે ${to} ${relation} છે`,
      `${from} ಗ್ರಹಕ್ಕೆ ${to} ${relation}`,
      `${from} या ग्रहासाठी ${to} ${relation} आहे`,
      `${teluguGrahaPossessive(node.from)} దృష్టిలో ${to} ${relation}`,
    ][i];
  }
  if (node.kind === 'dasha') {
    const level = node.level === 'maha'
      ? ['મહાદશા', 'ಮಹಾದಶೆ', 'महादशा', 'మహాదశ']
      : ['અંતર્દશા', 'ಅಂತರ್ದಶೆ', 'अंतर्दशा', 'అంతర్దశ'];
    return `${periodName(lang, node.lord)} ${level[i]} · ${indiaDateKey(new Date(node.startKey))} → ${indiaDateKey(new Date(node.endKey))}`;
  }
  if (node.kind === 'gochar') {
    const parts = [
      ['ગોચર', 'ಗೋಚಾರ', 'गोचर', 'గోచారం'][i] + ' ' + names[node.graha][i],
      ['ચંદ્રથી ', 'ಚಂದ್ರನಿಂದ ', 'चंद्रापासून ', 'చంద్రుడి నుంచి '][i] + regionalBhava(lang, node.fromMoonHouse),
    ];
    if (node.fromLagnaHouse) {
      parts.push(['લગ્નથી ', 'ಲಗ್ನದಿಂದ ', 'लग्नापासून ', 'లగ్నం నుంచి '][i] + regionalBhava(lang, node.fromLagnaHouse));
    }
    if (node.aspectsFromLagna?.length) {
      parts.push(['લગ્નથી દૃષ્ટિ', 'ಲಗ್ನದಿಂದ ದೃಷ್ಟಿ', 'लग्नापासून दृष्टी', 'లగ్నం నుంచి దృష్టి'][i] + ': ' + node.aspectsFromLagna.join(', '));
    }
    return [...parts, indiaDateKey(new Date(node.asOfKey))].join(' · ');
  }
  const parts = [names[node.graha][i], regionalBhava(lang, node.house)];
  if (node.dignity !== 'neutral') parts.push(dignity[node.dignity][i]);
  if (node.signRelation === 'friend') parts.push(['મિત્ર રાશિ', 'ಮಿತ್ರರಾಶಿ', 'मित्रराशी', 'మిత్రరాశి'][i]);
  if (node.signRelation === 'enemy') parts.push(['શત્રુ રાશિ', 'ಶತ್ರುರಾಶಿ', 'शत्रुराशी', 'శత్రురాశి'][i]);
  if (node.combust) parts.push(['અસ્ત', 'ಅಸ್ತ', 'अस्त', 'అస్తంగతం'][i]);
  if (node.retrograde) parts.push(['વક્રી', 'ವಕ್ರಗತಿ', 'वक्री', 'వక్రగతి'][i]);
  return parts.join(' · ');
}
