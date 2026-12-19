import type { Lang } from '@/data/gita/language';
import { pick } from '@/utils/localize';

/** Interface labels and explanations. The daily, weekly and Shani readings
 * themselves use the existing engine's authored copy via meaningByLang. */
export function gocharCopy(lang: Lang) {
  return {
    pending: pick(lang, { en: 'Calculating…', hi: 'गणना हो रही है…', gu: 'ગણતરી થઈ રહી છે…', kn: 'ಲೆಕ್ಕ ಹಾಕಲಾಗುತ್ತಿದೆ…', mr: 'गणना सुरू आहे…', te: 'గణిస్తున్నాం…' }),
    teaser: pick(lang, {
      en: 'See what helps and where to pause', hi: 'सहायक संकेत और सावधानियाँ देखें',
      gu: 'સહાયક સંકેતો અને સાવચેતીઓ જુઓ', kn: 'ಸಹಾಯಕ ಸೂಚನೆಗಳು ಮತ್ತು ಎಚ್ಚರಿಕೆಗಳನ್ನು ನೋಡಿ',
      mr: 'उपयुक्त संकेत आणि सावधगिरीच्या सूचना पाहा', te: 'సహాయక సూచనలు, జాగ్రత్తలు చూడండి',
    }),
    withParent: pick(lang, {
      en: 'Explore the positions with a parent.', hi: 'ग्रहों की स्थिति अभिभावक के साथ देखें।',
      gu: 'ગ્રહોની સ્થિતિ વાલી સાથે જુઓ.', kn: 'ಪೋಷಕರೊಂದಿಗೆ ಗ್ರಹಗಳ ಸ್ಥಾನಗಳನ್ನು ನೋಡಿ.',
      mr: 'पालकांसोबत ग्रहांची स्थिती पाहा.', te: 'తల్లిదండ్రులతో కలిసి గ్రహాల స్థానాలు చూడండి.',
    }),
    countedFrom: pick(lang, {
      en: 'Today’s position counted from', hi: 'आज की स्थिति का आधार',
      gu: 'આજની સ્થિતિનો આધાર', kn: 'ಇಂದಿನ ಸ್ಥಾನದ ಆಧಾರ',
      mr: 'आजच्या स्थितीचा आधार', te: 'నేటి స్థానానికి ఆధారం',
    }),
    nextChange: pick(lang, { en: 'Next change', hi: 'अगला परिवर्तन', gu: 'આગલો ફેરફાર', kn: 'ಮುಂದಿನ ಬದಲಾವಣೆ', mr: 'पुढील बदल', te: 'తదుపరి మార్పు' }),
    nextSign: pick(lang, { en: 'Next sign change', hi: 'अगला राशि परिवर्तन', gu: 'આગલું રાશિ પરિવર્તન', kn: 'ಮುಂದಿನ ರಾಶಿ ಬದಲಾವಣೆ', mr: 'पुढील राशी बदल', te: 'తదుపరి రాశి మార్పు' }),
    signChanges: pick(lang, { en: 'Upcoming sign changes', hi: 'आगामी राशि परिवर्तन', gu: 'આગામી રાશિ પરિવર્તન', kn: 'ಮುಂಬರುವ ರಾಶಿ ಬದಲಾವಣೆಗಳು', mr: 'आगामी राशी बदल', te: 'రాబోయే రాశి మార్పులు' }),
    support: pick(lang, {
      en: 'Supportive house from the Moon', hi: 'चन्द्र से सहायक भाव',
      gu: 'ચંદ્રથી સહાયક ભાવ', kn: 'ಚಂದ್ರನಿಂದ ಎಣಿಸಿದಾಗ ಅನುಕೂಲಕರ ಭಾವ',
      mr: 'चंद्रापासून अनुकूल भाव', te: 'చంద్రుడి నుంచి అనుకూల భావం',
    }),
    retrograde: pick(lang, { en: 'Retrograde', hi: 'वक्री', gu: 'વક્રી', kn: 'ವಕ್ರಗತಿ', mr: 'वक्री', te: 'వక్రగతి' }),
    weeklyBasis: pick(lang, {
      en: 'The week uses Chandra Bala and Tara Bala.', hi: 'सप्ताह का आधार चन्द्र बल और तारा बल है।',
      gu: 'સપ્તાહનો આધાર ચંદ્રબળ અને તારાબળ છે.', kn: 'ವಾರದ ಸೂಚನೆಗಳಿಗೆ ಚಂದ್ರಬಲ ಮತ್ತು ತಾರಾಬಲ ಆಧಾರವಾಗಿವೆ.',
      mr: 'आठवड्याचे विवेचन चंद्रबळ आणि ताराबळ यांवर आधारित आहे.', te: 'ఈ వారం సూచనలు చంద్రబలం, తారాబలం ఆధారంగా ఇచ్చినవి.',
    }),
    dailyBasis: pick(lang, {
      en: 'A traditional reading for reflection. Based on your birth Moon.', hi: 'जन्म चन्द्र पर आधारित पारम्परिक संकेत।',
      gu: 'જન્મ ચંદ્ર પર આધારિત પરંપરાગત સંકેત.', kn: 'ಜನ್ಮ ಚಂದ್ರನ ಆಧಾರದ ಮೇಲೆ ಸಾಂಪ್ರದಾಯಿಕ ಸೂಚನೆ.',
      mr: 'जन्मचंद्रावर आधारित पारंपरिक संकेत.', te: 'జన్మ చంద్రుడి ఆధారంగా సంప్రదాయ సూచన.',
    }),
    dasha: pick(lang, { en: 'Current Dasha', hi: 'वर्तमान दशा', gu: 'વર્તમાન દશા', kn: 'ಈಗಿನ ದಶೆ', mr: 'सध्याची दशा', te: 'ప్రస్తుత దశ' }),
    seeDasha: pick(lang, { en: 'See your longer period', hi: 'अपनी दशा समझें', gu: 'તમારી દશા સમજો', kn: 'ನಿಮ್ಮ ದಶೆಯನ್ನು ತಿಳಿಯಿರಿ', mr: 'तुमची दशा समजून घ्या', te: 'మీ దశను తెలుసుకోండి' }),
    saturn: pick(lang, { en: 'Saturn from your Moon', hi: 'जन्म चन्द्र से शनि', gu: 'જન્મ ચંદ્રથી શનિ', kn: 'ಜನ್ಮ ಚಂದ್ರನಿಂದ ಶನಿ', mr: 'जन्मचंद्रापासून शनी', te: 'జన్మ చంద్రుడి నుంచి శని' }),
    houseAndDates: pick(lang, { en: 'See the house and dates', hi: 'भाव और तारीख़ देखें', gu: 'ભાવ અને તારીખ જુઓ', kn: 'ಭಾವ ಮತ್ತು ದಿನಾಂಕಗಳನ್ನು ನೋಡಿ', mr: 'भाव आणि तारखा पाहा', te: 'భావం, తేదీలు చూడండి' }),
    explanation: (sign: string) => pick(lang, {
      en: `Start with your birth Moon in ${sign} as house 1. Today’s positions are counted from there.`,
      hi: `जन्म चन्द्र की राशि ${sign} को पहला भाव मानकर आज के ग्रहों की स्थिति गिनते हैं।`,
      gu: `જન્મ ચંદ્રની રાશિ ${sign}ને પહેલો ભાવ માનીને આજે ગ્રહો કયા ભાવમાં છે તે ગણીએ છીએ.`,
      kn: `ಜನ್ಮ ಚಂದ್ರನ ${sign} ರಾಶಿಯನ್ನು ಮೊದಲ ಭಾವವೆಂದು ಪರಿಗಣಿಸಿ ಇಂದಿನ ಗ್ರಹಗಳ ಸ್ಥಾನಗಳನ್ನು ಎಣಿಸುತ್ತೇವೆ.`,
      mr: `जन्मचंद्राची ${sign} रास हा पहिला भाव मानून आज ग्रह कोणत्या भावात आहेत ते मोजतात.`,
      te: `జన్మ చంద్రుడి ${sign} రాశిని మొదటి భావంగా తీసుకుని నేటి గ్రహాల స్థానాలను లెక్కిస్తాం.`,
    }),
    example: pick(lang, {
      en: 'The conversation prompt is a practical example.', hi: 'बातचीत का सुझाव एक उदाहरण है।',
      gu: 'વાતચીતનું સૂચન એક ઉદાહરણ છે.', kn: 'ಮಾತುಕತೆಯ ಸಲಹೆಯು ಒಂದು ಉದಾಹರಣೆ.',
      mr: 'संभाषणाची सूचना हे एक उदाहरण आहे.', te: 'సంభాషణ సూచన ఒక ఉదాహరణ.',
    }),
    layout: pick(lang, {
      en: 'Changing the chart layout leaves this Moon-based reading unchanged.', hi: 'कुंडली का रूप बदलने पर भी यह संकेत जन्म चन्द्र पर ही आधारित रहता है।',
      gu: 'કુંડળીનું સ્વરૂપ બદલવાથી જન્મ ચંદ્ર પર આધારિત આ સંકેત બદલાતો નથી.',
      kn: 'ಕುಂಡಲಿಯ ವಿನ್ಯಾಸ ಬದಲಿಸಿದರೂ ಜನ್ಮ ಚಂದ್ರನ ಆಧಾರದ ಈ ಸೂಚನೆ ಬದಲಾಗುವುದಿಲ್ಲ.',
      mr: 'कुंडलीची मांडणी बदलली तरी जन्मचंद्रावर आधारित हा संकेत बदलत नाही.',
      te: 'కుండలి రూపం మారినా జన్మ చంద్రుడిపై ఆధారపడిన ఈ సూచన మారదు.',
    }),
  };
}
