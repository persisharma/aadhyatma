import type { Lang } from '@/data/gita/language';
import type { Graha } from '@/panchang/kundali';
import { phaseHouses, type PhaseDecisionReason, type PhaseSignal, type PrashnaPhase } from '@/panchang/prashnaPhase';
import type { ReadingText } from '@/panchang/prashnaQuestions';
import { dateLabel } from './regionalDashaGuide';
import { periodName, regionalGrahaName, teluguGrahaPossessive } from './regionalGrahaFacts';
import { regionalLabel } from './regionalLabels';

type Regional = Exclude<Lang, 'hi' | 'en'>;
const index = { gu: 0, kn: 1, mr: 2, te: 3 } as const;
const areas = [
  ["પોતાની દિશા","ಸ್ವಂತ ದಿಕ್ಕು","स्वतःची दिशा","సొంత దిశ"],
  ["સાધનો અને સંવાદ","ಸಂಪನ್ಮೂಲಗಳು ಮತ್ತು ಸಂವಾದ","साधनसंपत्ती आणि संवाद","వనరులు, సంభాషణ"],
  ["પહેલ અને પ્રયત્ન","ಮುತುವರ್ಜಿ ಮತ್ತು ಪ್ರಯತ್ನ","पुढाकार आणि प्रयत्न","చొరవ, కృషి"],
  ["સ્થિર પાયો","ಸ್ಥಿರ ನೆಲೆ","भक्कम पाया","స్థిరమైన పునాది"],
  ["શિક્ષણ અને સર્જનાત્મક કામ","ಕಲಿಕೆ ಮತ್ತು ಸೃಜನಶೀಲ ಕೆಲಸ","शिक्षण आणि सर्जनशील काम","అభ్యాసం, సృజనాత్మక పని"],
  ["સ્પર્ધા અને રોજનું કામ","ಸ್ಪರ್ಧೆ ಮತ್ತು ನಿತ್ಯದ ಕೆಲಸ","स्पर्धा आणि रोजचे काम","పోటీ, రోజువారీ పని"],
  ["ભાગીદારી અને ગ્રાહકો સાથેના સંબંધો","ಪಾಲುದಾರಿಕೆ ಮತ್ತು ಗ್ರಾಹಕ ಸಂಬಂಧಗಳು","भागीदारी आणि ग्राहकांशी संबंध","భాగస్వామ్యం, కస్టమర్లతో సంబంధాలు"],
  ["અનિશ્ચિતતા અને બદલાવ","ಅನಿಶ್ಚಿತತೆ ಮತ್ತು ಬದಲಾವಣೆ","अनिश्चितता आणि बदल","అనిశ్చితి, మార్పు"],
  ["માર્ગદર્શન અને અભ્યાસ","ಮಾರ್ಗದರ್ಶನ ಮತ್ತು ಅಧ್ಯಯನ","मार्गदर्शन आणि अभ्यास","మార్గదర్శనం, అధ్యయనం"],
  ["ભૂમિકા અને જવાબદારી","ಪಾತ್ರ ಮತ್ತು ಜವಾಬ್ದಾರಿ","भूमिका आणि जबाबदारी","పాత్ర, బాధ్యత"],
  ["સંપર્કો અને કામથી મળતા લાભ","ಸಂಪರ್ಕಗಳು ಮತ್ತು ಕೆಲಸದಿಂದ ಸಿಗುವ ಲಾಭ","संपर्क आणि कामातून मिळणारे लाभ","పరిచయాలు, పనితో కలిగే లాభాలు"],
  ["ખર્ચ અને પડદા પાછળની તૈયારી","ಖರ್ಚು ಮತ್ತು ತೆರೆಮರೆಯ ಸಿದ್ಧತೆ","खर्च आणि पडद्यामागची तयारी","ఖర్చులు, తెరవెనుక సన్నాహాలు"],
];

export function regionalDecision(lang: Regional, p: ReadingText) {
  const decisions: string[][] = require('@/data/kundali/regional-decisions.json').rows;
  return decisions.find(r => r[0] === p.hi && r[1] === p.en)?.[index[lang] + 2];
}

// Use the ordered signals and selected reasons from this phase. Nothing
// here counts votes, recomputes transits or promotes an obstruction to a
// prediction. ReadingText objects are local to the view, never mutated.
export function regionalPhase(lang: Lang, phase: PrashnaPhase) {
  if (lang === 'hi' || lang === 'en') return;
  const i = index[lang];
  const values = new Map<ReadingText, string>();
  const put = (p: ReadingText, text?: string) => { if (text) values.set(p, text); };
  const label = (hi: string, en: string) => regionalLabel(lang, hi, en)!;
  const get = (p: ReadingText) => values.get(p) ?? label(p.hi, p.en);
  const area = (h: number) => areas[h - 1][i];
  const and = [' અને ', ' ಮತ್ತು ', ' आणि ', ' మరియు '][i];
  const topics = (houses: readonly number[]) => houses.map(area).join(' · ');
  const planet = (g: Graha) => regionalGrahaName(lang, g);
  const period = (g: Graha, maha: boolean) => periodName(lang, g) + ' ' + (maha
    ? label('महादशा', 'Mahadasha') : label('अन्तर्दशा', 'Antardasha'));
  const { currentPeriod: now, next, decision, signals, focusHouse } = phase;
  if (now) put(now.label, period(now.maha, true) + (now.antar ? ' · ' + period(now.antar, false) : ''));

  function condition(s: PhaseSignal) {
    const seat = s.basis.find(b => b.kind === 'graha');
    if (!seat || seat.kind !== 'graha') return '';
    const g = planet(s.graha), destination = area(seat.house);
    if (s.graha === 'rahu' || s.graha === 'ketu') return [
      `${g}નું ફળ સમજવા રાશિના સ્વામી અને સાથે રહેલા ગ્રહો પણ જોવા પડે. અહીં ફક્ત ભાવનો સંબંધ લીધો છે, અનુકૂળતા કે અડચણ નક્કી કરી નથી.`,
      `${g} ಗ್ರಹದ ಫಲ ತಿಳಿಯಲು ರಾಶಿಯ ಅಧಿಪತಿ ಮತ್ತು ಜೊತೆಯ ಗ್ರಹಗಳ ಪರಿಶೀಲನೆಯೂ ಬೇಕು. ಇಲ್ಲಿ ಭಾವಸಂಬಂಧ ಮಾತ್ರ ಪರಿಗಣಿಸಲಾಗಿದೆ. ಅನುಕೂಲ ಅಥವಾ ಅಡಚಣೆ ನಿರ್ಧರಿಸಿಲ್ಲ.`,
      `${g} या ग्रहाचे फळ समजण्यासाठी राशीचा स्वामी आणि सोबतचे ग्रहही पाहावे लागतात. येथे फक्त भावसंबंध घेतला आहे. अनुकूलता किंवा अडथळा ठरवलेला नाही.`,
      `${g} ఫలితాలకు రాశి అధిపతిని, కలిసి ఉన్న గ్రహాలనూ పరిశీలించాలి. ఇక్కడ భావసంబంధం మాత్రమే తీసుకున్నాం. అనుకూలత లేదా ఆటంకాన్ని నిర్ధారించలేదు.`,
    ][i];
    const parts: string[] = [];
    if (seat.dignity === 'own' || seat.dignity === 'exalted') {
      const sign = (seat.dignity === 'own' ? ['સ્વરાશિ', 'ಸ್ವರಾಶಿ', 'स्वराशी', 'స్వరాశి'] : ['ઉચ્ચ રાશિ', 'ಉಚ್ಚ ರಾಶಿ', 'उच्च राशी', 'ఉచ్చ రాశి'])[i];
      parts.push([
        `જન્મ સમયે ${g} ${sign}માં હોવાથી ટેકો મળે છે.`,
        `ಜನನದ ಸಮಯದಲ್ಲಿ ${g} ${sign}ಯಲ್ಲಿರುವುದರಿಂದ ಬೆಂಬಲ ಸಿಗುತ್ತದೆ.`,
        `जन्मकुंडलीत ${g} या ग्रहाची स्थिती ${sign}त असल्याने पाठबळ मिळते.`,
        `జనన సమయంలో ${g} ${sign}లో ఉండటం వల్ల తోడ్పాటు లభిస్తుంది.`,
      ][i]);
    } else if (s.support) parts.push([
      `જન્મકુંડળીમાં આ ક્ષેત્ર સાથે જોડાયેલી સ્થિતિ ટેકો આપે છે — ${destination}.`,
      `ಜನ್ಮಜಾತಕದಲ್ಲಿ ಈ ಕ್ಷೇತ್ರಕ್ಕೆ ಸಂಬಂಧಿಸಿದ ಸ್ಥಾನ ಬೆಂಬಲ ನೀಡುತ್ತದೆ — ${destination}.`,
      `जन्मकुंडलीतील या क्षेत्राशी जोडलेले स्थान पाठबळ देते — ${destination}.`,
      `జన్మ జాతకంలో ఈ రంగానికి సంబంధించిన స్థితి తోడ్పడుతుంది — ${destination}.`,
    ][i]);
    if (seat.dignity === 'debilitated') parts.push([
      `જન્મ સમયે ${g} નીચ રાશિમાં હોવાથી વધુ પ્રયત્ન જરૂરી મનાય છે.`,
      `ಜನನದ ಸಮಯದಲ್ಲಿ ${g} ನೀಚ ರಾಶಿಯಲ್ಲಿರುವುದರಿಂದ ಹೆಚ್ಚು ಪ್ರಯತ್ನ ಅಗತ್ಯವೆಂದು ಪರಿಗಣಿಸಲಾಗುತ್ತದೆ.`,
      `जन्मकुंडलीत ${g} नीच राशीत असल्याने अधिक प्रयत्न लागतात असे मानले जाते.`,
      `జనన సమయంలో ${g} నీచరాశిలో ఉండటంతో మరింత శ్రమ అవసరమని భావిస్తారు.`,
    ][i]);
    if (s.text.en.includes('The natal placement also involves ') && s.text.hi.includes('जन्म-स्थिति का संबंध ')) parts.push([
      `જન્મની સ્થિતિ સાથે આ બાબતો પણ જોડાયેલી છે — ${destination}. તેથી પ્રગતિ સીધી કે સહેલી માની ન લેવી.`,
      `ಜನ್ಮಸ್ಥಾನಕ್ಕೆ ಈ ಅಂಶಗಳೂ ಸಂಬಂಧಿಸಿವೆ — ${destination}. ಆದ್ದರಿಂದ ಪ್ರಗತಿ ನೇರ ಅಥವಾ ಸುಲಭ ಎಂದು ಭಾವಿಸಬಾರದು.`,
      `जन्मस्थितीचा या विषयांशीही संबंध आहे — ${destination}. त्यामुळे प्रगती सरळ किंवा सोपी मानू नये.`,
      `జన్మస్థితికి వీటితోనూ సంబంధం ఉంది — ${destination}. అందువల్ల పురోగతి నేరుగా లేదా సులభంగా ఉంటుందని భావించకూడదు.`,
    ][i]);
    return parts.join(' ') || label('राशि-स्थिति से न विशेष सहारा, न स्पष्ट बाधा तय होती है।', 'The sign placement alone gives neither distinct support nor a clear obstacle.');
  }

  function periodMeaning(text: ReadingText, houses: readonly number[], seat: number) {
    const a = topics(houses);
    if (!houses.length) return [
      `આ સમયગાળામાં મુખ્ય ભાર આ બાબતો પર છે — ${area(seat)}. આ પ્રશ્ન માટે સમયનો સીધો સંકેત મર્યાદિત છે.`,
      `ಈ ಅವಧಿಯಲ್ಲಿ ಮುಖ್ಯ ಒತ್ತು ಈ ವಿಷಯಗಳಿಗೆ — ${area(seat)}. ಈ ಪ್ರಶ್ನೆಗೆ ಸಮಯದ ನೇರ ಸೂಚನೆ ಸೀಮಿತವಾಗಿದೆ.`,
      `या काळात मुख्य भर या विषयांवर आहे — ${area(seat)}. या प्रश्नासाठी वेळेचा थेट संकेत मर्यादित आहे.`,
      `ఈ కాలంలో ప్రధానంగా దృష్టి వీటిపై ఉంది — ${area(seat)}. ఈ ప్రశ్నకు నేరుగా లభించే సమయ సూచన పరిమితం.`,
    ][i];
    const lead = [`આ સમયગાળામાં ભાર છે — ${a}. `, `ಈ ಅವಧಿಯಲ್ಲಿ ಒತ್ತು — ${a}. `, `या काळात भर आहे — ${a}. `, `ఈ కాలంలో దృష్టి — ${a}. `][i];
    if (text.en.includes('Support and extra demands coexist.')) return lead + [
      'ટેકો અને વધારાનો પ્રયત્ન બંનેના સંકેત છે.', 'ಬೆಂಬಲ ಮತ್ತು ಹೆಚ್ಚುವರಿ ಪ್ರಯತ್ನ ಎರಡರ ಸೂಚನೆಯೂ ಇದೆ.',
      'पाठबळ आणि अधिक प्रयत्न दोन्हींचे संकेत आहेत.', 'తోడ్పాటు, అదనపు కృషి రెండింటి సూచనలు ఉన్నాయి.',
    ][i];
    if (text.en.includes('working through greater demands.')) return lead + [
      'આને વધુ પ્રયત્નથી આગળ વધવાનો સમય સમજો.', 'ಹೆಚ್ಚು ಪ್ರಯತ್ನದಿಂದ ಮುಂದುವರಿಯುವ ಸಮಯವಿದು ಎಂದು ತಿಳಿಯಿರಿ.',
      'अधिक प्रयत्न करून पुढे जाण्याचा हा काळ समजा.', 'మరింత కృషితో ముందుకెళ్లాల్సిన కాలంగా భావించండి.',
    ][i];
    if (text.en.includes('The natal placement supports this direction.')) return lead + [
      'જન્મની સ્થિતિથી આ દિશાને ટેકો મળે છે.', 'ಜನ್ಮಸ್ಥಿತಿಯಿಂದ ಈ ದಿಕ್ಕಿಗೆ ಬೆಂಬಲವಿದೆ.',
      'जन्मस्थितीमुळे या दिशेला पाठबळ मिळते.', 'జన్మస్థితి ఈ దిశకు తోడ్పడుతుంది.',
    ][i];
    return lead + [
      'માત્ર આ સંબંધથી સરળતા કે મુશ્કેલી નક્કી થતી નથી.', 'ಈ ಸಂಬಂಧ ಮಾತ್ರದಿಂದ ಸುಲಭ ಅಥವಾ ಕಷ್ಟ ಎಂದು ನಿರ್ಧರಿಸಲಾಗದು.',
      'केवळ या संबंधावरून सोपे की कठीण हे ठरत नाही.', 'ఈ సంబంధంతో మాత్రమే సులభమా కష్టమా అని నిర్ణయించలేం.',
    ][i];
  }

  for (const s of signals) {
    const g = planet(s.graha), a = topics(s.houses);
    const seat = s.basis.find(b => b.kind === 'graha');
    if (seat?.kind === 'graha') {
      const destination = area(seat.house);
      if (s.layer === 'natal') {
        const topic = s.houses[0] === 10 && seat.house === 11 ? [
          'કામમાં પ્રગતિ સંપર્કો અને સહયોગ સાથે જોડાયેલી છે.', 'ಕೆಲಸದ ಪ್ರಗತಿ ಸಂಪರ್ಕ ಮತ್ತು ಸಹಕಾರಕ್ಕೆ ಸಂಬಂಧಿಸಿದೆ.',
          'कामातील प्रगती संपर्क आणि सहकार्याशी जोडलेली आहे.', 'పనిలో పురోగతికి పరిచయాలు, సహకారంతో సంబంధం ఉంది.',
        ][i] : [
          `${a} — આ વિષય ${destination} દ્વારા આગળ વધે છે.`, `‘${a}’ ಎಂಬ ವಿಷಯದಲ್ಲಿ ಪ್ರಗತಿ ಈ ಕ್ಷೇತ್ರದ ಮೂಲಕ ಸಾಗುತ್ತದೆ — ${destination}.`,
          `‘${a}’ या विषयातील प्रगतीचा मार्ग — ${destination}.`, `‘${a}’ విషయంలో పురోగతి దీనితో ముడిపడి ఉంటుంది — ${destination}.`,
        ][i];
        put(s.meaning, topic + ' ' + [
          `આનો આધાર જન્મકુંડળીમાં ${g}ની સ્થિતિ છે.`, `ಜನ್ಮಜಾತಕದಲ್ಲಿ ${g} ಗ್ರಹದ ಸ್ಥಾನ ಇದಕ್ಕೆ ಆಧಾರ.`,
          `याचा आधार जन्मकुंडलीतील ${g} या ग्रहाचे स्थान आहे.`, `జన్మ జాతకంలో ${teluguGrahaPossessive(s.graha)} స్థితి దీనికి ఆధారం.`,
        ][i]);
        put(s.text, [
          `${a} — આ વિષયનો સ્વામી ${g} જન્મકુંડળીમાં ${destination} સાથે જોડાયેલો છે. `,
          `‘${a}’ ಎಂಬ ವಿಷಯದ ಅಧಿಪತಿ ${g}. ಜನ್ಮಜಾತಕದಲ್ಲಿ ಈ ಗ್ರಹದ ಸ್ಥಾನವು ಸೂಚಿಸುವ ಕ್ಷೇತ್ರ — ${destination}. `,
          `‘${a}’ या विषयाचा स्वामी ${g} आहे. जन्मकुंडलीतील या ग्रहाच्या स्थानाशी जोडलेले क्षेत्र — ${destination}. `,
          `‘${a}’ అంశానికి అధిపతి ${g}. జన్మ జాతకంలో ఈ గ్రహం ఉన్న భావం సూచించే అంశం — ${destination}. `,
        ][i] + condition(s));
      } else {
        put(s.title, period(s.graha, s.id === 'dasha-maha'));
        put(s.meaning, periodMeaning(s.meaning, s.houses, seat.house));
        const owned = s.basis.flatMap(b => b.kind === 'lord' ? [b.ofHouse] : []);
        const parts: string[] = [];
        if (owned.length) parts.push([
          `જન્મકુંડળીમાં ${g} આ વિષયોનો સ્વામી છે — ${topics(owned)}.`,
          `ಜನ್ಮಜಾತಕದಲ್ಲಿ ${g} ಈ ವಿಷಯಗಳ ಅಧಿಪತಿ — ${topics(owned)}.`,
          `जन्मकुंडलीत ${g} या विषयांचा स्वामी आहे — ${topics(owned)}.`,
          `జన్మ జాతకంలో ${g} ఈ అంశాలకు అధిపతి — ${topics(owned)}.`,
        ][i]);
        if (s.houses.includes(seat.house) && !owned.includes(seat.house)) parts.push([
          `જન્મકુંડળીમાં ${g} આ વિષયના ભાવમાં છે — ${destination}.`,
          `ಜನ್ಮಜಾತಕದಲ್ಲಿ ${g} ಈ ವಿಷಯದ ಭಾವದಲ್ಲಿದ್ದಾನೆ — ${destination}.`,
          `जन्मकुंडलीत ${g} या विषयाच्या भावात आहे — ${destination}.`,
          `జన్మ జాతకంలో ${g} ఈ అంశపు భావంలో ఉన్నాడు — ${destination}.`,
        ][i]);
        parts.push(s.houses.length ? condition(s) : [
          `આ સમયગાળાનો પ્રશ્નના ભાવો સાથે સ્વામિત્વ કે સ્થાનથી સીધો સંબંધ નથી. મુખ્ય સંદર્ભ — ${destination}.`,
          `ಈ ಅವಧಿಗೆ ಪ್ರಶ್ನೆಯ ಭಾವಗಳೊಂದಿಗೆ ಅಧಿಪತ್ಯ ಅಥವಾ ಸ್ಥಾನದ ನೇರ ಸಂಬಂಧವಿಲ್ಲ. ಮುಖ್ಯ ವಿಷಯ — ${destination}.`,
          `या काळाचा प्रश्नाच्या भावांशी स्वामित्व किंवा स्थानामुळे थेट संबंध येत नाही. मुख्य संदर्भ — ${destination}.`,
          `ఈ కాలానికి ప్రశ్నకు సంబంధించిన భావాలతో అధిపత్యం లేదా స్థానం ద్వారా నేరుగా సంబంధం లేదు. ప్రధాన అంశం — ${destination}.`,
        ][i]);
        put(s.text, parts.join(' '));
      }
    } else if (s.layer === 'gochar') {
      const node = s.basis[0];
      if (node.kind !== 'gochar') continue;
      const from = node.fromMoonHouse, h = node.fromLagnaHouse;
      const blockers = s.basis.slice(1).flatMap(b => b.kind === 'gochar' ? [planet(b.graha)] : []).join(', ');
      const place = [
        `${g}નું હાલનું ગોચર લગ્નથી ભાવ ${h} અને જન્મચંદ્રથી ભાવ ${from}માં છે.`,
        `${g} ಗ್ರಹದ ಈಗಿನ ಗೋಚಾರ ಲಗ್ನದಿಂದ ${h}ನೇ ಮತ್ತು ಜನ್ಮಚಂದ್ರನಿಂದ ${from}ನೇ ಭಾವದಲ್ಲಿದೆ.`,
        `${g} या ग्रहाचे सध्याचे स्थान लग्नापासून भाव क्रमांक ${h} आणि जन्मचंद्रापासून भाव क्रमांक ${from} मध्ये आहे.`,
        `${g} ప్రస్తుతం లగ్నం నుంచి ${h}వ భావంలో, జన్మ చంద్రుడి నుంచి ${from}వ భావంలో సంచరిస్తున్నాడు.`,
      ][i];
      const tone = blockers ? [
        `ચંદ્રથી સ્થિતિ સહાયક છે, પણ ${blockers}નો વેધ આ ટેકો મર્યાદિત કરે છે.`,
        `ಚಂದ್ರನಿಂದ ಈ ಸ್ಥಾನ ಅನುಕೂಲಕರ, ಆದರೆ ${blockers} ಇವರ ವೇಧದಿಂದ ಬೆಂಬಲ ಸೀಮಿತವಾಗಿದೆ.`,
        `चंद्रापासून स्थिती अनुकूल आहे, पण ${blockers} यांच्या वेधामुळे पाठबळ मर्यादित होते.`,
        `చంద్రుడి నుంచి ఈ స్థితి అనుకూలమే కానీ ${blockers} కలిగించే వేధ వల్ల ఆ తోడ్పాటు పరిమితమవుతుంది.`,
      ][i] : s.text.en.includes('with no current vedha obstruction.')
        ? label('चन्द्र से यह स्थिति सहायक मानी जाती है और अभी उसका वेध नहीं है।', 'The Moon-relative position is supportive, with no current vedha obstruction.')
        : label('चन्द्र से यह स्थिति सरल सहारे वाली नहीं मानी जाती।', 'The Moon-relative position is not read as an easy source of support.');
      const aspect = node.aspectsFromLagna?.length;
      const link = a ? [
        `સ્થિતિ${aspect ? ' અને દૃષ્ટિ' : ''}થી આ વિષયો સાથે સંબંધ બને છે — ${a}.`,
        `${aspect ? 'ಸ್ಥಾನ ಮತ್ತು ದೃಷ್ಟಿಯಿಂದ' : 'ಸ್ಥಾನದಿಂದ'} ಸಂಬಂಧಿಸಿದ ವಿಷಯಗಳು — ${a}.`,
        `${aspect ? 'स्थान आणि दृष्टी यांमुळे' : 'स्थानामुळे'} या विषयांशी संबंध येतो — ${a}.`,
        `స్థానం${aspect ? ', దృష్టి' : ''} ద్వారా సంబంధం ఉన్న అంశాలు — ${a}.`,
      ][i] : label('इस प्रश्न से सीधा भाव-संबंध नहीं है; इसे पृष्ठभूमि में रखा गया है।', 'It has no direct house link to this question and stays in the background.');
      put(s.title, [g + 'નું હાલનું ગોચર', g + ' ಗ್ರಹದ ಈಗಿನ ಗೋಚಾರ', g + ' या ग्रहाचे सध्याचे भ्रमण', g + ' ప్రస్తుత గోచారం'][i]);
      put(s.text, [place, tone, link].join(' '));
      if (a) {
        const meaning = [
          `અત્યારે આ વિષયો પર અસર મનાય છે — ${a}. `, `ಈಗ ಈ ವಿಷಯಗಳ ಮೇಲೆ ಪ್ರಭಾವವಿದೆ ಎಂದು ಪರಿಗಣಿಸಲಾಗಿದೆ — ${a}. `,
          `सध्या या विषयांवर प्रभाव मानला जातो — ${a}. `, `ప్రస్తుతం వీటిపై ప్రభావం ఉంటుందని భావిస్తారు — ${a}. `,
        ][i];
        put(s.meaning, meaning + (s.support ? [
          'આજના ગોચરથી આ દિશાને ટેકો મળે છે.', 'ಇಂದಿನ ಗೋಚಾರ ಈ ದಿಕ್ಕಿಗೆ ಬೆಂಬಲ ನೀಡುತ್ತದೆ.',
          'आजच्या गोचरामुळे या दिशेला पाठबळ मिळते.', 'ఈ రోజు గోచారం ఈ దిశకు తోడ్పడుతుంది.',
        ] : blockers ? [
          'સ્થિતિ સહાયક છે પણ બીજા ગ્રહનો વેધ ટેકો મર્યાદિત કરે છે.', 'ಅನುಕೂಲಕರ ಸ್ಥಾನವಾದರೂ ಇನ್ನೊಂದು ಗ್ರಹದ ವೇಧ ಬೆಂಬಲವನ್ನು ಮಿತಿಗೊಳಿಸುತ್ತದೆ.',
          'स्थिती अनुकूल असली तरी दुसऱ्या ग्रहाच्या वेधामुळे पाठबळ मर्यादित आहे.', 'స్థితి అనుకూలమైనా ఇతర గ్రహాల వేధ వల్ల తోడ్పాటు పరిమితమవుతుంది.',
        ] : [
          'આજના ગોચરથી આ દિશાને સહજ ટેકો મળતો નથી.', 'ಇಂದಿನ ಗೋಚಾರ ಈ ದಿಕ್ಕಿಗೆ ಸುಲಭ ಬೆಂಬಲ ನೀಡುವುದಿಲ್ಲ.',
          'आजच्या गोचरातून या दिशेला सहज पाठबळ मिळत नाही.', 'ఈ రోజు గోచారం ఈ దిశకు సులభంగా తోడ్పడదు.',
        ])[i]);
      }
    }
  }

  function explain(r: PhaseDecisionReason, supported: boolean) {
    const s = signals.find(signal => signal.id === r.signalId);
    if (!s) return;
    const g = planet(s.graha), a = topics(s.houses), houses = s.houses.join(', ');
    const singleHouse = s.houses.length === 1;
    const same = r.text.hi === s.meaning.hi && r.text.en === s.meaning.en;
    if (s.layer === 'natal') {
      const seat = s.basis.find(b => b.kind === 'graha');
      if (seat?.kind !== 'graha') return;
      const where = area(seat.house), h = seat.house;
      put(r.title, ['જન્મકુંડળીમાં ', 'ಜನ್ಮಜಾತಕದಲ್ಲಿ ', 'जन्मकुंडलीतील ', 'జన్మ జాతకంలో '][i] + g);
      put(r.reference, [
        `જન્મકુંડળીમાં ${houses} નંબરના ભાવનો સ્વામી ${g} ભાવ ${h}માં છે.`,
        `ಜನ್ಮಜಾತಕದಲ್ಲಿ ${houses}ನೇ ಭಾವದ ಅಧಿಪತಿ ${g} ${h}ನೇ ಭಾವದಲ್ಲಿದ್ದಾನೆ.`,
        `जन्मकुंडलीत भाव क्रमांक ${houses} चा स्वामी ${g} भाव क्रमांक ${h} मध्ये आहे.`,
        `జన్మ జాతకంలో ${houses}వ భావాధిపతి ${g} ${h}వ భావంలో ఉన్నాడు.`,
      ][i]);
      const lead = [`${a} — આ વિષયનો સ્વામી ${g}`, `${a} — ಈ ವಿಷಯದ ಅಧಿಪತಿ ${g}`,
        `${a} या विषयाचा स्वामी ${g}`, `${a} — ఈ అంశానికి అధిపతైన ${g}`][i];
      put(r.text, lead + (supported
        ? seat.dignity === 'own' || seat.dignity === 'exalted' ? [
          ' જન્મ સમયે અનુકૂળ રાશિમાં હોવાથી આ નિયમ મુજબ ટેકો મળે છે.',
          ' ಜನನದ ಸಮಯದಲ್ಲಿ ಬಲವಾದ ರಾಶಿಸ್ಥಿತಿಯಲ್ಲಿದ್ದಾನೆ. ಈ ನಿಯಮದ ಪ್ರಕಾರ ಇದು ಬೆಂಬಲ ನೀಡುತ್ತದೆ.',
          ' जन्मकुंडलीत अनुकूल राशीत असल्याने या नियमानुसार पाठबळ मिळते.',
          ' జన్మ జాతకంలో బలమైన రాశిస్థితిలో ఉన్నాడు. ఈ నియమం ప్రకారం ఇది తోడ్పడుతుంది.',
        ] : [
          ` જન્મ સમયે ${where} સાથે જોડાયેલો છે. આ નિયમ મુજબ આ સ્થિતિ ટેકો આપે છે.`,
          ` ಜನ್ಮಜಾತಕದಲ್ಲಿ ಈ ಕ್ಷೇತ್ರಕ್ಕೆ ಸಂಬಂಧಿಸಿದ ಭಾವದಲ್ಲಿದ್ದಾನೆ — ${where}. ಈ ನಿಯಮದ ಪ್ರಕಾರ ಇದು ಬೆಂಬಲ ನೀಡುತ್ತದೆ.`,
          ` जन्मकुंडलीत या क्षेत्राशी संबंधित भावात आहे — ${where}. या नियमानुसार या स्थानाचे पाठबळ मिळते.`,
          ` జన్మ జాతకంలో ఈ అంశానికి సంబంధించిన భావంలో ఉన్నాడు — ${where}. ఈ నియమం ప్రకారం ఇది తోడ్పడుతుంది.`,
        ] : seat.dignity === 'debilitated' ? [
          ' જન્મ સમયે નબળી રાશિસ્થિતિમાં મનાય છે. એથી વધુ પ્રયત્નનો સંકેત મળે છે.',
          ' ಜನನದ ಸಮಯದಲ್ಲಿ ದುರ್ಬಲ ರಾಶಿಸ್ಥಿತಿಯಲ್ಲಿದ್ದಾನೆ ಎಂದು ಪರಿಗಣಿಸಲಾಗಿದೆ. ಇದು ಹೆಚ್ಚು ಪ್ರಯತ್ನದ ಸೂಚನೆ.',
          ' जन्मकुंडलीत दुर्बल राशिस्थितीत मानला जातो. त्यामुळे अधिक प्रयत्नांचा संकेत आहे.',
          ' జన్మ జాతకంలో బలహీన రాశిస్థితిలో ఉన్నట్లు భావిస్తారు. ఇది మరింత కృషి అవసరమని సూచిస్తుంది.',
        ] : [
          ` જન્મ સમયે ${where} સાથે જોડાયેલો છે. તેથી પ્રગતિ સહેલી માની ન લેવી.`,
          ` ಜನ್ಮಜಾತಕದಲ್ಲಿ ಈ ಕ್ಷೇತ್ರಕ್ಕೆ ಸಂಬಂಧಿಸಿದ ಭಾವದಲ್ಲಿದ್ದಾನೆ — ${where}. ಆದ್ದರಿಂದ ಪ್ರಗತಿ ಸುಲಭ ಎಂದು ಭಾವಿಸಬಾರದು.`,
          ` जन्मकुंडलीत या क्षेत्राशी संबंधित भावात आहे — ${where}. त्यामुळे प्रगती सहज मानू नये.`,
          ` జన్మ జాతకంలో ఈ అంశానికి సంబంధించిన భావంలో ఉన్నాడు — ${where}. కాబట్టి పురోగతి సులభమని అనుకోకూడదు.`,
        ])[i]);
    } else if (s.layer === 'dasha') {
      if (r.title.en === s.title.en) put(r.title, get(s.title));
      else if (r.title.en.startsWith('Current ')) put(r.title, [
        `${g}નો હાલનો સમયગાળો`, `${g} ಗ್ರಹದ ಈಗಿನ ಅವಧಿ`, `${g} या ग्रहाचा चालू काळ`, `${teluguGrahaPossessive(s.graha)} ప్రస్తుత కాలం`,
      ][i]);
      put(r.text, same ? get(s.meaning) : [
        `${g}નો હાલનો સમયગાળો આ વિષયોને સક્રિય કરે છે — ${a}. `,
        `${g} ಗ್ರಹದ ಈಗಿನ ಅವಧಿಯಲ್ಲಿ ಈ ವಿಷಯಗಳು ಸಕ್ರಿಯವಾಗುತ್ತವೆ — ${a}. `,
        `${g} या ग्रहाच्या चालू काळात हे विषय सक्रिय होतात — ${a}. `,
        `${teluguGrahaPossessive(s.graha)} ప్రస్తుత కాలంలో ఈ అంశాలకు ప్రాధాన్యం పెరుగుతుంది — ${a}. `,
      ][i] + (supported ? [
        'જન્મની સ્થિતિથી આ દિશાને ટેકો મળે છે.', 'ಜನ್ಮಸ್ಥಿತಿ ಈ ದಿಕ್ಕಿಗೆ ಬೆಂಬಲ ನೀಡುತ್ತದೆ.',
        'जन्मस्थितीमुळे या दिशेला पाठबळ मिळते.', 'జన్మస్థితి ఈ దిశకు తోడ్పడుతుంది.',
      ] : [
        'પણ જન્મની સ્થિતિ વધુ પ્રયત્ન સૂચવે છે.', 'ಆದರೆ ಜನ್ಮಸ್ಥಿತಿ ಹೆಚ್ಚು ಪ್ರಯತ್ನ ಸೂಚಿಸುತ್ತದೆ.',
        'पण जन्मस्थिती अधिक प्रयत्नांचा संकेत देते.', 'కానీ జన్మస్థితి మరింత కృషి అవసరమని సూచిస్తుంది.',
      ])[i]);
      put(r.reference, ['હાલની ', 'ಈಗಿನ ', 'चालू ', 'ప్రస్తుత '][i] + get(s.title) + ' · ' + (houses
        ? (singleHouse ? ['સંબંધિત ભાવ ', 'ಸಂಬಂಧಿಸಿದ ಭಾವ ', 'संबंधित भाव ', 'సంబంధిత భావం ']
          : ['સંબંધિત ભાવ ', 'ಸಂಬಂಧಿಸಿದ ಭಾವಗಳು ', 'संबंधित भाव ', 'సంబంధిత భావాలు '])[i] + houses
        : [
          'આ પ્રશ્નના ભાવો સાથે સીધો સંબંધ નથી.', 'ಈ ಪ್ರಶ್ನೆಯ ಭಾವಗಳೊಂದಿಗೆ ನೇರ ಸಂಬಂಧವಿಲ್ಲ.',
          'या प्रश्नाच्या भावांशी थेट संबंध नाही.', 'ఈ ప్రశ్నకు సంబంధించిన భావాలతో నేరుగా సంబంధం లేదు.',
        ][i]));
    } else {
      const node = s.basis[0];
      if (node.kind !== 'gochar') return;
      const h = node.fromMoonHouse;
      const b = s.basis.slice(1).flatMap(n => n.kind === 'gochar' ? [planet(n.graha)] : []).join(', ');
      put(r.title, get(s.title));
      put(r.text, same ? get(s.meaning) : [
        `${g} આ પ્રશ્નના ભાવો સાથે જોડાયેલો છે પણ ${b}નો વેધ તેનો ટેકો મર્યાદિત કરે છે.`,
        `${g} ಈ ಪ್ರಶ್ನೆಯ ಭಾವಗಳಿಗೆ ಸಂಬಂಧಿಸಿದ್ದಾನೆ. ಆದರೆ ${b} ಇವರ ವೇಧ ಆ ಬೆಂಬಲವನ್ನು ಮಿತಿಗೊಳಿಸುತ್ತದೆ.`,
        `${g} या प्रश्नाच्या भावांशी जोडलेला आहे. पण ${b} यांच्या वेधामुळे त्याचे पाठबळ मर्यादित होते.`,
        `${g} ఈ ప్రశ్నకు సంబంధించిన భావాలను తాకుతున్నాడు. కానీ ${b} కలిగించే వేధ వల్ల ఆ తోడ్పాటు పరిమితమవుతుంది.`,
      ][i]);
      put(r.reference, [
        `આજનું ગોચર — જન્મચંદ્રથી ભાવ ${h} · ${singleHouse ? 'પ્રશ્નનો ભાવ' : 'પ્રશ્નના ભાવ'} ${houses}.`,
        `ಇಂದಿನ ಗೋಚಾರ — ಜನ್ಮಚಂದ್ರನಿಂದ ${h}ನೇ ಭಾವ · ಪ್ರಶ್ನೆಯ ${singleHouse ? 'ಭಾವ' : 'ಭಾವಗಳು'} ${houses}.`,
        `आजचे गोचर — जन्मचंद्रापासून भाव क्रमांक ${h} · ${singleHouse ? 'प्रश्नाचा' : 'प्रश्नाचे'} भाव ${houses}.`,
        `ఈ రోజు గోచారం — జన్మ చంద్రుడి నుంచి ${h}వ భావం · ప్రశ్నకు సంబంధించిన ${singleHouse ? 'భావం' : 'భావాలు'} ${houses}.`,
      ][i]);
    }
  }

  if (decision) {
    for (const line of [decision.prompt, decision.headline, decision.nextStep]) put(line, regionalDecision(lang, line));
    decision.inFavour.forEach(r => explain(r, true));
    decision.against.forEach(r => explain(r, false));
  }
  if (next && now) {
    const change = next.basis.find(b => b.kind === 'dasha' && b.level === 'maha');
    const sub = next.basis.find(b => b.kind === 'dasha' && b.level === 'antar');
    const seat = next.basis.find(b => b.kind === 'graha');
    if (sub?.kind === 'dasha' && seat?.kind === 'graha') {
      const pair = periodName(lang, change?.kind === 'dasha' ? change.lord : now.maha) + '–' + periodName(lang, sub.lord);
      put(next.title, pair + ' · ' + (change
        ? ['નવી મહાદશા શરૂ થશે', 'ಹೊಸ ಮಹಾದಶೆ ಆರಂಭವಾಗುತ್ತದೆ', 'नवी महादशा सुरू होईल', 'కొత్త మహాదశ ప్రారంభమవుతుంది']
        : ['અંતર્દશા બદલાશે', 'ಅಂತರ್ದಶೆ ಬದಲಾಗುತ್ತದೆ', 'अंतर्दशा बदलेल', 'అంతర్దశ మారుతుంది'])[i]);
      put(next.date, dateLabel(lang, next.date.en));
      const touched = phaseHouses(phase.purposeId, phase.questionId)
        .filter(h => seat.house === h || next.basis.some(b => b.kind === 'lord' && b.ofHouse === h));
      put(next.text, periodMeaning(next.text, touched, seat.house) + ' ' + [
        'આને તે સમયના ગોચર સાથે જોવું પડશે. બદલાવની તારીખે વધુ સારું પરિણામ મળશે એવી ખાતરી નથી.',
        'ಇದನ್ನು ಆ ಸಮಯದ ಗೋಚಾರದೊಂದಿಗೆ ಓದಬೇಕು. ಈ ಬದಲಾವಣೆಯ ದಿನಾಂಕ ಉತ್ತಮ ಫಲದ ಖಾತರಿ ನೀಡುವುದಿಲ್ಲ.',
        'त्या वेळचे गोचरही सोबत पाहावे लागेल. बदलाची तारीख म्हणजे सुधारणा होण्याची खात्री नाही.',
        'దీన్ని అప్పటి గోచారంతో కలిపి చూడాలి. మార్పు తేదీ మెరుగైన ఫలితానికి హామీ కాదు.',
      ][i]);
    }
  }

  // The compact view shows these when the decision panel is absent.
  const focus = focusHouse && area(focusHouse);
  const lead = focus ? [
    `હાલના સમયગાળામાં આ વિષય આગળ આવે છે — ${focus}.`,
    `ಈಗಿನ ಅವಧಿಯಲ್ಲಿ ಈ ವಿಷಯ ಮುನ್ನೆಲೆಗೆ ಬರುತ್ತದೆ — ${focus}.`,
    `सध्याच्या काळात हा विषय पुढे येतो — ${focus}.`,
    `ప్రస్తుత కాలంలో ఈ అంశం ముందుకు వస్తుంది — ${focus}.`,
  ][i] : label('चल रही दशा से इस प्रश्न के लिए सीधा समय-संकेत नहीं मिलता।', 'The running dasha does not give a direct timing indication for this question.');
  const cause = (s: PhaseSignal) => planet(s.graha) + ' · ' + {
    natal: ['જન્મની સ્થિતિ', 'ಜನ್ಮಸ್ಥಿತಿ', 'जन्मस्थिती', 'జన్మస్థితి'],
    dasha: ['હાલનો સમયગાળો', 'ಈಗಿನ ಅವಧಿ', 'चालू काळ', 'ప్రస్తుత కాలం'],
    gochar: ['હાલનું ગોચર', 'ಈಗಿನ ಗೋಚಾರ', 'सध्याचे गोचर', 'ప్రస్తుత గోచారం'],
  }[s.layer][i];
  const pro = signals.find(s => s.houses.length && s.support);
  const con = signals.find(s => s.houses.length && s.challenge);
  let conclusion = '';
  if (phase.tone === 'mixed' && pro && con) conclusion = [
    `ટેકો આપનાર પરિબળ — ${cause(pro)}. વધુ પ્રયત્ન માગતું પરિબળ — ${cause(con)}.`,
    `ಬೆಂಬಲ ನೀಡುವ ಅಂಶ — ${cause(pro)}. ಹೆಚ್ಚು ಪ್ರಯತ್ನ ಬೇಡುವ ಅಂಶ — ${cause(con)}.`,
    `पाठबळ देणारा घटक — ${cause(pro)}. अधिक प्रयत्नांची गरज दर्शवणारा घटक — ${cause(con)}.`,
    `తోడ్పడే అంశం — ${cause(pro)}. మరింత కృషి కోరే అంశం — ${cause(con)}.`,
  ][i];
  if (phase.tone === 'effort' && con) conclusion = [
    `${planet(con.graha)} સાથે જોડાયેલા પડકારને લીધે ઝડપથી પરિણામ મેળવવા કરતાં પ્રયત્ન અને તૈયારી પર વધુ ધ્યાન આપો.`,
    `${planet(con.graha)} ಗ್ರಹಕ್ಕೆ ಸಂಬಂಧಿಸಿದ ಸವಾಲಿನಿಂದಾಗಿ ತ್ವರಿತ ಫಲಕ್ಕಿಂತ ಪ್ರಯತ್ನ ಮತ್ತು ಸಿದ್ಧತೆಗೆ ಹೆಚ್ಚು ಗಮನ ಕೊಡಿ.`,
    `${planet(con.graha)} या ग्रहाशी संबंधित आव्हानामुळे झटपट निकालापेक्षा प्रयत्न आणि तयारीला जास्त वेळ द्या.`,
    `${teluguGrahaPossessive(con.graha)}తో ముడిపడిన సవాలు కారణంగా తక్షణ ఫలితం కంటే కృషి, సన్నాహాలకు ప్రాధాన్యం ఇవ్వండి.`,
  ][i];
  if (phase.tone === 'supportive') conclusion = label('चल रही दशा और संबंधित गोचर दोनों से सहारा मिलता है।', 'The active period and a relevant current transit both add support.');
  if (phase.tone === 'active') conclusion = label('विषय सक्रिय होना अपने-आप आसान प्रगति का संकेत नहीं है।', 'An active topic does not by itself mean easy progress.');
  put(phase.summary, [lead, conclusion].filter(Boolean).join(' '));
  for (const d of phase.directions) {
    if (d.id === 'phase-focus') put(d.text, regionalDecision(lang, d.text));
    if (d.id === 'phase-reason') {
      const lords = [...new Set(signals.filter(s => s.layer === 'dasha' && focusHouse && s.houses.includes(focusHouse))
        .map(s => periodName(lang, s.graha)))].join(and);
      put(d.text, !focus ? lead : [
        `${lords}ના સમયગાળામાં ભાર છે — ${focus}.`, `${lords} ಅವಧಿಯಲ್ಲಿ ಒತ್ತು — ${focus}.`,
        `${lords} यांच्या काळात भर आहे — ${focus}.`, `${lords} కాలంలో దృష్టి — ${focus}.`,
      ][i]);
    }
  }
  return get;
}
