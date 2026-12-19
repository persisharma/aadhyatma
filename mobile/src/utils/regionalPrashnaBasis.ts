import type { Lang } from '@/data/gita/language';
import { DASHA_LORD_KEYWORDS_EN, DASHA_LORD_KEYWORDS_HI } from '@/panchang/dashaReading';
import {
  GRAHA_NAMES_EN, GRAHA_NAMES_HI, GRAHA_ORDER, HOUSE_THEME_EN, HOUSE_THEME_HI,
  RASHI_NAMES_EN, RASHI_NAMES_HI, type Graha,
} from '@/panchang/kundali';
import { KENDRA_HOUSES } from '@/panchang/kundaliBasis';
import {
  STRENGTH_LABEL_HI, STRENGTH_LABEL_EN, type PrashnaAnswer, type PrashnaFactor, type PrashnaWindow,
} from '@/panchang/prashna';
import { dateLabel } from './regionalDashaGuide';
import { periodName, regionalBhava, regionalGrahaName, regionalInBhava, regionalSign } from './regionalGrahaFacts';
import { regionalLabel } from './regionalLabels';

type Regional = Exclude<Lang, 'hi' | 'en'>;

// Each explanation follows the evidence already attached to a factor.
// The weight, independence groups, polarity and relevant period stay in prashna.ts.
export function regionalPrashnaBasis(lang: Regional, answer: PrashnaAnswer) {
  const i = { gu: 0, kn: 1, mr: 2, te: 3 }[lang];
  const planet = (g: Graha) => regionalGrahaName(lang, g);
  const house = (h: number) => regionalBhava(lang, h);
  const topic = (h: number) => regionalLabel(lang, HOUSE_THEME_HI[h - 1], HOUSE_THEME_EN[h - 1]);
  const which = (h: number) => (KENDRA_HOUSES.includes(h)
    ? ['કેન્દ્ર', 'ಕೇಂದ್ರ', 'केंद्र', 'కేంద్రం'] : ['ત્રિકોણ', 'ತ್ರಿಕೋಣ', 'त्रिकोण', 'త్రికోణం'])[i];
  const difficult = ['દુઃસ્થાન', 'ದುಃಸ್ಥಾನ', 'दुःस्थान', 'దుఃస్థానం'][i];
  const lord = (h: number, g: Graha) => house(h) + ['નો સ્વામી ', 'ದ ಅಧಿಪತಿ ', 'ाचा स्वामी ', ' అధిపతి '][i] + planet(g);
  const period = (g: Graha, major: boolean) => periodName(lang, g) + ' ' + (major
    ? ['મહાદશા', 'ಮಹಾದಶೆ', 'महादशा', 'మహాదశ'] : ['અંતર્દશા', 'ಅಂತರ್ದಶೆ', 'अंतर्दशा', 'అంతర్దశ'])[i];

  function intro() {
    const { strength, supportGroups: yes, resistGroups: no } = answer;
    if (!strength) return;
    const word = regionalLabel(lang, STRENGTH_LABEL_HI[strength], STRENGTH_LABEL_EN[strength]);
    return [
      `${word} સંકેત — ${yes} સ્વતંત્ર ${yes === 1 ? 'પરિબળ' : 'પરિબળો'} એક દિશામાં${no ? ', ' + no + ' વિરુદ્ધ દિશામાં' : ''}. નીચે દરેક સંકેતનો આધાર આપ્યો છે.`,
      `${word} ಸೂಚನೆ — ಒಂದೇ ದಿಕ್ಕಿನಲ್ಲಿ ${yes} ಸ್ವತಂತ್ರ ${yes === 1 ? 'ಅಂಶ' : 'ಅಂಶಗಳು'}${no ? ', ವಿರುದ್ಧ ದಿಕ್ಕಿನಲ್ಲಿ ' + no : ''}. ಪ್ರತಿಯೊಂದು ಸೂಚನೆಯ ಆಧಾರ ಕೆಳಗಿದೆ.`,
      `${word} संकेत — ${yes} स्वतंत्र घटक एकाच दिशेने${no ? ', ' + no + ' विरुद्ध दिशेने' : ''}. प्रत्येक संकेताचा आधार खाली दिला आहे.`,
      `${word} సూచన — ఒకే దిశలో ${yes} స్వతంత్ర ${yes === 1 ? 'అంశం' : 'అంశాలు'}${no ? ', వ్యతిరేక దిశలో ' + no : ''}. ప్రతి సూచనకు ఆధారం కింద ఉంది.`,
    ][i];
  }

  function factor(f: PrashnaFactor) {
    const [first, second] = f.basis;
    if (first.kind === 'bhava' && second?.kind === 'lord') {
      const from = first.house;
      const to = second.inHouse;
      const name = lord(from, second.graha);
      const at = house(to);
      if (f.id.endsWith('-own-bhava')) return [
        `${name} પોતાના જ ભાવમાં છે (${topic(from)}). પરંપરા મુજબ આ બાબતને પોતાનું આગવું બળ મળે છે.`,
        `${name} ತನ್ನದೇ ಭಾವದಲ್ಲಿದ್ದಾನೆ (${topic(from)}). ಪರಂಪರೆಯ ಪ್ರಕಾರ ಈ ವಿಷಯ ತನ್ನದೇ ಬಲದಿಂದ ನಿಲ್ಲುತ್ತದೆ.`,
        `${name} स्वतःच्या भावात आहे (${topic(from)}). परंपरेनुसार हा विषय स्वतःच्या बळावर उभा राहतो.`,
        `${name} తన సొంత భావంలో ఉన్నాడు (${topic(from)}). సంప్రదాయం ప్రకారం ఈ అంశం తన సొంత బలంపై నిలబడుతుంది.`,
      ][i];
      if (f.id.endsWith('-strong')) return [
        `${name} ${at}માં (${which(to)}) છે. પરંપરા મુજબ વિષયને સ્થિર ટેકો મળે છે.`,
        `${name} ${at}ದಲ್ಲಿದ್ದಾನೆ (${which(to)}). ಪರಂಪರೆಯ ಪ್ರಕಾರ ವಿಷಯಕ್ಕೆ ಸ್ಥಿರ ಬೆಂಬಲವಿದೆ.`,
        `${name} ${at}ात (${which(to)}) आहे. परंपरेनुसार विषयाला स्थिर पाठबळ मिळते.`,
        `${name} ${at}లో (${which(to)}) ఉన్నాడు. సంప్రదాయం ప్రకారం ఈ అంశానికి స్థిరమైన తోడ్పాటు ఉంది.`,
      ][i];
      if (f.id.endsWith('-dusthana')) return [
        `${name} ${at}માં (${difficult}) છે. પરંપરા મુજબ આ વિષયમાં સમય અને પ્રયત્ન પછી પ્રગતિ થાય છે.`,
        `${name} ${at}ದಲ್ಲಿದ್ದಾನೆ (${difficult}). ಪರಂಪರೆಯ ಪ್ರಕಾರ ಈ ವಿಷಯದಲ್ಲಿ ಪ್ರಗತಿಗೆ ಸಮಯ ಮತ್ತು ಪ್ರಯತ್ನ ಬೇಕು.`,
        `${name} ${at}ात (${difficult}) आहे. परंपरेनुसार हा विषय उशिरा व प्रयत्नाने उलगडतो.`,
        `${name} ${at}లో (${difficult}) ఉన్నాడు. సంప్రదాయం ప్రకారం ఈ అంశంలో ఆలస్యంగా, కృషితో పురోగతి ఉంటుంది.`,
      ][i];
      if (f.id.endsWith('-labha')) return [
        `${name} અગિયારમા એટલે કે લાભભાવમાં છે. પરંપરા મુજબ વિષયથી લાભનો સંકેત છે.`,
        `${name} ಹನ್ನೊಂದನೆಯ ಲಾಭಭಾವದಲ್ಲಿದ್ದಾನೆ. ಪರಂಪರೆಯ ಪ್ರಕಾರ ಈ ವಿಷಯದಿಂದ ಲಾಭದ ಸೂಚನೆ ಇದೆ.`,
        `${name} अकराव्या म्हणजेच लाभभावात आहे. परंपरेनुसार या विषयातून लाभाचा संकेत आहे.`,
        `${name} పదకొండో భావమైన లాభస్థానంలో ఉన్నాడు. సంప్రదాయం ప్రకారం ఈ అంశం ద్వారా లాభం కలిగే సూచన ఉంది.`,
      ][i];
      if (f.id.endsWith('-neutral')) return [
        `${name} ${at}માં છે. આ વિષય સાથે જોડાયેલી બાબતો — ${topic(to)}.`,
        `${name} ${at}ದಲ್ಲಿದ್ದಾನೆ. ಈ ವಿಷಯಕ್ಕೆ ಸಂಬಂಧಿಸಿದ ಅಂಶಗಳು — ${topic(to)}.`,
        `${name} ${at}ात आहे. या विषयाशी संबंधित बाबी — ${topic(to)}.`,
        `${name} ${at}లో ఉన్నాడు. ఈ అంశంతో సంబంధం ఉన్నవి — ${topic(to)}.`,
      ][i];
    }
    if (first.kind === 'bhava' && second?.kind === 'graha') {
      const g = planet(second.graha);
      const h = house(first.house);
      if (f.id.endsWith('-karaka')) return [
        `આ વિષયનો કારક ${g} ${h}માં જ છે. પરંપરા મુજબ રુચિ અને ક્ષમતા એક જ દિશામાં છે.`,
        `ಈ ವಿಷಯದ ಕಾರಕ ${g} ${h}ದಲ್ಲೇ ಇದ್ದಾನೆ. ಪರಂಪರೆಯ ಪ್ರಕಾರ ಆಸಕ್ತಿ ಮತ್ತು ಸಾಮರ್ಥ್ಯ ಒಂದೇ ದಿಕ್ಕಿನಲ್ಲಿವೆ.`,
        `या विषयाचा कारक ${g} ${h}ातच आहे. परंपरेनुसार आवड आणि क्षमता एकाच दिशेने आहेत.`,
        `ఈ అంశానికి కారకుడైన ${g} ${h}లోనే ఉన్నాడు. సంప్రదాయం ప్రకారం ఆసక్తి, సామర్థ్యం ఒకే దిశలో ఉన్నాయి.`,
      ][i];
      return (f.polarity === 'support' ? [
        `${g} ${h}માં છે. પરંપરા મુજબ સૌમ્ય ગ્રહ આ ભાવ સાથે જોડાયેલી બાબતોને સરળ બનાવે છે.`,
        `${g} ${h}ದಲ್ಲಿದ್ದಾನೆ. ಪರಂಪರೆಯ ಪ್ರಕಾರ ಸೌಮ್ಯ ಗ್ರಹ ಈ ಭಾವದ ವಿಷಯಗಳನ್ನು ಸುಗಮಗೊಳಿಸುತ್ತಾನೆ.`,
        `${g} ${h}ात आहे. परंपरेनुसार सौम्य ग्रह या भावातील गोष्टी सुकर करतो.`,
        `${g} ${h}లో ఉన్నాడు. సంప్రదాయం ప్రకారం సౌమ్య గ్రహం ఈ భావంలోని విషయాలను సులభతరం చేస్తాడు.`,
      ] : [
        `${g} ${h}માં છે. પરંપરા મુજબ આ ભાવમાં શિસ્ત અને પ્રયત્ન જોઈએ. વાત ગતિની છે, ક્ષમતાની નહીં.`,
        `${g} ${h}ದಲ್ಲಿದ್ದಾನೆ. ಪರಂಪರೆಯ ಪ್ರಕಾರ ಈ ಭಾವದಲ್ಲಿ ಶಿಸ್ತು ಮತ್ತು ಪ್ರಯತ್ನ ಬೇಕು. ಇದು ಗತಿಯ ವಿಷಯ, ಸಾಮರ್ಥ್ಯದ ಬಗ್ಗೆ ಅಲ್ಲ.`,
        `${g} ${h}ात आहे. परंपरेनुसार या भावात शिस्त आणि प्रयत्न लागतात. हा वेगाचा मुद्दा आहे, क्षमतेचा नाही.`,
        `${g} ${h}లో ఉన్నాడు. సంప్రదాయం ప్రకారం ఈ భావంలో క్రమశిక్షణ, కృషి అవసరం. ఇది గమనానికి సంబంధించినది, సామర్థ్యానికి కాదు.`,
      ])[i];
    }
    if (first.kind === 'graha') {
      const g = planet(first.graha);
      const h = house(first.house);
      if (f.id.endsWith('-retro')) return [
        `${g} વક્રી છે. પરંપરા મુજબ આ બાબતમાં પ્રગતિ હંમેશાં એકસરખી થતી નથી અને એના પર વારંવાર વિચાર કરવો પડે છે.`,
        `${g} ವಕ್ರಗತಿಯಲ್ಲಿದ್ದಾನೆ. ಪರಂಪರೆಯ ಪ್ರಕಾರ ಗತಿ ಸಮವಾಗಿರುವುದಿಲ್ಲ. ವಿಷಯಕ್ಕೆ ಮತ್ತೆ ಮತ್ತೆ ಮರಳಬೇಕಾಗುತ್ತದೆ.`,
        `${g} वक्री आहे. परंपरेनुसार या बाबतीत प्रगतीचा वेग बदलत राहतो आणि या विषयाकडे पुन्हा पुन्हा वळावे लागते.`,
        `${g} వక్రగతిలో ఉన్నాడు. సంప్రదాయం ప్రకారం గమనం ఒకేలా ఉండదు. విషయాన్ని మళ్లీ మళ్లీ పరిశీలించాల్సి వస్తుంది.`,
      ][i];
      if (f.id.endsWith('-strong')) return [
        `કારક ${g} ${h}માં (${which(first.house)}) છે. કારક બળવાન છે.`,
        `ಕಾರಕ ${g} ${h}ದಲ್ಲಿದ್ದಾನೆ (${which(first.house)}). ಕಾರಕ ಬಲಶಾಲಿ.`,
        `कारक ${g} ${h}ात (${which(first.house)}) आहे. कारक बलवान आहे.`,
        `కారకుడైన ${g} ${h}లో (${which(first.house)}) ఉన్నాడు. కారకుడు బలంగా ఉన్నాడు.`,
      ][i];
      if (f.id.endsWith('-dusthana')) return [
        `કારક ${g} ${h}માં (${difficult}) છે. કારકને ઓછો ટેકો મળે છે.`,
        `ಕಾರಕ ${g} ${h}ದಲ್ಲಿದ್ದಾನೆ (${difficult}). ಕಾರಕನಿಗೆ ಬೆಂಬಲ ಕಡಿಮೆ.`,
        `कारक ${g} ${h}ात (${difficult}) आहे. कारकाला कमी पाठबळ मिळते.`,
        `కారకుడైన ${g} ${h}లో (${difficult}) ఉన్నాడు. కారకుడికి తోడ్పాటు తక్కువ.`,
      ][i];
      if (!f.id.endsWith('-dignity') || first.dignity === 'neutral') return;
      const low = first.dignity === 'debilitated';
      const state = {
        exalted: ['ઉચ્ચ', 'ಉಚ್ಚ', 'उच्च', 'ఉచ్చ'], own: ['સ્વરાશિ', 'ಸ್ವರಾಶಿ', 'स्वराशी', 'స్వరాశి'],
        debilitated: ['નીચ', 'ನೀಚ', 'नीच', 'నీచ'],
      }[first.dignity][i];
      if (f.id.startsWith('karaka-')) return (low ? [
        `કારક ${g} નીચ રાશિમાં છે. આ વિષયમાં અસંતોષ કે ખચકાટ હોઈ શકે છે. કોઈની સાથે વાત કરીને નિર્ણય લો.`,
        `ಕಾರಕ ${g} ನೀಚ ಸ್ಥಾನದಲ್ಲಿದ್ದಾನೆ. ಈ ವಿಷಯದಲ್ಲಿ ಅತೃಪ್ತಿ ಅಥವಾ ಹಿಂಜರಿಕೆ ಇರಬಹುದು. ಯಾರೊಂದಿಗಾದರೂ ಮಾತನಾಡಿ ನಿರ್ಧರಿಸಿ.`,
        `कारक ${g} नीच राशीत आहे. या विषयात असमाधान किंवा संकोच जाणवू शकतो. कोणाशी तरी बोलून निर्णय घ्या.`,
        `కారకుడైన ${g} నీచస్థితిలో ఉన్నాడు. ఈ విషయంలో అసంతృప్తి లేదా సంకోచం ఉండవచ్చు. ఎవరితోనైనా మాట్లాడి నిర్ణయం తీసుకోండి.`,
      ] : [
        `કારક ${g}ની સ્થિતિ — ${state}. આ કારકનું પોતાનું બળ છે.`,
        `ಕಾರಕ ${g} ಗ್ರಹದ ಸ್ಥಿತಿ — ${state}. ಇದು ಕಾರಕನ ಸ್ವಂತ ಬಲ.`,
        `कारक ${g} या ग्रहाची स्थिती — ${state}. हे कारकाचे स्वतःचे बळ आहे.`,
        `కారకుడైన ${g} స్థితి — ${state}. ఇది కారకుడి సొంత బలం.`,
      ])[i];
      const sign = RASHI_NAMES_EN.findIndex((s, n) => f.textEn.includes('(' + s + ')')
        && f.textHi.includes('(' + RASHI_NAMES_HI[n] + ')'));
      if (sign < 0) return;
      return g + ' · ' + state + ' (' + regionalSign(lang, sign) + ') — ' + (low ? [
        'અહીં ભાવના સ્વામીએ વધુ પ્રયત્ન કરવો પડે છે.', 'ಇಲ್ಲಿ ಭಾವಾಧಿಪತಿಗೆ ಹೆಚ್ಚು ಪ್ರಯತ್ನ ಬೇಕು.',
        'येथे भावाच्या स्वामीला अधिक प्रयत्न लागतात.', 'ఇక్కడ భావాధిపతికి మరింత కృషి అవసరం.',
      ] : [
        'ભાવના સ્વામીનું બળ આ વિષયને મળે છે.', 'ಭಾವಾಧಿಪತಿಯ ಬಲ ಈ ವಿಷಯಕ್ಕೆ ಸಿಗುತ್ತದೆ.',
        'भावाच्या स्वामीचे बळ या विषयाला मिळते.', 'భావాధిపతి బలం ఈ అంశానికి అందుతుంది.',
      ])[i];
    }
    if (first.kind === 'dasha') {
      const p = period(first.lord, first.level === 'maha');
      return [
        `હાલની ${p} આ વિષયના ભાવો સાથે જોડાયેલી છે. આ સંબંધ છે, અનુકૂળતાનું તારણ નથી.`,
        `ಈಗ ನಡೆಯುತ್ತಿರುವ ${p} ಈ ವಿಷಯದ ಭಾವಗಳಿಗೆ ಸಂಬಂಧಿಸಿದೆ. ಇದರಿಂದ ಅನುಕೂಲಕರವೆಂದು ತೀರ್ಮಾನಿಸಲಾಗದು.`,
        `सध्याची ${p} या विषयाच्या भावांशी जोडलेली आहे. हा संबंध आहे, अनुकूलतेचा निष्कर्ष नाही.`,
        `ప్రస్తుత ${p} ఈ అంశపు భావాలకు సంబంధించినది. సంబంధం ఉందని మాత్రమే అర్థం, అనుకూలమని కాదు.`,
      ][i];
    }
    if (first.kind === 'gochar' && first.fromLagnaHouse) {
      const g = planet(first.graha);
      const h = house(first.fromLagnaHouse);
      return [`${g} અત્યારે ${h}માંથી ગોચર કરે છે.`, `${g} ಈಗ ${h}ದಲ್ಲಿ ಸಂಚರಿಸುತ್ತಿದ್ದಾನೆ.`,
        `${g} सध्या ${h}ातून भ्रमण करत आहे.`, `${g} ప్రస్తుతం ${h}లో సంచరిస్తున్నాడు.`][i];
    }
  }

  function windowText(w: PrashnaWindow) {
    const [first, second] = w.basis;
    if (first.kind === 'gochar' && first.fromLagnaHouse) {
      const g = planet(first.graha);
      const h = regionalInBhava(lang, first.fromLagnaHouse, topic(first.fromLagnaHouse)!);
      const [, last] = w.labelEn.split(' → ');
      const end = last && dateLabel(lang, last);
      const until = end ? ' ' + end + [' સુધી', 'ರವರೆಗೆ', ' पर्यंत', ' వరకు'][i] : '';
      return [`${g}નું ગોચર ${h}${until}`, `${g} ಗ್ರಹದ ಗೋಚಾರ ${h}${until}`,
        `${g} या ग्रहाचे भ्रमण ${h}${until}`, `${g} గోచారం ${h}${until}`][i] + ' — ' + (first.graha === 'jupiter' ? [
        'આ વિષય સાથે જોડાયેલા ગોચરને બીજા સંકેતો સાથે જુઓ.', 'ಈ ವಿಷಯಕ್ಕೆ ಸಂಬಂಧಿಸಿದ ಗೋಚಾರವನ್ನು ಇತರ ಸೂಚನೆಗಳೊಂದಿಗೆ ಗಮನಿಸಿ.',
        'या विषयाशी संबंधित भ्रमण इतर संकेतांसोबत पाहा.', 'ఈ అంశానికి సంబంధించిన గోచారాన్ని ఇతర సూచనలతో కలిపి చూడండి.',
      ] : [
        'પરંપરા મુજબ આ સમયગાળામાં ધીમે ધીમે, આયોજનપૂર્વક અને ધીરજથી આગળ વધવું પડે છે.',
        'ಪರಂಪರೆಯ ಪ್ರಕಾರ ಇದು ನಿಧಾನವಾಗಿ, ಕ್ರಮಬದ್ಧವಾಗಿ ಸಾಗುವ, ತಾಳ್ಮೆ ಬೇಡುವ ಅವಧಿ.',
        'परंपरेनुसार हा काळ संथ, शिस्तबद्ध आणि संयमाची गरज असलेला आहे.',
        'సంప్రదాయం ప్రకారం ఇది నెమ్మదిగా, పద్ధతిగా సాగే కాలం. ఓపిక అవసరం.',
      ])[i];
    }
    if (first.kind !== 'dasha') return;
    let label = period(first.lord, first.level === 'maha');
    if (first.level === 'antar') {
      const major = GRAHA_ORDER.find(g => w.textHi.includes('(' + GRAHA_NAMES_HI[g] + ' महादशा में)')
        && w.textEn.includes('(within the ' + GRAHA_NAMES_EN[g] + ' Mahadasha)'));
      if (!major) return;
      label += ' (' + period(major, true) + ['માં', 'ಯಲ್ಲಿ', ' काळात', 'లో'][i] + ')';
    }
    const touched = second?.kind === 'lord' ? second.ofHouse : second?.kind === 'graha' ? second.house : null;
    const g = planet(first.lord);
    const start = label + ' — ';
    if (touched) {
      const h = house(touched);
      const theme = topic(touched);
      return start + [
        `${g} તમારી કુંડળીના ${h} (${theme}) સાથે જોડાયેલો છે. આ સમયગાળો આ વિષયને લગતો છે. એટલા પરથી જ સમય અનુકૂળ છે એવું કહી શકાય નહીં.`,
        `${g} ನಿಮ್ಮ ಜಾತಕದ ${h}ಕ್ಕೆ (${theme}) ಸಂಬಂಧಿಸಿದ್ದಾನೆ. ಈ ಅವಧಿಗೂ ಈ ವಿಷಯಕ್ಕೂ ಸಂಬಂಧವಿದೆ. ಅಷ್ಟರಿಂದಲೇ ಇದು ಅನುಕೂಲಕರ ಸಮಯವೆಂದು ಹೇಳಲಾಗದು.`,
        `${g} तुमच्या कुंडलीतील ${h}ाशी (${theme}) जोडलेला आहे. या कालखंडाचा विषयाशी संबंध आहे, पण तेवढ्यावरून तो अनुकूल आहे असे ठरत नाही.`,
        `${g} మీ జాతకంలోని ${h}తో (${theme}) సంబంధం కలిగి ఉన్నాడు. ఈ కాలం ఈ అంశానికి సంబంధించినదే కానీ అంత మాత్రాన ఇది అనుకూల సమయమని నిర్ధారించలేం.`,
      ][i];
    }
    if (w.relevant) return start + [
      'આ વિષયના કારકનો પોતાનો સમયગાળો છે. એથી સમય અનુકૂળ છે એવું આપોઆપ નક્કી થતું નથી.',
      'ಈ ವಿಷಯದ ಕಾರಕನದೇ ಅವಧಿ. ಇದರಿಂದಲೇ ಅನುಕೂಲಕರವೆಂದು ತೀರ್ಮಾನಿಸಲಾಗದು.',
      'हा या विषयाच्या कारकाचा स्वतःचा काळ आहे. त्यामुळे तो अनुकूल ठरतोच असे नाही.',
      'ఈ అంశపు కారకుడి సొంత కాలం. అంత మాత్రాన అనుకూలమని చెప్పలేం.',
    ][i];
    const words = regionalLabel(lang, DASHA_LORD_KEYWORDS_HI[first.lord], DASHA_LORD_KEYWORDS_EN[first.lord]);
    return start + [
      `આ ભાવો સાથે સીધો સંબંધ નથી. પૃષ્ઠભૂમિમાં ${words} છે. આ વિષયના સમય વિશે તારણ માટે આધાર મર્યાદિત છે.`,
      `ಈ ಭಾವಗಳಿಗೆ ನೇರ ಸಂಬಂಧವಿಲ್ಲ. ಹಿನ್ನೆಲೆಯ ಅಂಶಗಳು — ${words}. ಈ ವಿಷಯದ ಸಮಯ ನಿರ್ಧರಿಸಲು ಆಧಾರ ಸೀಮಿತವಾಗಿದೆ.`,
      `या भावांशी थेट संबंध नाही. पार्श्वभूमीला ${words} हे विषय आहेत. वेळेबद्दल निष्कर्ष काढण्यास मर्यादित आधार आहे.`,
      `ఈ భావాలతో నేరుగా సంబంధం లేదు. నేపథ్య అంశాలు — ${words}. ఈ అంశానికి సమయాన్ని నిర్ణయించడానికి ఆధారం పరిమితం.`,
    ][i];
  }
  return { intro, factor, windowText };
}
