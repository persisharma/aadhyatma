import type { Lang } from '@/data/gita/language';
import {
  DASHA_LORD_CHILD_HI, DASHA_LORD_CHILD_EN, DASHA_LORD_KEYWORDS_HI, DASHA_LORD_KEYWORDS_EN,
  DASHA_LORD_THEME_HI, DASHA_LORD_THEME_EN, type DashaReading,
} from '@/panchang/dashaReading';
import { DASHA_YEARS, HOUSE_THEME_HI, HOUSE_THEME_EN, type DashaLord, type KundaliChart, type getCurrentDasha } from '@/panchang/kundali';
import type { KundaliReportModel } from '@/panchang/kundaliReportModel';
import { ageBetween, ageLabelEn, ageYears, formatIstDateEn } from '@/panchang/reportFormat';
import { dateLabel, spanLabel } from './regionalDashaGuide';
import { periodName, regionalBhava, regionalGrahaName, regionalInBhava, regionalSign } from './regionalGrahaFacts';
import { contentByLang, meaningByLang } from './localize';

type Regional = Exclude<Lang, 'hi' | 'en'>;
const index = { gu: 0, kn: 1, mr: 2, te: 3 } as const;

// Questions for the parent. Leave the child's name intact, outside the
// question, so neither the verb nor a suffix presumes the child's gender.
const questions: Record<DashaLord, string[]> = {
  ketu: ["એકલા રમવામાં મન કેવી રીતે પરોવાય છે અને શાંત ક્ષણોમાં શેનાથી હૂંફ મળે છે?","ಒಂಟಿಯಾಗಿ ಆಡುವುದರಲ್ಲಿ ಮನಸ್ಸು ಹೇಗೆ ನೆಲೆಸುತ್ತದೆ ಮತ್ತು ನಿಶ್ಶಬ್ದ ಕ್ಷಣಗಳಲ್ಲಿ ಯಾವುದರಿಂದ ನೆಮ್ಮದಿ ಸಿಗುತ್ತದೆ?","एकट्याने खेळताना मन कसे रमते आणि शांत क्षणी कशाने दिलासा मिळतो?","ఒంటరిగా ఆడుకోవడంలో మనసు ఎలా లగ్నమవుతోంది? నిశ్శబ్ద క్షణాల్లో ఏది ప్రశాంతతను ఇస్తోంది?"],
  venus: ["રંગો, સંગીત, કોમળ સ્પર્શ અને લોકો સાથે કેવું જોડાણ થાય છે?","ಬಣ್ಣ, ಸಂಗೀತ, ಮೃದುವಾದ ಸ್ಪರ್ಶ ಮತ್ತು ಜನರೊಡನೆ ಎಷ್ಟು ಆತ್ಮೀಯತೆ ಬೆಳೆಯುತ್ತದೆ?","रंग, संगीत, हळुवार स्पर्श आणि माणसे यांच्याशी कशी जवळीक जुळते?","రంగులు, సంగీతం, మృదువైన స్పర్శ, మనుషులతో అనుబంధం ఎలా పెరుగుతోంది?"],
  sun: ["પોતાની પસંદ કેવી રીતે વ્યક્ત થાય છે અને ક્યાં આગળ આવીને કંઈક કરી બતાવવું ગમે છે?","ಸ್ವಂತ ಇಷ್ಟ ಹೇಗೆ ವ್ಯಕ್ತವಾಗುತ್ತದೆ ಮತ್ತು ಎಲ್ಲಿ ಮುಂದೆ ಬಂದು ಏನನ್ನಾದರೂ ಮಾಡಿ ತೋರಿಸಲು ಇಷ್ಟವಾಗುತ್ತದೆ?","स्वतःची पसंती कशी व्यक्त होते आणि कुठे पुढे येऊन काही करून दाखवायला आवडते?","ఇష్టాలు ఎలా వ్యక్తమవుతున్నాయి? ఎక్కడ ముందుకొచ్చి ఏదైనా చేసి చూపించడం ఇష్టంగా ఉంది?"],
  moon: ["ઊંઘ, ભૂખ, આરામ અને મનોભાવમાં ફેરફારની લય કેવી છે? કોની પાસે સૌથી વધુ શાંતિ મળે છે?","ನಿದ್ರೆ, ಹಸಿವು, ವಿಶ್ರಾಂತಿ ಮತ್ತು ಮನಸ್ಥಿತಿಯ ಬದಲಾವಣೆಗಳ ಲಯ ಹೇಗಿದೆ? ಯಾರ ಬಳಿ ಹೆಚ್ಚು ನೆಮ್ಮದಿ ಸಿಗುತ್ತದೆ?","झोप, भूक, आराम आणि मनःस्थितीतील बदलांची लय कशी आहे? कोणाजवळ सर्वांत लवकर शांत वाटते?","నిద్ర, ఆకలి, విశ్రాంతి, మానసిక స్థితిలో మార్పుల లయ ఎలా ఉంది? ఎవరి దగ్గర ఎక్కువ ప్రశాంతత లభిస్తోంది?"],
  mars: ["દોડવું, ચઢવું, શારીરિક રમતો રમવી અને પોતાની વાત પર મક્કમ રહેવું કેવું લાગે છે?","ಓಡುವುದು, ಹತ್ತುವುದು, ದೈಹಿಕ ಆಟಗಳು ಮತ್ತು ತನ್ನ ಮಾತಿಗೆ ಬದ್ಧವಾಗಿರುವುದು ಹೇಗೆ ಅನಿಸುತ್ತದೆ?","धावणे, चढणे, मैदानी खेळ आणि स्वतःच्या मतावर ठाम राहणे कसे वाटते?","పరుగెత్తడం, పైకి ఎక్కడం, ఒళ్లు కదిలేలా ఆటలు ఆడటం, తన మాటపై నిలబడటం పట్ల ఆసక్తి ఎలా ఉంది?"],
  rahu: ["નવા ચહેરા, સ્થળો અને વસ્તુઓ જોઈને કેવી પ્રતિક્રિયા થાય છે — ઉત્સુકતા કે સાવચેતી?","ಹೊಸ ಮುಖಗಳು, ಸ್ಥಳಗಳು ಮತ್ತು ವಸ್ತುಗಳಿಗೆ ಯಾವ ಪ್ರತಿಕ್ರಿಯೆ ಕಾಣುತ್ತದೆ — ಉತ್ಸಾಹವೇ ಅಥವಾ ಎಚ್ಚರಿಕೆಯೇ?","नवे चेहरे, जागा आणि वस्तू पाहिल्यावर कशी प्रतिक्रिया दिसते — उत्सुकता की सावधपणा?","కొత్త ముఖాలు, ప్రదేశాలు, వస్తువుల పట్ల స్పందన ఎలా ఉంది — ఉత్సాహమా, జాగ్రత్తా?"],
  jupiter: ["વાર્તાઓ, વડીલો અને ઘરના રીતરિવાજોમાં કેવો રસ પડે છે?","ಕಥೆಗಳು, ಹಿರಿಯರು ಮತ್ತು ಮನೆಯ ಆಚರಣೆಗಳಲ್ಲಿ ಎಷ್ಟು ಆಸಕ್ತಿ ಕಾಣುತ್ತದೆ?","गोष्टी, वडीलधारी माणसे आणि घरच्या चालीरीती यांत किती रस दिसतो?","కథలు, పెద్దలు, ఇంటి ఆచారాలపై ఎలాంటి ఆసక్తి కనిపిస్తోంది?"],
  saturn: ["દિનચર્યા, પુનરાવર્તન અને ધીરે ધીરે શીખવામાં કેટલી સહજતા છે?","ದಿನಚರಿ, ಪುನರಾವರ್ತನೆ ಮತ್ತು ನಿಧಾನವಾಗಿ ಕಲಿಯುವುದು ಎಷ್ಟು ಸಹಜವೆನಿಸುತ್ತದೆ?","दिनक्रम, पुनरावृत्ती आणि हळूहळू शिकणे किती सहज जमते?","దినచర్య, పదేపదే చేయడం, నెమ్మదిగా నేర్చుకోవడం ఎంత సహజంగా అనిపిస్తున్నాయి?"],
  mercury: ["અવાજો, શબ્દો, ચિત્રપુસ્તકો, નકલ કરવાની અને શોધખોળની રમતો પ્રત્યે કેવો પ્રતિસાદ મળે છે?","ಧ್ವನಿಗಳು, ಪದಗಳು, ಚಿತ್ರಪುಸ್ತಕಗಳು, ಅನುಕರಣೆ ಮತ್ತು ಅನ್ವೇಷಣೆಯ ಆಟಗಳಿಗೆ ಯಾವ ರೀತಿಯ ಪ್ರತಿಕ್ರಿಯೆ ಕಾಣುತ್ತದೆ?","आवाज, शब्द, चित्रांची पुस्तके, नक्कल आणि शोध घेण्याचे खेळ यांना कसा प्रतिसाद मिळतो?","శబ్దాలు, పదాలు, బొమ్మల పుస్తకాలు, అనుకరణ, అన్వేషణతో కూడిన ఆటలకు స్పందన ఎలా ఉంది?"],
};

export function regionalPeriods(lang: Regional, chart: KundaliChart) {
  const i = index[lang];
  const label = (hi: string, en: string) => contentByLang(lang, hi, en);
  const graha = (lord: DashaLord) => regionalGrahaName(lang, lord);
  const maha = (lord: DashaLord) => periodName(lang, lord) + ' ' + label('महादशा', 'Mahadasha');
  const antar = (lord: DashaLord) => periodName(lang, lord) + ' ' + label('अन्तर्दशा', 'Antardasha');
  const keywords = (lord: DashaLord) => label(DASHA_LORD_KEYWORDS_HI[lord], DASHA_LORD_KEYWORDS_EN[lord]);
  const theme = (lord: DashaLord) => meaningByLang(lang, DASHA_LORD_THEME_HI[lord], DASHA_LORD_THEME_EN[lord]);
  const topic = (house: number) => label(HOUSE_THEME_HI[house - 1], HOUSE_THEME_EN[house - 1]);
  const seat = (house: number) => regionalInBhava(lang, house, topic(house));
  const date = (d: Date) => dateLabel(lang, formatIstDateEn(d));
  const span = (s: string) => spanLabel(lang, s);
  const range = (p: { start: Date; end: Date }) => date(p.start) + ' → ' + date(p.end);
  const title = (a: DashaLord, b?: DashaLord | null) => maha(a) + (b ? ' · ' + antar(b) : '');
  const position = (lord: DashaLord) => chart.grahas.find(g => g.graha === lord);
  function reading(r: DashaReading) {
    const name = graha(r.mahaLord);
    const sign = regionalSign(lang, r.natalRashiIndex);
    const home = seat(r.natalHouse);
    const placement = [
      `તમારી કુંડળીમાં ${name} ${sign} રાશિમાં, ${home} છે. પરંપરા મુજબ આ સમયગાળાના વિષયો આ સ્થાનને આધારે સમજાય છે.`,
      `ನಿಮ್ಮ ಜಾತಕದಲ್ಲಿ ${name} ${sign} ರಾಶಿಯಲ್ಲಿ, ${home} ಇದ್ದಾನೆ. ಈ ಸ್ಥಾನವನ್ನು ಆಧರಿಸಿ ಈ ಅವಧಿಯ ವಿಷಯಗಳನ್ನು ಅರ್ಥೈಸುವುದು ಪರಂಪರೆ.`,
      `तुमच्या कुंडलीत ${name} ${sign} राशीत, ${home} आहे. परंपरेनुसार या स्थानावरून या काळातील विषयांचा विचार करतात.`,
      `మీ జాతకంలో ${name} ${sign} రాశిలో, ${home} ఉన్నాడు. సంప్రదాయంలో ఈ స్థానాన్ని బట్టి ఈ కాలానికి సంబంధించిన అంశాలను అర్థం చేసుకుంటారు.`,
    ][i];
    let sub = '';
    if (r.antarLord) {
      const at = position(r.antarLord);
      const birth = at ? ' (' + ['જન્મ સમયે ', 'ಹುಟ್ಟಿದಾಗ ', 'जन्मावेळी ', 'పుట్టినప్పుడు '][i] + regionalBhava(lang, at.house) + ', ' + topic(at.house) + ')' : '';
      const part = antar(r.antarLord) + birth;
      sub = [
        `અત્યારે ${part} ચાલી રહી છે. મહાદશાનો મૂળ સ્વર જળવાય છે અને અંતર્દશા પોતાનો રંગ ઉમેરે છે.`,
        `ಈಗ ${part} ನಡೆಯುತ್ತಿದೆ. ಮಹಾದಶೆಯ ಮೂಲ ಸ್ವರ ಉಳಿಯುತ್ತದೆ ಮತ್ತು ಅಂತರ್ದಶೆ ತನ್ನದೇ ಛಾಯೆ ಸೇರಿಸುತ್ತದೆ.`,
        `सध्या ${part} चालू आहे. महादशेचा मूळ प्रभाव कायम राहतो आणि त्यात अंतर्दशेची छटा मिसळते.`,
        `ప్రస్తుతం ${part} నడుస్తోంది. మహాదశ ప్రధాన స్వరం అలాగే ఉంటుంది. అంతర్దశ తనదైన ఛాయను జోడిస్తుంది.`,
      ][i];
    }
    const heading = title(r.mahaLord, r.antarLord);
    return { heading, placement, sub, spoken: [heading, theme(r.mahaLord), placement, sub].filter(Boolean).join('\n') };
  }

  function reportBody(report: KundaliReportModel, current: ReturnType<typeof getCurrentDasha>) {
    const section = report.sections.find(s => s.id === 'vimshottari');
    if (!section) return [];
    const child = report.ageBand === 'child';
    const birth = chart.input.date;
    const observe = (lord: DashaLord) => [
      'આ ઉંમરે માતા-પિતા માત્ર આટલું ધ્યાનથી જુએ', 'ಈ ವಯಸ್ಸಿನಲ್ಲಿ ಪೋಷಕರು ಇಷ್ಟನ್ನು ಗಮನಿಸಿದರೆ ಸಾಕು',
      'या वयात पालकांनी एवढेच पाहावे', 'ఈ వయసులో తల్లిదండ్రులు ఇది గమనిస్తే చాలు',
    ][i] + ' — ' + (report.name ?? ['બાળક', 'ಮಗು', 'मूल', 'చిన్నారి'][i]) + ' · ' + questions[lord][i];
    const highlights = (lord: DashaLord) => {
      const traits = label(DASHA_LORD_CHILD_HI[lord].highlights, DASHA_LORD_CHILD_EN[lord].highlights);
      return [
        `પરંપરા મુજબ ${graha(lord)}ના પ્રભાવથી આ બાબતો વધુ સ્પષ્ટ દેખાય છે — ${traits}.`,
        `ಪರಂಪರೆಯ ಪ್ರಕಾರ ${graha(lord)} ಎತ್ತಿ ತೋರಿಸುವ ಅಂಶಗಳು — ${traits}.`,
        `परंपरेनुसार ${graha(lord)} या गोष्टी ठळक करतो — ${traits}.`,
        `సంప్రదాయం ప్రకారం ${graha(lord)} ప్రాధాన్యం ఇచ్చే అంశాలు — ${traits}.`,
      ][i] + ' ' + observe(lord);
    };
    const out: string[] = [];
    if (current?.antar && section.bodyHi.length === chart.vimshottari.length + 4) {
      const a = current.maha.lord;
      const b = current.antar.lord;
      const main = maha(a) + ' · ' + range(current.maha);
      const sub = antar(b) + ' · ' + range(current.antar);
      const within = ['તેની અંદર', 'ಅದರೊಳಗೆ', 'त्यातील', 'అందులో'][i];
      out.push(child
        ? `${main}. ${within} ${sub}. ${highlights(a)}`
        : `${main} — ${keywords(a)}. ${within} ${sub} — ${keywords(b)}.`);
      out.push(meaningByLang(lang, section.bodyHi[1], section.bodyEn[1]));
      if (a === b) {
        out.push([
          `${graha(b)}ની પોતાની જ અંતર્દશા છે. પરંપરા મુજબ આ ઉપકાળમાં મહાદશાનો સ્વર સૌથી પ્રબળ હોય છે.`,
          `ಇದು ${graha(b)} ಗ್ರಹದ ಸ್ವಂತ ಅಂತರ್ದಶೆ. ಪರಂಪರೆಯ ಪ್ರಕಾರ ಈ ಉಪಕಾಲದಲ್ಲಿ ಮಹಾದಶೆಯ ಸ್ವರ ಅತ್ಯಂತ ಪ್ರಬಲವಾಗಿರುತ್ತದೆ.`,
          `ही ${graha(b)} या ग्रहाची स्वतःचीच अंतर्दशा आहे. परंपरेनुसार या उपकाळात महादशेचा स्वर सर्वाधिक ठळक होतो.`,
          `ఇది ${periodName(lang, b)} మహాదశలో అదే గ్రహం అంతర్దశ. సంప్రదాయం ప్రకారం ఈ ఉపకాలంలో మహాదశ స్వరం అత్యంత బలంగా ఉంటుంది.`,
        ][i] + (child ? [' બાળકમાં આ બાબત માત્ર જોવાની છે. તેને કાયમી સ્વભાવ ન માનો.', ' ಮಗುವಿನಲ್ಲಿ ಇದನ್ನು ಗಮನಿಸಿದರೆ ಸಾಕು. ಸ್ವಭಾವ ನಿಶ್ಚಿತವೆಂದು ಭಾವಿಸಬೇಡಿ.',
          ' मुलाच्या बाबतीत याचे केवळ निरीक्षण करा. हा कायमचा स्वभाव समजू नका.', ' చిన్నారి విషయంలో దీన్ని గమనిస్తే చాలు. స్వభావం స్థిరపడిందని భావించకండి.'][i] : ''));
      } else {
        const house = position(b)!.house;
        const intro = [
          `આ કુંડળીમાં ${graha(b)} ${seat(house)} છે.`, `ಈ ಜಾತಕದಲ್ಲಿ ${graha(b)} ${seat(house)} ಇದ್ದಾನೆ.`,
          `या कुंडलीत ${graha(b)} ${seat(house)} आहे.`, `ఈ జాతకంలో ${graha(b)} ${seat(house)} ఉన్నాడు.`,
        ][i];
        out.push(intro + ' ' + (child ? [
          'આ ઉંમરે માત્ર ગ્રહના સ્થાનની નોંધ લીધી છે.', 'ಈ ವಯಸ್ಸಿನಲ್ಲಿ ಗ್ರಹದ ಸ್ಥಾನವನ್ನು ಮಾತ್ರ ದಾಖಲಿಸಲಾಗಿದೆ.',
          'या वयात फक्त ग्रहाच्या स्थानाची नोंद केली आहे.', 'ఈ వయసులో గ్రహస్థానాన్ని మాత్రమే నమోదు చేశాం.',
        ][i] + ' ' + antar(b) + ' · ' + observe(b) : [
          `પરંપરા મુજબ આ ઉપકાળના વિષયો આ ભાવને આધારે સમજાય છે. અત્યારે ${topic(house)} પર ${graha(b)}નો રંગ છે.`,
          `ಪರಂಪರೆಯ ಪ್ರಕಾರ ಈ ಉಪಕಾಲದ ವಿಷಯಗಳನ್ನು ಈ ಭಾವದ ಮೂಲಕ ಅರ್ಥೈಸುತ್ತಾರೆ. ಈಗ ${topic(house)} ಇವುಗಳ ಮೇಲೆ ${graha(b)} ಗ್ರಹದ ಛಾಯೆ ಇದೆ.`,
          `परंपरेनुसार या उपकाळातील विषयांचा विचार याच भावावरून करतात. सध्या ${topic(house)} यांवर ${graha(b)} या ग्रहाची छाप आहे.`,
          `సంప్రదాయంలో ఈ ఉపకాలంలోని అంశాలను ఈ భావం ద్వారా అర్థం చేసుకుంటారు. ప్రస్తుతం ${topic(house)} మీద ${periodName(lang, b)} గ్రహ ఛాయ ఉంది.`,
        ][i]));
      }
    }

    for (const period of chart.vimshottari) {
      const lord = period.lord;
      const running = current?.maha === period;
      const prefix = maha(lord) + (running ? [' (ચાલુ)', ' (ಈಗ)', ' (चालू)', ' (ప్రస్తుతం)'][i] : '') + ' · ';
      const shade = child
        ? running ? highlights(lord) : ['પરંપરા', 'ಪರಂಪರೆ', 'परंपरा', 'సంప్రదాయం'][i] + ' · ' + keywords(lord)
        : theme(lord);
      if (period.start <= birth && birth < period.end) {
        const age = span(ageLabelEn(ageBetween(birth, period.end)));
        const full = span(DASHA_YEARS[lord] + ' y');
        const end = date(period.end);
        const balance = [
          `જન્મ સમયે ચાલુ → ${end} (${age}ની ઉંમર સુધી) · જન્મ સમયે બાકી ${age}, પૂરી અવધિ ${full}`,
          `ಹುಟ್ಟಿದಾಗ ನಡೆಯುತ್ತಿತ್ತು → ${end} (${age} ವಯಸ್ಸಿನವರೆಗೆ) · ಹುಟ್ಟಿದಾಗ ಉಳಿದ ಅವಧಿ ${age}, ಪೂರ್ಣ ಅವಧಿ ${full}`,
          `जन्मावेळी चालू → ${end} (वय ${age} होईपर्यंत) · जन्मावेळी शिल्लक ${age}, पूर्ण कालावधी ${full}`,
          `పుట్టినప్పుడు నడుస్తున్న దశ → ${end} (${age} వయసు వరకు) · పుట్టినప్పుడు మిగిలిన కాలం ${age}, పూర్తి కాలం ${full}`,
        ][i];
        out.push(prefix + balance + ' — ' + shade);
      } else {
        const ages = ageYears(birth, period.start) + '–' + ageYears(birth, period.end);
        out.push(prefix + range(period) + ' (' + ['ઉંમર ', 'ವಯಸ್ಸು ', 'वय ', 'వయసు '][i] + ages + ') — ' + shade);
      }
    }
    out.push([
      'દશાક્રમ સમય વિશે વિચારવાની પરંપરાગત પદ્ધતિ છે. આ સમયગાળા પરથી અનુકૂળ સમયનો સંકેત મળે છે. કોઈ ઘટનાની તારીખ નક્કી થતી નથી.',
      'ದಶಾಕ್ರಮ ಕಾಲದ ಬಗ್ಗೆ ಚಿಂತಿಸುವ ಪಾರಂಪರಿಕ ವಿಧಾನ. ಅವಧಿಗಳು ಅನುಕೂಲಕರ ಸಮಯವನ್ನು ಸೂಚಿಸುತ್ತವೆ. ಅವು ಯಾವುದೇ ಘಟನೆಯ ದಿನಾಂಕವನ್ನು ಹೇಳುವುದಿಲ್ಲ.',
      'दशाक्रम ही काळाचा विचार करण्याची पारंपरिक पद्धत आहे. या कालखंडांवरून अनुकूल वेळेचा अंदाज येतो. कोणत्याही घटनेची तारीख ठरत नाही.',
      'దశాక్రమం కాలం గురించి ఆలోచించే సంప్రదాయ పద్ధతి. ఈ దశలు అనుకూలమైన సమయాన్ని సూచిస్తాయి. ఏ సంఘటన ఎప్పుడు జరుగుతుందో కచ్చితమైన తేదీని చెప్పవు.',
    ][i]);
    return out;
  }
  const openGuide = (lord: DashaLord) => maha(lord) + ' · ' + label('इसका अर्थ, क्या करें और क्यों', 'What it means, what to do, and why');
  return { date, span, title, maha, antar, graha, reading, reportBody, openGuide };
}
