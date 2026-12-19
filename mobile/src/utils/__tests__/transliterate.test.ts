import { toGujarati, toKannada, toTelugu, toOdia, transliterateDevanagari } from '../transliterate';

/**
 * Golden pairs verified against standard Brahmi-script correspondence (the same
 * mapping Aksharamukha/ITRANS use). The engine must be a pure codepoint map:
 * non-Devanagari input passes through untouched.
 */

describe('toGujarati', () => {
  test('section titles (Sanskrit proper nouns)', () => {
    expect(toGujarati('भगवद् गीता')).toBe('ભગવદ્ ગીતા');
    expect(toGujarati('हनुमान चालीसा')).toBe('હનુમાન ચાલીસા');
    expect(toGujarati('सुन्दरकाण्ड')).toBe('સુન્દરકાણ્ડ');
  });

  test('verse line with conjuncts (Gita 1.1 opening)', () => {
    expect(toGujarati('धृतराष्ट्र उवाच')).toBe('ધૃતરાષ્ટ્ર ઉવાચ');
  });

  test('Awadhi chaupai (Hanuman Chalisa)', () => {
    expect(toGujarati('जय हनुमान ज्ञान गुण सागर')).toBe('જય હનુમાન જ્ઞાન ગુણ સાગર');
  });

  test('om ligature maps to Gujarati om', () => {
    expect(toGujarati('ॐ नमः शिवाय')).toBe('ૐ નમઃ શિવાય');
  });

  test('pill label with Devanagari digits and middle dot', () => {
    expect(toGujarati('श्लोक · १.१')).toBe('શ્લોક · ૧.૧');
    expect(toGujarati('चौपाई · ९')).toBe('ચૌપાઈ · ૯');
  });

  test('candrabindu \u2192 \u0A81 and nukta \u2192 \u0ABC preserved (Gujarati has both)', () => {
    expect(toGujarati('\u0906\u0901\u0917\u0928')).toBe('\u0A86\u0A81\u0A97\u0AA8'); // candrabindu \u0901 \u2192 \u0A81
    expect(toGujarati('\u095B\u0930\u093E')).toBe('\u0A9C\u0ABC\u0AB0\u0ABE'); // precomposed \u095B \u2192 \u0A9C + nukta
    expect(toGujarati('\u091C\u093C\u0930\u093E')).toBe('\u0A9C\u0ABC\u0AB0\u0ABE'); // decomposed \u2192 same
    expect(toGujarati('\u095D\u0947\u0902')).toBe('\u0AA2\u0ABC\u0AC7\u0A82'); // precomposed \u095D \u2192 \u0AA2 + nukta
  });

  test('dandas and Vedic punctuation pass through', () => {
    expect(toGujarati('महावीर विक्रम बजरंगी ॥')).toBe('મહાવીર વિક્રમ બજરંગી ॥');
    expect(toGujarati('सीतावर रामचन्द्र पद जय शरणं ।')).toBe('સીતાવર રામચન્દ્ર પદ જય શરણં ।');
  });

  test('mixed Latin/Devanagari strings convert only the Devanagari', () => {
    expect(toGujarati('Vedansh ऐप पर पढ़ें: https://x')).toBe('Vedansh ઐપ પર પઢ઼ેં: https://x');
  });
});

describe('toKannada', () => {
  test('section titles', () => {
    expect(toKannada('भगवद् गीता')).toBe('ಭಗವದ್ ಗೀತಾ');
    expect(toKannada('हनुमान चालीसा')).toBe('ಹನುಮಾನ ಚಾಲೀಸಾ');
  });

  test('verse line with conjuncts', () => {
    expect(toKannada('धृतराष्ट्र उवाच')).toBe('ಧೃತರಾಷ್ಟ್ರ ಉವಾಚ');
  });

  test('Awadhi chaupai', () => {
    expect(toKannada('जय हनुमान ज्ञान गुण सागर')).toBe('ಜಯ ಹನುಮಾನ ಜ್ಞಾನ ಗುಣ ಸಾಗರ');
  });

  test('om expands to O + anusvara (no single Kannada om codepoint)', () => {
    expect(toKannada('ॐ नमः शिवाय')).toBe('ಓಂ ನಮಃ ಶಿವಾಯ');
  });

  test('pill label with Devanagari digits', () => {
    // ೋ after the conjunct ಶ್ಲ is spelled ೊ + ೕ — see the TextKit block below.
    expect(toKannada('श्लोक · १.१')).toBe('\u0CB6\u0CCD\u0CB2\u0CCA\u0CD5\u0C95 · ೧.೧');
  });

  describe('ो after a conjunct (iOS TextKit glyph-placement defect, RULEBOOK §11.20)', () => {
    // Precomposed ೋ (U+0CCB) after a conjunct is drawn by iOS with a box-like gap and
    // a stranded mark. The derivation must emit the canonically equivalent ೊ + ೕ
    // (U+0CCA U+0CD5) there. Escapes on purpose: the two spellings look identical.
    const codePoints = (s: string) =>
      Array.from(s, (c) => (c.codePointAt(0) as number).toString(16).toUpperCase().padStart(4, '0')).join(' ');

    test('क्यों — the customs header', () => {
      expect(codePoints(toKannada('क्यों'))).toBe('0C95 0CCD 0CAF 0CCA 0CD5 0C82');
      expect(codePoints(toKannada('ऐसा क्यों?'))).toBe('0C90 0CB8 0CBE 0020 0C95 0CCD 0CAF 0CCA 0CD5 0C82 003F');
    });

    test('चित्रों — the Sanatan hub scope line', () => {
      expect(codePoints(toKannada('चित्रों'))).toBe('0C9A 0CBF 0CA4 0CCD 0CB0 0CCA 0CD5 0C82');
    });

    test('स्तोत्र, श्लोक, three-consonant stacks and nukta consonants', () => {
      expect(codePoints(toKannada('स्तोत्र'))).toBe('0CB8 0CCD 0CA4 0CCA 0CD5 0CA4 0CCD 0CB0');
      expect(codePoints(toKannada('श्लोक'))).toBe('0CB6 0CCD 0CB2 0CCA 0CD5 0C95');
      expect(codePoints(toKannada('स्त्रोत'))).toBe('0CB8 0CCD 0CA4 0CCD 0CB0 0CCA 0CD5 0CA4');
      // दर्ज़ों: precomposed ज़ → ಜ + nukta, then the vowel
      expect(codePoints(toKannada('दर्\u095Bों'))).toBe('0CA6 0CB0 0CCD 0C9C 0CBC 0CCA 0CD5 0C82');
    });

    test('ो on a single consonant stays precomposed', () => {
      expect(codePoints(toKannada('को'))).toBe('0C95 0CCB');
      expect(codePoints(toKannada('योग'))).toBe('0CAF 0CCB 0C97');
      expect(codePoints(toKannada('लोगों'))).toBe('0CB2 0CCB 0C97 0CCB 0C82');
    });

    test('the output is canonically equivalent to the plain code-point map', () => {
      // NFC recomposes ೊ + ೕ to ೋ: same text, different spelling.
      expect(toKannada('क्यों').normalize('NFC')).toBe('\u0C95\u0CCD\u0CAF\u0CCB\u0C82');
      expect(toKannada('चित्रों').normalize('NFC')).toBe('\u0C9A\u0CBF\u0CA4\u0CCD\u0CB0\u0CCB\u0C82');
      expect(toKannada('श्लोक · १.१').normalize('NFC')).toBe('\u0CB6\u0CCD\u0CB2\u0CCB\u0C95 · ೧.೧');
    });

    test('no consonant pair derives to the hazard, through either entry point', () => {
      const consonants: string[] = [];
      for (let cp = 0x0915; cp <= 0x0939; cp++) consonants.push(String.fromCodePoint(cp));
      for (const first of consonants) {
        for (const second of consonants) {
          const hi = `${first}\u094D${second}\u094B`;
          expect(toKannada(hi)).not.toContain('\u0CCB');
          expect(transliterateDevanagari(hi, 'kn')).toBe(toKannada(hi));
        }
      }
    });

    test('Gujarati and Telugu keep the plain map (not affected)', () => {
      expect(codePoints(toGujarati('क्यों'))).toBe('0A95 0ACD 0AAF 0ACB 0A82');
      expect(codePoints(toTelugu('क्यों'))).toBe('0C15 0C4D 0C2F 0C4B 0C02');
    });
  });

  test('candrabindu \u2192 \u0C81 and nukta \u2192 \u0CBC preserved (faithful, matches sanscript)', () => {
    expect(toKannada('\u0906\u0901\u0917\u0928')).toBe('\u0C86\u0C81\u0C97\u0CA8'); // candrabindu \u0901 \u2192 \u0C81 (not anusvara)
    expect(toKannada('\u095B\u0930\u093E')).toBe('\u0C9C\u0CBC\u0CB0\u0CBE'); // precomposed \u095B \u2192 \u0C9C + nukta
    expect(toKannada('\u091C\u093C\u0930\u093E')).toBe('\u0C9C\u0CBC\u0CB0\u0CBE'); // decomposed \u2192 same
    expect(toKannada('\u095D\u0947\u0902')).toBe('\u0CA2\u0CBC\u0CC7\u0C82'); // precomposed \u095D \u2192 \u0CA2 + nukta
  });

  test('panchang Sanskrit terms', () => {
    expect(toKannada('प्रतिपदा')).toBe('ಪ್ರತಿಪದಾ');
    expect(toKannada('रविवार')).toBe('ರವಿವಾರ');
    expect(toKannada('पूर्णिमा')).toBe('ಪೂರ್ಣಿಮಾ');
  });

  test('dandas pass through', () => {
    expect(toKannada('सागर ॥')).toBe('ಸಾಗರ ॥');
  });

  test('mixed Latin/Devanagari strings convert only the Devanagari', () => {
    expect(toKannada('Read on Vedansh: ऐप')).toBe('Read on Vedansh: ಐಪ');
  });
});

describe('shared properties', () => {
  test('non-Devanagari input is returned unchanged (idempotence on own output)', () => {
    const gu = toGujarati('जय श्री राम');
    const kn = toKannada('जय श्री राम');
    expect(toGujarati(gu)).toBe(gu);
    expect(toKannada(kn)).toBe(kn);
    expect(toGujarati('Hanuman Chalisa 108')).toBe('Hanuman Chalisa 108');
    expect(toKannada('Hanuman Chalisa 108')).toBe('Hanuman Chalisa 108');
    expect(toGujarati('')).toBe('');
    expect(toKannada('')).toBe('');
  });

  test('transliterateDevanagari dispatches by target script', () => {
    expect(transliterateDevanagari('राम', 'gu')).toBe('રામ');
    expect(transliterateDevanagari('राम', 'kn')).toBe('ರಾಮ');
  });

  test('every Devanagari char in real corpus lines maps (no Devanagari residue)', () => {
    const lines = [
      'श्रीगुरु चरन सरोज रज निज मनु मुकुरु सुधारि',
      'बरनउँ रघुबर बिमल जसु जो दायकु फल चारि',
      'नमस्ते सदा वत्सले मातृभूमे',
      'त्वमेव माता च पिता त्वमेव',
    ];
    const deva = /[ऀ-ॣ०-ॿ]/; // Devanagari minus the two dandas
    for (const line of lines) {
      expect(toGujarati(line)).not.toMatch(deva);
      expect(toKannada(line)).not.toMatch(deva);
    }
  });
});

describe('toTelugu', () => {
  test('section titles', () => {
    expect(toTelugu('भगवद् गीता')).toBe('భగవద్ గీతా');
    expect(toTelugu('हनुमान चालीसा')).toBe('హనుమాన చాలీసా');
    expect(toTelugu('सुन्दरकाण्ड')).toBe('సున్దరకాణ్డ');
  });

  test('verse line with conjuncts (Gita 1.1 opening)', () => {
    expect(toTelugu('धृतराष्ट्र उवाच')).toBe('ధృతరాష్ట్ర ఉవాచ');
  });

  test('Awadhi chaupai (Hanuman Chalisa)', () => {
    expect(toTelugu('जय हनुमान ज्ञान गुण सागर')).toBe('జయ హనుమాన జ్ఞాన గుణ సాగర');
  });

  test('om has no single Telugu codepoint → O + anusvara', () => {
    expect(toTelugu('ॐ नमः शिवाय')).toBe('ఓం నమః శివాయ');
  });

  test('Devanagari ए/ओ (long) map to long ఏ/ఓ; short ऎ/ऒ to short ఎ/ఒ', () => {
    expect(toTelugu('एक')).toBe('ఏక');
    expect(toTelugu('ओज')).toBe('ఓజ');
    expect(toTelugu('\u090E\u0912')).toBe('\u0C0E\u0C12');
    expect(toTelugu('मे')).toBe('మే');
  });

  test('candrabindu → ఁ and nukta → ఼ (precomposed decomposes)', () => {
    expect(toTelugu('\u0906\u0901\u0917\u0928')).toBe('\u0C06\u0C01\u0C17\u0C28');
    expect(toTelugu('\u095B\u0930\u093E')).toBe('\u0C1C\u0C3C\u0C30\u0C3E');
    expect(toTelugu('\u091C\u093C\u0930\u093E')).toBe('\u0C1C\u0C3C\u0C30\u0C3E');
    expect(toTelugu('पड़ी')).toBe('పడ఼ీ');
  });

  test('digits, dandas and mixed Latin', () => {
    expect(toTelugu('श्लोक · १.१')).toBe('శ్లోక · ౧.౧');
    expect(toTelugu('महावीर विक्रम बजरंगी ॥')).toBe('మహావీర విక్రమ బజరంగీ ॥');
    expect(toTelugu('Vedansh ऐप')).toBe('Vedansh ఐప');
  });

  test('idempotent on own output and passes non-Devanagari through', () => {
    const te = toTelugu('जय श्री राम');
    expect(toTelugu(te)).toBe(te);
    expect(toTelugu('Hanuman Chalisa 108')).toBe('Hanuman Chalisa 108');
    expect(toTelugu('')).toBe('');
  });

  test('no Devanagari residue on real corpus lines', () => {
    const deva = /[ऀ-ॣ०-ॿ]/;
    for (const line of ['श्रीगुरु चरन सरोज रज निज मनु मुकुरु सुधारि', 'बरनउँ रघुबर बिमल जसु जो दायकु फल चारि', 'त्वमेव माता च पिता त्वमेव']) {
      expect(toTelugu(line)).not.toMatch(deva);
    }
  });
});

describe('transliterateDevanagari for the newer reading languages', () => {
  test('te re-scripts; mr is the identity (Marathi is Devanagari)', () => {
    expect(transliterateDevanagari('राम', 'te')).toBe('రామ');
    expect(transliterateDevanagari('राम', 'mr')).toBe('राम');
    expect(transliterateDevanagari('श्रीगणेशाय नमः', 'mr')).toBe('श्रीगणेशाय नमः');
  });
});

describe('toOdia', () => {
  test.each([
    ['ॐ नमः शिवाय', 'ଓଁ ନମଃ ଶିଵାଯ'],
    ['भगवद् गीता', 'ଭଗଵଦ୍ ଗୀତା'],
    ['धृतराष्ट्र उवाच', 'ଧୃତରାଷ୍ଟ୍ର ଉଵାଚ'],
    ['जय हनुमान ज्ञान गुण सागर', 'ଜଯ ହନୁମାନ ଜ୍ଞାନ ଗୁଣ ସାଗର'],
    ['कर्मण्येवाधिकारस्ते', 'କର୍ମଣ୍ଯେଵାଧିକାରସ୍ତେ'],
    ['क्ष त्र ज्ञ श्र ऋ ॠ ऌ ॡ ऽ ब व', 'କ୍ଷ ତ୍ର ଜ୍ଞ ଶ୍ର ଋ ୠ ଌ ୡ ଽ ବ ଵ'],
    ['श्लोक · २.४७ ॥ ०१२३४५६७८९', 'ଶ୍ଲୋକ · ୨.୪୭ ॥ ୦୧୨୩୪୫୬୭୮୯'],
    ['कँ कं कः ड़ ढ़ य़ ड़ ढ़ य़', 'କଁ କଂ କଃ ଡ଼ ଢ଼ ୟ ଡ଼ ଢ଼ ୟ'],
    ['ऍ ऎ ऑ ऒ कॅ कॆ कॉ कॊ', 'ଏ ଏ ଓ ଓ କେ କେ କୋ କୋ'],
    ['ଓଡ଼ିଆ · Gītā 2.47 🙏 | 𑍐 ॐ', 'ଓଡ଼ିଆ · Gītā 2.47 🙏 | 𑍐 ଓଁ'],
  ])('%s', (source, expected) => {
    expect(toOdia(source)).toBe(expected);
    expect(transliterateDevanagari(source, 'or')).toBe(expected);
    expect(toOdia(expected)).toBe(expected);
  });
});
