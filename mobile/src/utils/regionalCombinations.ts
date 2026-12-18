import type { Lang } from '@/data/gita/language';
import regionalYoga from '@/data/kundali/regional-yoga.json';
import type { Graha, KundaliChart } from '@/panchang/kundali';
import { dignityOfPosition, houseClassHi, houseTheme, type AgeBand } from '@/panchang/kundaliBasis';
import {
  CLOSE_CONJUNCTION_ORB_DEGREES, formatSeparation, GRAHA_KEYWORD_EN, GRAHA_KEYWORD_HI,
  separationWithinSign, YOGA_DEFINITIONS, type KundaliCombination,
} from '@/panchang/kundaliYoga';
import { regionalBhava, regionalGrahaName, regionalSign } from './regionalGrahaFacts';
import { regionalLabel } from './regionalLabels';

type Regional = Exclude<Lang, 'hi' | 'en'>;
const index = { gu: 0, kn: 1, mr: 2, te: 3 } as const;
const classes: Record<string, string[]> = {
  लग्न: ['લગ્ન', 'ಲಗ್ನ', 'लग्न', 'లగ్నం'],
  केन्द्र: ['કેન્દ્ર', 'ಕೇಂದ್ರ', 'केंद्र', 'కేంద్రం'],
  त्रिकोण: ['ત્રિકોણ', 'ತ್ರಿಕೋಣ', 'त्रिकोण', 'త్రికోణం'],
  दुःस्थान: ['દુઃસ્થાન', 'ದುಃಸ್ಥಾನ', 'दुःस्थान', 'దుఃస్థానం'],
  'अन्य भाव': ['સામાન્ય ભાવ', 'ಸಾಮಾನ್ಯ ಭಾವ', 'सामान्य भाव', 'సాధారణ భావం'],
};

// Use only combinations selected by the engine. No classification, ranking
// or additional yoga is introduced by the presentation layer.
export function regionalCombination(lang: Regional, chart: KundaliChart, c: KundaliCombination, band: AgeBand) {
  const i = index[lang];
  const pos = (g: Graha) => chart.grahas.find(p => p.graha === g)!;
  const planet = (g: Graha) => regionalGrahaName(lang, g);
  const house = (n: number) => regionalBhava(lang, n);
  const keyword = (g: Graha) => regionalLabel(lang, GRAHA_KEYWORD_HI[g], GRAHA_KEYWORD_EN[g]);
  const members = c.grahas.map(planet);
  const together = members.length < 2 ? members[0]
    : members.slice(0, -1).join(', ') + [' અને ', ' ಮತ್ತು ', ' आणि ', ' మరియు '][i] + members[members.length - 1];
  const first = c.grahas[0];
  const name = planet(first);
  const h = pos(first).house;
  const sign = regionalSign(lang, pos(first).rashiIndex);
  const topic = regionalLabel(lang, houseTheme(h).hi, houseTheme(h).en);
  // Inflect the house itself, before its optional explanatory phrase.
  const where = house(h) + ['માં', 'ದಲ್ಲಿ', 'ात', 'లో'][i] + ' (' + topic + ')';
  const dignity = dignityOfPosition(pos(first));
  const strength = {
    own: ['સ્વરાશિ', 'ಸ್ವರಾಶಿ', 'स्वराशी', 'స్వరాశి'],
    exalted: ['ઉચ્ચ', 'ಉಚ್ಚ', 'उच्च', 'ఉచ్చ'],
    debilitated: ['નીચ', 'ನೀಚ', 'नीच', 'నీచ'],
    neutral: ['', '', '', ''],
  }[dignity][i];
  const row = (title: string, detail: string) => ({ title, text: title + ' — ' + detail });

  if (c.kind === 'lagna-lord') {
    const title = ['લગ્નેશ ', 'ಲಗ್ನಾಧಿಪತಿ ', 'लग्नेश ', 'లగ్నాధిపతి '][i] + name + ' · ' + house(h) + ' (' + classes[houseClassHi(h)][i] + ')';
    const hi = c.bodyHi.split('। ')[0];
    const en = c.bodyEn.split('. ')[0];
    const intro = regionalLabel(lang, hi.endsWith('।') ? hi : hi + '।', en.endsWith('.') ? en : en + '.');
    if (!intro) return;
    if (!strength) return row(title, intro);
    const slow = dignity === 'debilitated';
    return row(title, intro + ' ' + [
      `અહીં ${name}ની સ્થિતિ ${strength} છે, જે આ સંકેતને ${slow ? 'ધીમો પાડે છે' : 'વધુ દૃઢ કરે છે'}.`,
      `ಇಲ್ಲಿ ${name} ಗ್ರಹದ ಸ್ಥಿತಿ ${strength}. ಇದರಿಂದ ಈ ಸೂಚನೆ ${slow ? 'ನಿಧಾನವಾಗಿ ವ್ಯಕ್ತವಾಗುತ್ತದೆ' : 'ಇನ್ನಷ್ಟು ದೃಢವಾಗುತ್ತದೆ'}.`,
      `येथे ${name} या ग्रहाची स्थिती ${strength} आहे. त्यामुळे हा संकेत ${slow ? 'हळूहळू दिसतो' : 'अधिक ठळक होतो'}.`,
      `ఇక్కడ ${name} స్థితి ${strength}. అందువల్ల ఈ సూచన ${slow ? 'నెమ్మదిగా వ్యక్తమవుతుంది' : 'మరింత బలపడుతుంది'}.`,
    ][i]);
  }
  if (c.kind === 'dignity') {
    if (dignity === 'neutral') return;
    const matter = keyword(first);
    const detail = {
      own: [
        `${name} પોતાની રાશિમાં છે. પરંપરા આને સ્થિર અને સહજ બળ કહે છે. ${where} ${matter}ના વિષયોને મજબૂત આધાર મળે છે.`,
        `${name} ತನ್ನದೇ ರಾಶಿಯಲ್ಲಿದ್ದಾನೆ. ಪರಂಪರೆ ಇದನ್ನು ಸ್ಥಿರವಾದ ಸಹಜ ಬಲ ಎನ್ನುತ್ತದೆ. ${where} ${matter} ಇವುಗಳಿಗೆ ದೃಢವಾದ ನೆಲೆ ಇದೆ.`,
        `${name} स्वतःच्या राशीत आहे. परंपरेत याला स्थिर आणि सहज बळ म्हणतात. ${where} ${matter} या विषयांना भक्कम आधार मिळतो.`,
        `${name} స్వరాశిలో ఉన్నాడు. సంప్రదాయం దీన్ని నిలకడైన సహజ బలంగా భావిస్తుంది. ${where} ${matter} అనే అంశాలకు గట్టి పునాది ఉంటుంది.`,
      ],
      exalted: [
        `${name} ઉચ્ચ રાશિમાં છે. પરંપરા મુજબ અહીં ${matter}ના વિષયો પૂરા બળે વ્યક્ત થાય છે. આ બળ ${where} દેખાય છે.`,
        `${name} ಉಚ್ಚ ರಾಶಿಯಲ್ಲಿದ್ದಾನೆ. ಪರಂಪರೆಯ ಪ್ರಕಾರ ಇಲ್ಲಿ ${matter} ಪೂರ್ಣ ಬಲದಿಂದ ವ್ಯಕ್ತವಾಗುತ್ತವೆ. ಈ ಬಲ ${where} ಕಾಣಿಸುತ್ತದೆ.`,
        `${name} उच्च राशीत आहे. परंपरेनुसार ${matter} हे विषय येथे पूर्ण बळाने व्यक्त होतात. हे बळ ${where} दिसते.`,
        `${name} ఉచ్చ రాశిలో ఉన్నాడు. సంప్రదాయం ప్రకారం ఇక్కడ ${matter} అనే అంశాలు పూర్తి బలంతో వ్యక్తమవుతాయి. ఈ బలం ${where} కనిపిస్తుంది.`,
      ],
      debilitated: [
        `${name} નીચ રાશિમાં છે. પરંપરા મુજબ અહીં ${matter} માટે વધુ પ્રયત્ન જોઈએ. ${where} ધીરજ જરૂરી છે. આ અભાવનો સંકેત નથી.`,
        `${name} ನೀಚ ರಾಶಿಯಲ್ಲಿದ್ದಾನೆ. ಪರಂಪರೆಯ ಪ್ರಕಾರ ${matter} ಇವುಗಳಿಗೆ ಹೆಚ್ಚು ಪ್ರಯತ್ನ ಬೇಕು. ${where} ತಾಳ್ಮೆ ಬೇಕು. ಇದು ಕೊರತೆಯ ಸೂಚನೆಯಲ್ಲ.`,
        `${name} नीच राशीत आहे. परंपरेनुसार ${matter} या बाबतीत अधिक प्रयत्न लागतात. ${where} संयम हवा. हे उणिवेचे लक्षण नाही.`,
        `${name} నీచ రాశిలో ఉన్నాడు. సంప్రదాయం ప్రకారం ఇక్కడ ${matter} అనే అంశాలకు మరింత కృషి కావాలి. ${where} ఓర్పు అవసరం. ఇది లోటుకు సూచన కాదు.`,
      ],
    }[dignity][i];
    return row(name + ' ' + strength + ' · ' + sign + ', ' + house(h), detail);
  }
  function separation() {
    const group = c.grahas.map(pos);
    const gap = separationWithinSign(group);
    const degrees = formatSeparation(gap);
    const retro = group.filter(p => p.retrograde && p.graha !== 'rahu' && p.graha !== 'ketu');
    const distance = gap <= CLOSE_CONJUNCTION_ORB_DEGREES ? [
      `આ ગ્રહો વચ્ચેનું અંતર આશરે ${degrees} છે. રાશિ અને અંશ બંનેની દૃષ્ટિએ આ નજીકની યુતિ છે.`,
      `ಈ ಗ್ರಹಗಳ ನಡುವಿನ ಅಂತರ ಸುಮಾರು ${degrees}. ರಾಶಿ ಮತ್ತು ಅಂಶಗಳೆರಡರ ದೃಷ್ಟಿಯಿಂದಲೂ ಇದು ನಿಕಟ ಯುತಿ.`,
      `या ग्रहांमधील अंतर सुमारे ${degrees} आहे. राशी आणि अंश या दोन्ही दृष्टींनी ही जवळची युती आहे.`,
      `ఈ గ్రహాల మధ్య దూరం సుమారు ${degrees}. రాశి పరంగానూ డిగ్రీల పరంగానూ ఇది దగ్గరి యుతి.`,
    ][i] : [
      `આ ગ્રહો વચ્ચેનું અંતર આશરે ${degrees} છે. પૂર્ણ રાશિ પદ્ધતિમાં આ ગ્રહો એક ભાવમાં આવે છે. અંશોની દૃષ્ટિએ આ નજીકની યુતિ નથી.`,
      `ಇವುಗಳ ಅಂತರ ಸುಮಾರು ${degrees}. ಪೂರ್ಣ ರಾಶಿ ಪದ್ಧತಿಯಲ್ಲಿ ಒಂದೇ ಭಾವದಲ್ಲಿದ್ದರೂ ಅಂಶಗಳ ದೃಷ್ಟಿಯಿಂದ ಇದು ನಿಕಟ ಯುತಿಯಲ್ಲ.`,
      `यांच्यातील अंतर साधारण ${degrees} आहे. पूर्ण राशी पद्धतीत ते एकाच भावात येतात. अंशांनी ही जवळची युती नाही.`,
      `వీటి మధ్య దూరం సుమారు ${degrees}. పూర్ణ రాశి పద్ధతిలో ఇవి ఒకే భావంలో ఉంటాయి. డిగ్రీల పరంగా ఇది దగ్గరి యుతి కాదు.`,
    ][i];
    return retro.length ? distance + [' વક્રી ગ્રહ', ' ವಕ್ರಗತಿಯ ಗ್ರಹ', ' वक्री ग्रह', ' వక్రగతిలో'][i] + ' — ' + retro.map(p => planet(p.graha)).join(', ') + '.' : distance;
  }

  if (c.kind === 'conjunction') {
    const title = together + [' એક જ ભાવમાં', ' ಒಂದೇ ಭಾವದಲ್ಲಿ', ' एकाच भावात', ' ఒకే భావంలో'][i] + ' · ' + house(h);
    const list = c.grahas.map(g => planet(g) + ' (' + keyword(g) + ')').join(', ');
    const detail = [
      `આ ગ્રહો ${where} સાથે છે. તેમની રાશિ ${sign} છે. ${separation()} પરંપરા મુજબ એક ભાવમાં રહેલા ગ્રહોના વિષયો ભળી જાય છે. અહીં ${topic} સાથે જોડાયેલી બાબતોને સમજવા આ બધા ગ્રહોની અસર એકસાથે જોવાય છે.`,
      `ಈ ಗ್ರಹಗಳು ${where} ಒಟ್ಟಿಗಿವೆ. ಇವುಗಳ ರಾಶಿ ${sign}. ${separation()} ಪರಂಪರೆಯ ಪ್ರಕಾರ ಒಂದೇ ಭಾವದಲ್ಲಿರುವ ಗ್ರಹಗಳ ವಿಷಯಗಳು ಬೆರೆಯುತ್ತವೆ. ಇಲ್ಲಿ ${topic} ಕುರಿತ ವಿಚಾರಗಳನ್ನು ಅರ್ಥಮಾಡಿಕೊಳ್ಳಲು ಈ ಎಲ್ಲ ಗ್ರಹಗಳ ಪ್ರಭಾವವನ್ನು ಒಟ್ಟಿಗೆ ಪರಿಗಣಿಸುತ್ತಾರೆ.`,
      `हे ग्रह ${where} एकत्र आहेत. त्यांची रास ${sign} आहे. ${separation()} परंपरेनुसार एकाच भावातील ग्रहांचे विषय एकमेकांत मिसळतात. येथे ${topic} यांचा विचार करताना सर्व ग्रहांची छाप एकत्र पाहतात.`,
      `ఈ గ్రహాలన్నీ ${where} కలిసి ఉన్నాయి. వీటి రాశి ${sign}. ${separation()} సంప్రదాయం ప్రకారం ఒకే భావంలోని గ్రహాల అంశాలు కలిసిపోతాయి. ఇక్కడ ${topic} మీద అన్ని గ్రహాల ఛాయలను ఒకేసారి పరిగణిస్తారు.`,
    ][i];
    return row(title, list + ' — ' + detail + (band === 'child' ? [
      ' આ ઉંમરે સમયની સાથે આ બાબત કેવી રીતે દેખાય છે એટલું જ જુઓ. આને કાયમી સ્વભાવ ન માનો.',
      ' ಈ ವಯಸ್ಸಿನಲ್ಲಿ ಕಾಲಕ್ರಮೇಣ ಇದನ್ನು ಗಮನಿಸಿದರೆ ಸಾಕು. ಇದು ನಿಶ್ಚಿತ ಸ್ವಭಾವವಲ್ಲ.',
      ' या वयात कालांतराने काय दिसते याचे फक्त निरीक्षण करा. हाच कायमचा स्वभाव असे समजू नका.',
      ' ఈ వయసులో కాలక్రమేణా దీన్ని గమనిస్తే చాలు. ఇది స్థిరపడిన లక్షణం కాదు.',
    ][i] : ''));
  }
  const def = YOGA_DEFINITIONS.find(y => 'yoga-' + y.id === c.id);
  // Keep the bilingual interpretation in the protected definition. Its
  // four regional editions travel through the data pack loader as well.
  if (!def || c.titleHi !== def.nameHi || c.titleEn !== def.nameEn
    || !c.bodyHi.includes(def.themeHi) || !c.bodyEn.includes(def.themeEn)) return;
  const { title, theme } = regionalYoga[def.id][lang];
  let detail: string;
  if (def.id === 'gajakesari') {
    const fromMoon = house((pos('jupiter').rashiIndex - pos('moon').rashiIndex + 12) % 12 + 1);
    detail = [
      `ગુરુ ચંદ્રથી ${fromMoon}માં (કેન્દ્રમાં) છે.`, `ಗುರು ಚಂದ್ರನಿಂದ ${fromMoon}ದಲ್ಲಿ (ಕೇಂದ್ರ) ಇದ್ದಾನೆ.`,
      `गुरू चंद्रापासून ${fromMoon}ात (केंद्रात) आहे.`, `గురువు చంద్రుడి నుంచి ${fromMoon}లో (కేంద్రంలో) ఉన్నాడు.`,
    ][i];
  } else if (def.id === 'budhaditya' || def.id === 'chandra-mangal') {
    detail = [
      `${together} ${where} એક જ રાશિમાં છે.`, `${together} ${where} ಒಂದೇ ರಾಶಿಯಲ್ಲಿದ್ದಾರೆ.`,
      `${together} ${where} एकाच राशीत आहेत.`, `${together} ${where} ఒకే రాశిలో ఉన్నారు.`,
    ][i] + ' ' + separation();
  } else {
    const lords = c.basis.flatMap(node => node.kind === 'lord' ? [
      [`${house(node.ofHouse)}નો સ્વામી ${planet(node.graha)}`, `${house(node.ofHouse)}ದ ಅಧಿಪತಿ ${planet(node.graha)}`,
        `${house(node.ofHouse)}ाचा स्वामी ${planet(node.graha)}`, `${house(node.ofHouse)} అధిపతి ${planet(node.graha)}`][i],
    ] : []).join([' અને ', ' ಮತ್ತು ', ' आणि ', ' మరియు '][i]);
    if (c.house !== null) {
      detail = [`${lords} ${house(c.house)}માં સાથે છે.`, `${lords} ${house(c.house)}ದಲ್ಲಿ ಒಟ್ಟಿಗಿದ್ದಾರೆ.`,
        `${lords} ${house(c.house)}ात एकत्र आहेत.`, `${lords} ${house(c.house)}లో కలిసి ఉన్నారు.`][i];
    } else if (c.bodyEn.startsWith('The lords of the 2nd and 11th both sit in the wealth houses')) {
      detail = [
        'બીજા અને અગિયારમા ભાવના સ્વામીઓ ધનના ભાવોમાં જ (બીજા કે અગિયારમા) છે.',
        'ಎರಡನೇ ಮತ್ತು ಹನ್ನೊಂದನೇ ಭಾವಗಳ ಅಧಿಪತಿಗಳು ಧನಭಾವಗಳಲ್ಲೇ (ಎರಡು ಅಥವಾ ಹನ್ನೊಂದು) ಇದ್ದಾರೆ.',
        'दुसऱ्या आणि अकराव्या भावांचे स्वामी धनभावांतच (दुसऱ्या किंवा अकराव्या) आहेत.',
        'రెండో, పదకొండో భావాల అధిపతులు ధన భావాల్లోనే (రెండు లేదా పదకొండు) ఉన్నారు.',
      ][i];
    } else {
      detail = [lords + ' એકબીજાની રાશિમાં છે.', lords + ' ಪರಸ್ಪರ ರಾಶಿ ವಿನಿಮಯದಲ್ಲಿದ್ದಾರೆ.',
        lords + ' परस्परांच्या राशीत आहेत.', lords + ' పరస్పరం రాశులు మార్చుకున్నారు.'][i];
    }
  }
  return row(title, detail + ' ' + theme + (band === 'child' ? [
    ' બાળક માટે આ યોગ એક શાસ્ત્રીય સ્થિતિ તરીકે નોંધ્યો છે. વર્ષો જતાં રમતમાં અને શીખવામાં તે કેવી રીતે દેખાય છે તે માત્ર જુઓ. તેને નિશ્ચિત ગુણ ન ગણો.',
    ' ಮಗುವಿಗೆ ಇದು ಶಾಸ್ತ್ರದಲ್ಲಿ ಹೇಳಿರುವ ಸ್ಥಾನವಾಗಿ ಮಾತ್ರ ದಾಖಲಾಗಿದೆ. ವರ್ಷಗಳು ಕಳೆದಂತೆ ಆಟ ಮತ್ತು ಕಲಿಕೆಯಲ್ಲಿ ಇದು ಹೇಗೆ ಕಾಣುತ್ತದೆ ಎಂಬುದನ್ನು ಗಮನಿಸಿ. ಇದು ನಿಶ್ಚಿತ ಗುಣವಲ್ಲ.',
    ' मुलासाठी हा योग शास्त्रातील एक स्थिती म्हणून नोंदवला आहे. वय वाढताना खेळात आणि शिकण्यात तो कसा दिसतो हे पाहावे. हा ठरलेला गुण समजू नये.',
    ' చిన్నారి విషయంలో ఈ యోగం శాస్త్రంలో చెప్పిన స్థితిగా నమోదైంది. సంవత్సరాలు గడిచే కొద్దీ ఆటలో, అభ్యాసంలో ఇది ఎలా కనిపిస్తుందో గమనించాలి. ఇది స్థిరపడిన లక్షణం కాదు.',
  ][i] : ''));
}
