import type { WeeklyDay } from '@/panchang/weeklyOutlook';
import type { GocharSnapshot, IngressEvent } from '@/panchang/gochar';
import type { Lang } from '@/data/gita/language';
import { GRAHA_NAMES_HI, GRAHA_NAMES_EN, GRAHA_ORDER, HOUSE_THEME_EN, HOUSE_THEME_HI, type Graha } from '@/panchang/kundali';
import { periodName, regionalBhava, regionalGrahaName, regionalSign } from './regionalGrahaFacts';
import { regionalLabel } from './regionalLabels';

type Regional = Exclude<Lang, 'hi' | 'en'>;
const index = { gu: 0, kn: 1, mr: 2, te: 3 } as const;

// Only the engine's complete, paired wording qualifies. Do not split a
// reader's input or store a rendered string back into the chart.
export function regionalRashifal(lang: Regional, hi: string, en: string) {
  const i = index[lang];
  const label = (h: string, e: string) => regionalLabel(lang, h, e);
  const planet = (g: Graha) => regionalGrahaName(lang, g);
  const theme = (h: number) => label(HOUSE_THEME_HI[h - 1], HOUSE_THEME_EN[h - 1]);
  const fromMoon = (n: number) => [`ચંદ્રથી ભાવ ${n}`, `ಚಂದ್ರನಿಂದ ಭಾವ ${n}`, `चंद्रापासून भाव ${n}`, `చంద్రుడి నుంచి భావం ${n}`][i];
  const fromLagna = (n: number) => [`લગ્નથી ભાવ ${n}`, `ಲಗ್ನದಿಂದ ಭಾವ ${n}`, `लग्नापासून भाव ${n}`, `లగ్నం నుంచి భావం ${n}`][i];

  // Sign-only guidance is also used on the public share card.
  if (/^(Give calm, orderly|Pause before rushing|Where could )/.test(en)) {
    for (let n = 0; n < HOUSE_THEME_HI.length; n++) {
      const h = HOUSE_THEME_HI[n];
      const e = HOUSE_THEME_EN[n];
      if (hi === `${h} में शांत, क्रमबद्ध प्रयास को स्थान दें।` && en === `Give calm, orderly attention to ${e}.`) {
        return [`${theme(n + 1)} માટે શાંતિથી, ક્રમબદ્ધ રીતે પ્રયત્ન કરો.`,
          `${theme(n + 1)} ಕುರಿತ ವಿಚಾರಗಳಿಗೆ ಶಾಂತವಾಗಿ, ಕ್ರಮಬದ್ಧವಾಗಿ ಗಮನ ಕೊಡಿ.`,
          `${theme(n + 1)} यांसाठी शांतपणे, क्रमाने प्रयत्न करा.`,
          `${theme(n + 1)} విషయంలో ప్రశాంతంగా, క్రమబద్ధంగా కృషి చేయండి.`][i];
      }
      if (hi === `${h} से जुड़े विषयों में जल्दबाज़ी या निश्चित निष्कर्ष से रुकें।` && en === `Pause before rushing or forcing certainty around ${e}.`) {
        return [`${theme(n + 1)} અંગે ઉતાવળ ન કરો. કોઈ પાકા તારણ પર પહોંચતાં પહેલાં થોભો.`,
          `${theme(n + 1)} ಕುರಿತಂತೆ ಅವಸರಪಡಬೇಡಿ. ತೀರ್ಮಾನಕ್ಕೆ ಬರುವ ಮೊದಲು ಸ್ವಲ್ಪ ತಾಳಿ.`,
          `${theme(n + 1)} यांबाबत घाई करू नका. ठाम निष्कर्ष काढण्याआधी थोडे थांबा.`,
          `${theme(n + 1)} విషయంలో తొందరపడకండి. ఓ నిర్ణయానికి వచ్చే ముందు కాస్త ఆగండి.`][i];
      }
      if (hi === `आज ${h} को किस प्रकार धैर्य चाहिए?` && en === `Where could ${e} benefit from patience today?`) {
        return [`આજે ${theme(n + 1)} અંગે ક્યાં ધીરજ રાખવાથી મદદ મળશે?`,
          `ಇಂದು ${theme(n + 1)} ಕುರಿತ ವಿಚಾರಗಳಲ್ಲಿ ಎಲ್ಲಿ ತಾಳ್ಮೆ ಬೇಕು?`,
          `आज ${theme(n + 1)} यांबाबत कुठे संयमाची गरज आहे?`,
          `ఈ రోజు ${theme(n + 1)} విషయంలో ఎక్కడ ఓర్పు అవసరం?`][i];
      }
    }
    return;
  }
  const summary = /^Today's Moon in house ([1-9]|1[0-2]) offers a reflection on /.exec(en);
  const focus = /^([A-Za-z]+) in house ([1-9]|1[0-2]) from the Moon sign adds the theme of /.exec(en);
  if (summary || focus) {
    const g = GRAHA_ORDER.find(key => GRAHA_NAMES_EN[key] === (focus?.[1] ?? 'Moon'));
    if (!g) return;
    const n = Number(summary?.[1] ?? focus?.[2]);
    const h = summary ? `आज चन्द्र का ${n} भाव ${HOUSE_THEME_HI[n - 1]} पर ध्यान का संदर्भ देता है। `
      : `${GRAHA_NAMES_HI[g]} का चन्द्र राशि से ${n} भाव ${HOUSE_THEME_HI[n - 1]} का संदर्भ जोड़ता है। `;
    const e = (summary ?? focus)![0] + HOUSE_THEME_EN[n - 1] + '. ';
    if (!hi.startsWith(h) || !en.startsWith(e)) return;
    const copy = label(hi.slice(h.length), en.slice(e.length));
    if (!copy) return;
    return (summary ? [
      `આજે ભાવ ${n}માં ચંદ્ર ${theme(n)} પર વિચારવાનું સૂચવે છે.`,
      `ಇಂದು ಭಾವ ${n}ರಲ್ಲಿರುವ ಚಂದ್ರ ${theme(n)} ಕುರಿತ ವಿಚಾರಗಳ ಬಗ್ಗೆ ಯೋಚಿಸಲು ಸೂಚಿಸುತ್ತಾನೆ.`,
      `आज भाव ${n} मधील चंद्र ${theme(n)} यांबद्दल विचार करण्यास सुचवतो.`,
      `ఈ రోజు భావం ${n}లో చంద్రుడు ${theme(n)} గురించి ఆలోచించమని సూచిస్తాడు.`,
    ][i] : [
      `${planet(g)} ચંદ્રરાશિથી ભાવ ${n}માં છે. તેથી ${theme(n)} પર પણ વિચાર કરો.`,
      `${planet(g)} ಚಂದ್ರರಾಶಿಯಿಂದ ಭಾವ ${n}ರಲ್ಲಿದ್ದಾನೆ. ಹೀಗಾಗಿ ${theme(n)} ಕುರಿತ ವಿಚಾರಗಳೂ ಇಲ್ಲಿ ಪ್ರಸ್ತುತ.`,
      `चंद्रराशीपासून भाव ${n} मध्ये ${planet(g)} असल्यामुळे ${theme(n)} यांचाही संदर्भ येतो.`,
      `చంద్రరాశి నుంచి భావం ${n}లో ${planet(g)} ఉన్నాడు. అందువల్ల ${theme(n)} కూడా ఇక్కడ ప్రస్తావనకు వస్తాయి.`,
    ][i]) + ' ' + copy;
  }

  const evidence = /^([A-Za-z]+) · house ([1-9]|1[0-2]) from Moon(?: · house ([1-9]|1[0-2]) from Lagna)?\. /.exec(en);
  if (evidence) {
    const g = GRAHA_ORDER.find(key => GRAHA_NAMES_EN[key] === evidence[1]);
    if (!g) return;
    const n = Number(evidence[2]);
    const other = evidence[3];
    const h = `${GRAHA_NAMES_HI[g]} · चन्द्र से ${n} भाव${other ? ' · लग्न से ' + other + ' भाव' : ''}। ${HOUSE_THEME_HI[n - 1]}: `;
    const e = evidence[0] + HOUSE_THEME_EN[n - 1] + ': ';
    const support = hi === h + 'पारम्परिक गोचर तालिका सहज प्रयास का संकेत देती है।'
      && en === e + 'the traditional transit table suggests steady effort.';
    if (!support && (hi !== h + 'पारम्परिक गोचर तालिका ठहरकर ध्यान देने का संकेत देती है।'
      || en !== e + 'the traditional transit table suggests patient attention.')) return;
    const detail = support
      ? ['પરંપરાગત ગોચર કોષ્ટક સહજ પ્રયત્ન સૂચવે છે.', 'ಪಾರಂಪರಿಕ ಗೋಚಾರ ಪಟ್ಟಿ ಸಹಜ ಪ್ರಯತ್ನವನ್ನು ಸೂಚಿಸುತ್ತದೆ.',
        'पारंपरिक गोचर तक्ता सहज प्रयत्न सुचवतो.', 'సంప్రదాయ గోచార పట్టిక స్థిరమైన కృషిని సూచిస్తోంది.'][i]
      : ['પરંપરાગત ગોચર કોષ્ટક થોભીને ધ્યાન આપવાનું સૂચવે છે.', 'ಪಾರಂಪರಿಕ ಗೋಚಾರ ಪಟ್ಟಿ ತಾಳ್ಮೆಯಿಂದ ಗಮನ ಕೊಡಲು ಸೂಚಿಸುತ್ತದೆ.',
        'पारंपरिक गोचर तक्ता थांबून लक्ष देण्याचे सुचवतो.', 'సంప్రదాయ గోచార పట్టిక ఓర్పుతో శ్రద్ధ పెట్టమని సూచిస్తోంది.'][i];
    return [planet(g), fromMoon(n), other && fromLagna(Number(other)), theme(n)].filter(Boolean).join(' · ') + ' — ' + detail;
  }
  const note = ": this planet also appears in this area's transit signals. Tradition treats this as additional context for regular attention.";
  if (en.endsWith(note)) {
    const levels = en.slice(0, -note.length).split(' · ');
    if (levels.length > 2) return;
    const lords = new Set<Graha>();
    const parts: string[] = [];
    const expected: string[] = [];
    for (const [n, level] of levels.entries()) {
      const g = GRAHA_ORDER.find(key => level.startsWith(GRAHA_NAMES_EN[key] + ' '));
      if (!g) return;
      const main = level === GRAHA_NAMES_EN[g] + ' Mahadasha';
      if (!main && level !== GRAHA_NAMES_EN[g] + ' Antardasha') return;
      if (levels.length === 2 && main !== (n === 0)) return;
      lords.add(g);
      expected.push(GRAHA_NAMES_HI[g] + (main ? ' महादशा' : ' अन्तर्दशा'));
      parts.push(periodName(lang, g) + ' ' + (main ? label('महादशा', 'Mahadasha') : label('अन्तर्दशा', 'Antardasha')));
    }
    if (hi !== expected.join(' · ') + ': यह ग्रह इस पहलू के गोचर संकेतों में भी शामिल है। परम्परा में इसे नियमित ध्यान का अतिरिक्त संदर्भ माना जाता है।') return;
    // A graha can rule both periods. Only use the plural for distinct lords.
    const both = lords.size === 2;
    return parts.join(' · ') + ' — ' + [
      `આ પાસાના ગોચર સંકેતોમાં પણ ${both ? 'આ બંને ગ્રહોનો' : 'આ ગ્રહનો'} ઉલ્લેખ છે. પરંપરા મુજબ આ બાબત પર નિયમિત ધ્યાન આપવાનું આ એક વધુ કારણ છે.`,
      `ಈ ವಿಷಯದ ಗೋಚಾರ ಸೂಚನೆಗಳಲ್ಲೂ ${both ? 'ಈ ಎರಡೂ ಗ್ರಹಗಳ' : 'ಈ ಗ್ರಹದ'} ಉಲ್ಲೇಖವಿದೆ. ಪರಂಪರೆಯ ಪ್ರಕಾರ ಈ ವಿಷಯಕ್ಕೆ ನಿಯಮಿತವಾಗಿ ಗಮನ ಕೊಡಲು ಇದು ಇನ್ನೊಂದು ಕಾರಣ.`,
      `या विषयाच्या गोचर संकेतांतही ${both ? 'या दोन्ही ग्रहांचा' : 'या ग्रहाचा'} उल्लेख आहे. परंपरेनुसार या विषयाकडे नियमित लक्ष देण्याचे हे आणखी एक कारण आहे.`,
      `ఈ అంశానికి సంబంధించిన గోచార సూచనల్లోనూ ${both ? 'ఈ రెండు గ్రహాలు ఉన్నాయి' : 'ఈ గ్రహం ఉంది'}. ఈ అంశంపై క్రమం తప్పకుండా శ్రద్ధ పెట్టడానికి దీన్ని మరో కారణంగా సంప్రదాయంలో పరిగణిస్తారు.`,
    ][i];
  }
  const period = /^Today's (supportive transit belongs to|pause cue involves) ([A-Za-z]+), whose (Mahadasha|Antardasha) is currently running — /.exec(en);
  if (period) {
    const g = GRAHA_ORDER.find(key => GRAHA_NAMES_EN[key] === period[2]);
    if (!g) return;
    const main = period[3] === 'Mahadasha';
    const lev = main ? 'महादशा' : 'अन्तर्दशा';
    const title = periodName(lang, g) + ' ' + label(lev, period[3]);
    if (period[1] === 'supportive transit belongs to'
      && hi === `आज का अनुकूल गोचर उसी ${GRAHA_NAMES_HI[g]} का है जिसकी ${lev} इस समय चल रही है — परम्परा में ऐसे दिन इस अवधि के विषयों पर सहज, शांत ध्यान के लिए उपयुक्त माने जाते हैं।`
      && en === period[0] + "tradition treats such days as suited to calm, easy attention on this period's themes.") {
      return [
        `હાલ ${title} ચાલે છે. આજનું અનુકૂળ ગોચર એ જ ગ્રહનું છે. પરંપરા મુજબ આવા દિવસો આ દશાના વિષયો પર સહજતાથી અને શાંતિથી ધ્યાન આપવા માટે યોગ્ય છે.`,
        `ಈಗ ${title} ನಡೆಯುತ್ತಿದೆ. ಇಂದಿನ ಅನುಕೂಲಕರ ಗೋಚಾರ ಅದೇ ಗ್ರಹದ್ದು. ಈ ಅವಧಿಯ ವಿಷಯಗಳಿಗೆ ಸಹಜವಾಗಿ, ಶಾಂತವಾಗಿ ಗಮನ ಕೊಡಲು ಇಂಥ ದಿನಗಳು ಸೂಕ್ತವೆಂದು ಪರಂಪರೆ ತಿಳಿಸುತ್ತದೆ.`,
        `सध्या ${title} चालू आहे. आजचे अनुकूल गोचर त्याच ग्रहाचे आहे. परंपरेनुसार असे दिवस या काळातील विषयांकडे सहज, शांतपणे लक्ष देण्यासाठी योग्य असतात.`,
        `ప్రస్తుతం ${title} నడుస్తోంది. ఈ రోజు అనుకూల గోచారం అదే గ్రహానిది. ఈ దశలోని అంశాలపై సహజంగా, ప్రశాంతంగా దృష్టి పెట్టేందుకు ఇలాంటి రోజులు అనువని సంప్రదాయంలో భావిస్తారు.`,
      ][i];
    }
    if (period[1] === 'pause cue involves'
      && hi === `आज का ठहराव-संकेत उसी ${GRAHA_NAMES_HI[g]} से जुड़ा है जिसकी ${lev} इस समय चल रही है — परम्परा में ऐसे दिन धैर्य और नियमित साधना को विशेष महत्व दिया जाता है।`
      && en === period[0] + 'tradition gives special weight to patience and steady practice on such days.') {
      return [
        `હાલ ${title} ચાલે છે. આજે થોભવાનો સંકેત એ જ ગ્રહ સાથે જોડાયેલો છે. પરંપરામાં આવા દિવસે ધીરજ અને નિયમિત સાધનાને ખાસ મહત્ત્વ અપાય છે.`,
        `ಈಗ ${title} ನಡೆಯುತ್ತಿದೆ. ಇಂದು ಸ್ವಲ್ಪ ತಾಳುವ ಸೂಚನೆ ಅದೇ ಗ್ರಹಕ್ಕೆ ಸಂಬಂಧಿಸಿದೆ. ಇಂಥ ದಿನಗಳಲ್ಲಿ ಪರಂಪರೆ ತಾಳ್ಮೆ ಮತ್ತು ನಿಯಮಿತ ಸಾಧನೆಗೆ ವಿಶೇಷ ಮಹತ್ವ ನೀಡುತ್ತದೆ.`,
        `सध्या ${title} चालू आहे. आज थांबण्याचा संकेत त्याच ग्रहाशी जोडलेला आहे. परंपरेत अशा दिवशी संयम आणि नियमित साधनेला विशेष महत्त्व देतात.`,
        `ప్రస్తుతం ${title} నడుస్తోంది. ఈ రోజు కాస్త ఆగాలనే సూచన అదే గ్రహానికి సంబంధించినది. ఇలాంటి రోజుల్లో ఓర్పు, క్రమమైన సాధనకు సంప్రదాయంలో ప్రత్యేక ప్రాధాన్యం ఇస్తారు.`,
      ][i];
    }
  }
}

export function regionalTransitLabels(lang: Regional) {
  const i = index[lang];
  const name = (g: Graha) => regionalGrahaName(lang, g);
  const sign = (n: number) => regionalSign(lang, n);
  function snapshot(s: GocharSnapshot) {
    const lead = ['આજે તમારી કુંડળી પ્રમાણે ગ્રહોના ગોચર', 'ನಿಮ್ಮ ಜಾತಕಕ್ಕೆ ಅನುಸಾರವಾಗಿ ಇಂದಿನ ಗ್ರಹಗಳ ಗೋಚಾರ',
      'तुमच्या कुंडलीनुसार आजचे ग्रहगोचर', 'మీ జాతకం ప్రకారం ఈ రోజు గ్రహాల గోచారం'][i];
    return [lead, ...s.transits.map(t => [
      name(t.graha), sign(t.transitRashiIndex),
      ['ચંદ્રથી ', 'ಚಂದ್ರನಿಂದ ', 'चंद्रापासून ', 'చంద్రుడి నుంచి '][i] + regionalBhava(lang, t.houseFromMoon),
      ['લગ્નથી ', 'ಲಗ್ನದಿಂದ ', 'लग्नापासून ', 'లగ్నం నుంచి '][i] + regionalBhava(lang, t.houseFromLagna),
      t.retrograde && regionalLabel(lang, 'वक्री', 'Retrograde'),
    ].filter(Boolean).join(', '))].join('. ');
  }
  function day(d: WeeklyDay) {
    const h = d.chandraBalaHouse;
    const theme = regionalLabel(lang, HOUSE_THEME_HI[h - 1], HOUSE_THEME_EN[h - 1]);
    const tara = regionalLabel(lang, d.taraBala.nameHi, d.taraBala.nameEn);
    const basis = name('moon') + ' · ' + regionalBhava(lang, h) + ' (' + theme + ') · ' + tara + [' તારા', ' ತಾರೆ', ' तारा', ' తార'][i];
    const tone = d.tone === 'favourable' ? [
      'પરંપરા મુજબ આ સહજ અને અનુકૂળ દિવસ છે.', 'ಪರಂಪರೆಯ ಪ್ರಕಾರ ಇದು ಸುಗಮ ಮತ್ತು ಅನುಕೂಲಕರ ದಿನ.',
      'परंपरेनुसार हा सहज आणि अनुकूल दिवस आहे.', 'సంప్రదాయం ప్రకారం ఇది సులభంగా సాగే అనుకూలమైన రోజు.',
    ] : d.tone === 'reflective' ? [
      'પરંપરા મુજબ આ ધીરજ રાખવાનો અને થોભવાનો દિવસ છે. ચિંતન માટે સમય આપો.', 'ಪರಂಪರೆಯ ಪ್ರಕಾರ ಇಂದು ತಾಳ್ಮೆಯಿಂದ ಸ್ವಲ್ಪ ವಿರಮಿಸುವ ದಿನ. ಯೋಚಿಸಲು ಸಮಯ ಕೊಡಿ.',
      'परंपरेनुसार आज संयम बाळगून थोडे थांबण्याचा दिवस आहे. चिंतनाला वेळ द्या.', 'సంప్రదాయం ప్రకారం ఈ రోజు కాస్త ఆగి ఓర్పు చూపడం మంచిది. ఆలోచించడానికి సమయం కేటాయించండి.',
    ] : [
      'આ મિશ્ર દિવસ છે. પરંપરા મુજબ રોજિંદાં કામ સહજ ગતિએ કરવાં યોગ્ય છે.', 'ಇದು ಮಿಶ್ರ ದಿನ. ಪರಂಪರೆಯ ಪ್ರಕಾರ ನಿತ್ಯದ ಕೆಲಸಗಳನ್ನು ಸಹಜ ಗತಿಯಲ್ಲಿ ಮಾಡುವುದು ಸೂಕ್ತ.',
      'हा संमिश्र दिवस आहे. परंपरेनुसार रोजची कामे सहज गतीने करणे योग्य ठरते.', 'ఇది మిశ్రమమైన రోజు. సంప్రదాయం ప్రకారం రోజువారీ పనులను సహజమైన వేగంతో చేయడం అనుకూలం.',
    ];
    return basis + ' — ' + tone[i];
  }
  function ingress(e: IngressEvent, date: string) {
    const g = name(e.graha);
    const to = sign(e.toRashiIndex);
    return [`${date}ના રોજ ${g}નો ${to} રાશિમાં પ્રવેશ`, `${date} ರಂದು ${g} ಗ್ರಹದ ${to} ರಾಶಿ ಪ್ರವೇಶ`,
      `${date} रोजी ${g} या ग्रहाचा ${to} राशीत प्रवेश`, `${date}న ${g} ${to} రాశిలోకి ప్రవేశిస్తాడు`][i];
  }
  return { snapshot, day, ingress };
}
