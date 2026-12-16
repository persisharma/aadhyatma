/**
 * "What's new" content per app version.
 *
 * Show only NEW features of a version — not a full re-tour. The What's New
 * modal fires on the first launch after an app update (not on fresh install),
 * gated on a release having a non-empty entry here.
 *
 * When you bump `app.json` `expo.version`, also bump `APP_TOUR_VERSION` below
 * and add a new keyed entry with the new features. Omit a version (or leave
 * its `items` empty) to skip the modal for that release.
 */

export type WhatsNewItem = {
  titleHi: string;
  titleEn: string;
  bodyHi: string;
  bodyEn: string;
};

export type WhatsNewEntry = {
  version: string;
  items: readonly WhatsNewItem[];
};

/**
 * Current app version. Must match `expo.version` in `mobile/app.json`. This is
 * the key against which the user's "last seen what's new" is compared.
 */
export const APP_TOUR_VERSION = '1.6.1';

/**
 * Per-version what's-new content. The latest entry is shown when the user
 * first opens this version of the app after updating.
 */
export const whatsNew: Readonly<Record<string, WhatsNewEntry>> = {
  '1.6.1': {
    version: '1.6.1',
    items: [
      {
        titleHi: 'सम्पूर्ण रामचरितमानस',
        titleEn: 'The complete Ramcharitmanas',
        bodyHi:
          'बालकाण्ड से उत्तरकाण्ड तक, सातों काण्ड अब पुस्तकालय में हैं। हिन्दी अर्थ के साथ, बिना इंटरनेट पढ़ें और कोई भी पद खोजें।',
        bodyEn:
          'All seven Kands, from Bal Kand to Uttar Kand, are now in the library. Read them offline with Hindi meanings, and search for any verse.',
      },
      {
        titleHi: 'गुजराती, कन्नड़, मराठी और तेलुगु में और भी',
        titleEn: 'More in Gujarati, Kannada, Marathi and Telugu',
        bodyHi:
          'ऐप की स्क्रीन, अर्थ और पाठ अब इन चार भाषाओं में और अधिक उपलब्ध हैं। "अन्य" → भाषा से चुनें।',
        bodyEn:
          'More of the app’s screens, meanings and readings are now in these four languages. Pick yours from More → Language.',
      },
      {
        titleHi: 'सहेजे गए श्लोक, होम से ही',
        titleEn: 'Saved verses, right from Home',
        bodyHi:
          'अपने सहेजे हुए श्लोक अब सीधे होम से खोलें।',
        bodyEn:
          'Open the verses you have saved straight from Home.',
      },
    ],
  },
  '1.6.0': {
    version: '1.6.0',
    items: [
      {
        titleHi: 'नया होम · आज का राशिफल',
        titleEn: 'A fresher Home · today’s Rashifal',
        bodyHi:
          'होम अब और सरल — ऊपर ही "आज का राशिफल" का सचित्र बैनर, आज की पंचांग झलक, और जहाँ पढ़ना छोड़ा था वहीं से आगे। खोज और सेटिंग्स अब सिरे पर एक स्पर्श दूर।',
        bodyEn:
          'A cleaner Home — a painted “Today’s Rashifal” banner up top, today’s Panchang at a glance, and your reading right where you left it. Search and Settings now sit a tap away in the header.',
      },
      {
        titleHi: 'और पढ़ने को · श्रीमद्भागवत, ललिता सहस्रनाम व कथाएँ',
        titleEn: 'More to read · Bhāgavatam, Lalita Sahasranama & kathas',
        bodyHi:
          'पुस्तकालय में श्रीमद्भागवत, सम्पूर्ण ललिता सहस्रनाम, कथा वाचन की सैकड़ों सचित्र कहानियाँ और नया भजन संग्रह जुड़े — स्रोत एवं अर्थ सहित।',
        bodyEn:
          'The library adds the Śrīmad Bhāgavatam, the complete Lalita Sahasranama, scores of illustrated Katha Vachan stories and a new bhajan collection — each with sources and meanings.',
      },
      {
        titleHi: 'तेलुगु एवं मराठी में भी पढ़ें',
        titleEn: 'Now read in Telugu & Marathi',
        bodyHi:
          'पढ़ने की भाषाओं में अब तेलुगु और मराठी भी जुड़ीं। "अन्य" → भाषा से चुनें।',
        bodyEn:
          'Reading languages now include Telugu and Marathi. Pick them from More → Language.',
      },
    ],
  },
  '1.5.8': {
    version: '1.5.8',
    items: [{
      titleHi: 'महादशा मार्गदर्शिका',
      titleEn: 'Mahadasha guide',
      bodyHi: 'कुंडली के दशा भाग में अब हर चल रही और आने वाली महादशा पाँच चरणों में समझें — ग्रह का अर्थ, आपकी कुंडली में उसका स्थान, और परम्परा का अभ्यास।',
      bodyEn: 'In Kundali’s Dasha tab, each running and upcoming Mahadasha now opens a five-step guide — what the graha stands for, where it sits in your chart, and the tradition’s practice.',
    }],
  },
  '1.5.6': {
    version: '1.5.6',
    items: [{
      titleHi: 'वेदांश का नया स्वागत',
      titleEn: 'A new Vedansh welcome',
      bodyHi: 'वेदांश का चिह्न और नाम नए आरंभ में साथ उभरते हैं। ऐप में लौटने पर अपना खुला पृष्ठ वहीं से आगे पढ़ें।',
      bodyEn: 'Vedansh’s symbol and name appear together in the new opening animation. Return to the app and continue from your open page.',
    }],
  },
  '1.5.5': {
    version: '1.5.5',
    items: [{
      titleHi: 'व्रत-पर्व · सचित्र सूची',
      titleEn: 'Vrat & Parv · illustrated catalog',
      bodyHi: 'व्रत, पर्व और कथा की सचित्र सूची देखें। आगामी तिथियाँ जानें और अपने व्रत सहेजकर उनके स्मरण सँभालें।',
      bodyEn: 'Browse illustrated vrats, festivals and kathas. See upcoming dates, save your vrats and manage their reminders.',
    }],
  },
  '1.5.4': {
    version: '1.5.4',
    items: [{
      titleHi: 'सुविचार · भक्ति संदेश कार्ड',
      titleEn: 'Suvichar · devotional message cards',
      bodyHi: 'अब सुंदर भक्ति सुविचार कार्ड बनाएँ और साझा करें — देवता कार्ड, "शुभ रविवार" से "शुभ शनिवार" तक दिन-विशेष कार्ड, और चाहें तो अपनी फ़ोटो भी जोड़ें। हर दिन नए विचार।',
      bodyEn: 'Create and share beautiful Suvichar cards — deity cards, day-of-week greetings from “Shubh Ravivar” to “Shubh Shanivar”, and optionally add your own photo. Fresh thoughts every day.',
    }],
  },
  '1.5.2': {
    version: '1.5.2',
    items: [{
      titleHi: 'गरुड़ पुराण · चयनित पाठ',
      titleEn: 'Garud Puran · selected readings',
      bodyHi: 'ग्रन्थ में 12 चयनित पाठ — छोटी कथाएँ, सरल हिन्दी और अंग्रेज़ी व्याख्या, चित्र और स्रोतों के साथ। जहाँ पढ़ना छोड़ा था, वहीं से आगे बढ़ें।',
      bodyEn: 'Explore 12 selected readings in Sacred Books, with short stories, simple Hindi and English explanations, illustrations and sources. Continue from the page where you left off.',
    }],
  },
  '1.5.1': {
    version: '1.5.1',
    items: [
      {
        titleHi: 'जय श्री राम · नाम जप',
        titleEn: 'Jai Shri Ram · naam jap',
        bodyHi:
          'जप माला में अब "जय श्री राम" नाम जप भी — राम दरबार की पृष्ठभूमि के साथ अपनी गणना और संकल्प के साथ जपें।',
        bodyEn:
          'The Jap Mala now includes the “Jai Shri Ram” naam jap — chant with a Ram Darbar backdrop, your own count and sankalpa.',
      },
      {
        titleHi: 'लक्ष्मी चालीसा एवं आरती',
        titleEn: 'Lakshmi Chalisa & Aarti',
        bodyHi:
          'श्री लक्ष्मी चालीसा तथा "ॐ जय लक्ष्मी माता" आरती अब पुस्तकालय में — व्याख्या सहित।',
        bodyEn:
          'The Shri Lakshmi Chalisa and the “Om Jai Lakshmi Mata” aarti are now in the library, with meanings.',
      },
      {
        titleHi: 'तीर्थ · देवता-चिह्न एवं पाठ',
        titleEn: 'Theerth · deity art & readings',
        bodyHi:
          'तीर्थ कार्ड और मानचित्र पर अब देवता-चिह्न, और हर मंदिर उसके देवता की आरती व चालीसा से जुड़ा — सीधे मंदिर पृष्ठ से पढ़ें।',
        bodyEn:
          'Pilgrimage cards and map pins now carry deity glyphs, and each temple links to its deity’s aarti and chalisa — read them straight from the temple page.',
      },
    ],
  },
  '1.5.0': {
    version: '1.5.0',
    items: [
      {
        titleHi: 'हल्का ऐप · सामग्री स्वतः जुड़े',
        titleEn: 'Lighter app · content arrives on its own',
        bodyHi:
          'कहानियों के चित्र और भजन अब इंटरनेट से आते हैं — ऐप का आकार बहुत छोटा, और नई कहानियाँ व भजन बिना अपडेट के अपने आप जुड़ते रहेंगे। हर सामग्री पहली बार खोलने पर एक बार आती है, फिर ऑफ़लाइन भी उपलब्ध रहती है।',
        bodyEn:
          'Story artwork and bhajans now come from the cloud — a much smaller app, and new stories and bhajans arrive on their own without an update. Each loads once on first view, then stays available offline.',
      },
    ],
  },
  '1.4.9': {
    version: '1.4.9',
    items: [
      {
        titleHi: 'कुछ भी साझा करें · कार्ड शृंखला',
        titleEn: 'Share anything · card carousel',
        bodyHi:
          'अब केवल श्लोक ही नहीं — पूरी व्रत कथा, मंदिर पाठ एवं उत्तर भी सुंदर कार्डों की शृंखला (कैरोसेल) के रूप में साझा होते हैं। पूरे ऐप में साझा बटन देखें।',
        bodyEn:
          'Not just single verses anymore — full vrat kathas, temple readings and answers now share as a beautiful carousel of cards. Look for the share button across the app.',
      },
    ],
  },
  '1.4.8': {
    version: '1.4.8',
    items: [
      {
        titleHi: 'वास्तु दिशा',
        titleEn: 'Vastu Disha',
        bodyHi:
          'दिशा चक्र के साथ घर की वास्तु परंपरा — मंदिर, रसोई, मुख्य द्वार, शयन और तुलसी की शास्त्रीय दिशाएँ, कारण सहित। अन्य → वास्तु दिशा में।',
        bodyEn:
          'The home’s vastu tradition with a live disha chakra — the classical directions for the mandir, kitchen, main door, sleeping and tulsi, each with its reason. In More → Vastu Disha.',
      },
    ],
  },
  '1.4.7': {
    version: '1.4.7',
    items: [
      {
        titleHi: 'होम-स्क्रीन विजेट',
        titleEn: 'Home-screen widgets',
        bodyHi:
          'अब होम स्क्रीन पर विजेट जोड़ें — दैनिक श्लोक, आज का पंचांग एवं जप गणना, ऐप खोले बिना एक नज़र में।',
        bodyEn:
          'Add widgets to your home screen — the daily verse, today’s Panchang and your Japam count, all at a glance without opening the app.',
      },
      {
        titleHi: 'गुण मिलान · कुंडली अनुकूलता',
        titleEn: 'Guna Milan · compatibility',
        bodyHi:
          'ज्योतिष में अष्टकूट गुण मिलान — दो कुंडलियों के बीच 36 गुणों पर आधारित विवाह अनुकूलता की गणना।',
        bodyEn:
          'Ashtakoota Guna Milan in Jyotish — 36-guna marriage compatibility scoring between two birth charts.',
      },
    ],
  },
  '1.4.6': {
    version: '1.4.6',
    items: [
      {
        titleHi: 'पाठ सुनें',
        titleEn: 'Read aloud',
        bodyHi:
          'गीता और चालीसा पढ़ते समय ♪ दबाएँ — उपकरण की आवाज़ श्लोक और अर्थ पढ़ेगी, और पृष्ठ स्वयं आगे बढ़ते जाएँगे। गति व आवाज़ अन्य → पाठ सुनें में चुनें।',
        bodyEn:
          'Tap ♪ while reading the Gita or a Chalisa and your device voice reads the verse and its meaning, turning the pages as it goes. Pick the voice and speed in More → Read Aloud.',
      },
      {
        titleHi: 'वाल्मीकि रामायण',
        titleEn: 'Valmiki Ramayan',
        bodyHi:
          'सम्पूर्ण वाल्मीकि रामायण अब पुस्तकालय में — सातों काण्ड, 648 सर्ग एवं 23,000+ श्लोक, संस्कृत मूल तथा हिन्दी अनुवाद सहित।',
        bodyEn:
          'The complete Valmiki Ramayan is now in the library — all 7 kandas, 648 sargas and 23,000+ shlokas, with the Sanskrit original and translation.',
      },
      {
        titleHi: 'नए भजन',
        titleEn: 'New bhajans',
        bodyHi:
          'भजन प्लेयर में पाँच नए भजन जुड़े — गोविन्द बोलो, ॐ गं गणपतये नमः, नारायण हरि हरि, जय नंदलाल की एवं कृष्णाय वासुदेवाय।',
        bodyEn:
          'Five new bhajans in the player — Govind Bolo, Om Gam Ganapataye Namah, Narayan Hari Hari, Jai Nandlal Ki and Krishnaya Vasudevaya.',
      },
    ],
  },
  '1.4.5': {
    version: '1.4.5',
    items: [
      {
        titleHi: 'बेहतर ऐप टूर एवं पंचांग',
        titleEn: 'Smoother app tour & Panchang',
        bodyHi:
          'गाइडेड ऐप टूर अब हर सुविधा को सही जगह पर हाइलाइट करता है, और पंचांग का दैनिक मुहूर्त कार्ड बिना अटके तुरंत दिखता है।',
        bodyEn:
          'The guided app tour now highlights each feature in the right spot, and the Panchang Daily Muhurat card appears instantly without a jump.',
      },
    ],
  },
  '1.4.4': {
    version: '1.4.4',
    items: [
      {
        titleHi: 'बेहतर ऐप टूर एवं पंचांग',
        titleEn: 'Smoother app tour & Panchang',
        bodyHi:
          'गाइडेड ऐप टूर अब हर सुविधा को सही जगह पर हाइलाइट करता है, और पंचांग का दैनिक मुहूर्त कार्ड बिना अटके तुरंत दिखता है।',
        bodyEn:
          'The guided app tour now highlights each feature in the right spot, and the Panchang Daily Muhurat card appears instantly without a jump.',
      },
    ],
  },
  '1.4.3': {
    version: '1.4.3',
    items: [
      {
        titleHi: 'पंचांग · दैनिक मुहूर्त',
        titleEn: 'Panchang · Daily Muhurat',
        bodyHi:
          'पंचांग टैब पर अब चौघड़िया, राहु काल, और अभिजित मुहूर्त — पूरे दिन के शुभ-अशुभ समय एक ही जगह।',
        bodyEn:
          'The Panchang tab now shows Choghadiya, Rahu Kaal, and Abhijit Muhurat — the day\'s auspicious windows at a glance.',
      },
      {
        titleHi: 'जप अलार्म — पुनरावृत्ति एवं छोड़ें',
        titleEn: 'Japam Alarms — repeat & skip-next',
        bodyHi:
          'अपने जप के लिए कस्टम अलार्म — विशिष्ट दिनों में पुनरावृत्ति, अगली बार छोड़ें, या एक-बार का अलार्म।',
        bodyEn:
          'Custom japam alarms with day-of-week repeat, skip-next, and one-time triggers. Configure from More → Japam Alarms.',
      },
      {
        titleHi: 'गुजराती एवं कन्नड़ पाठ',
        titleEn: 'Gujarati & Kannada readers',
        bodyHi:
          'सभी पाठों के लिए दो नई भाषाएँ जुड़ीं — गुजराती और कन्नड़। "अन्य" → भाषा से चुनें।',
        bodyEn:
          'Two new reading scripts across the library: Gujarati and Kannada. Switch from More → Language.',
      },
    ],
  },
  '1.4.0': {
    version: '1.4.0',
    items: [
      {
        titleHi: 'दैनिक श्लोक कार्ड पर साझा एवं सूची',
        titleEn: 'Share & wishlist on the daily verse',
        bodyHi:
          'दैनिक भक्ति टैब पर अब श्लोक के नीचे साझा एवं हृदय बटन हैं — सीधे कार्ड बनाकर भेजें या सूची में सहेजें।',
        bodyEn:
          'The Daily Bhakti verse now has share and wishlist buttons — compose a card or save it without leaving the tab.',
      },
    ],
  },
} as const;

export function getWhatsNewForVersion(version: string): WhatsNewEntry | null {
  const entry = whatsNew[version];
  if (!entry || entry.items.length === 0) return null;
  return entry;
}
