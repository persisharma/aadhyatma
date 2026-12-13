import type { bhagavatamArt } from '@assets/library-thumbnails';

// Editorial navigation labels only, indexed by canonical canto + chapter.
// Keep storage IDs and the lazy verse payloads independent of the listing.
type Topic = readonly [hi: string, en: string, painting: keyof typeof bhagavatamArt];
type Canto = { heading: Topic; chapters: readonly Topic[] };

export const bhagavatamTopics: readonly Canto[] = [
  {
    heading: ['भीष्म और परीक्षित', 'Bhishma and Parikshit', 'bhishma'],
    chapters: [
      ['ऋषियों के प्रश्न', 'The sages question Suta', 'kathaAshram'], // 1.1
      ['भक्ति और धर्म', 'Devotion and dharma', 'homeAarti'], // 1.2
      ['भगवान के अवतार', 'The avatars of Hari', 'vishnu'], // 1.3
      ['व्यास से नारद की भेंट', 'Narada visits Vyasa', 'narada'], // 1.4
      ['व्यास को उपदेश', 'Guidance for Vyasa', 'upanishadScripture'], // 1.5
      ['नारद का पूर्वजन्म', 'Narada’s past life', 'sage'], // 1.6
      ['अश्वत्थामा का दण्ड', 'Ashvatthama’s punishment', 'gitaDialogue'], // 1.7
      ['कुन्ती की स्तुति', 'Kunti’s prayer', 'bhagavatamKrishna'], // 1.8
      ['भीष्म की विदाई', 'Bhishma’s final hour', 'bhishma'], // 1.9
      ['द्वारका को प्रस्थान', 'Journey to Dwaraka', 'gitaSaar'], // 1.10
      ['कृष्ण का स्वागत', 'Dwaraka welcomes Krishna', 'flute'], // 1.11
      ['परीक्षित का जन्म', 'Birth of Parikshit', 'saptahEntry'], // 1.12
      ['धृतराष्ट्र का वनगमन', 'Dhritarashtra leaves home', 'dohaManuscripts'], // 1.13
      ['युधिष्ठिर की चिन्ता', 'Yudhishthira’s fears', 'upanishadScripture'], // 1.14
      ['पाण्डवों का महाप्रस्थान', 'The Pandavas depart', 'gitaDialogue'], // 1.15
      ['परीक्षित और कलि', 'Parikshit meets Kali', 'cow'], // 1.16
      ['कलि के निवास', 'Where Kali may dwell', 'dohaManuscripts'], // 1.17
      ['परीक्षित को शाप', 'The curse on Parikshit', 'kathaAshram'], // 1.18
      ['शुकदेव का आगमन', 'Shuka arrives', 'ganga'], // 1.19
    ],
  },
  {
    heading: ['विराट रूप और सृष्टि', 'Cosmic form and creation', 'vishvarupa'],
    chapters: [
      ['विराट रूप का ध्यान', 'The cosmic form', 'vishvarupa'], // 2.1
      ['हृदय में परमात्मा', 'The Lord within', 'vishnu'], // 2.2
      ['भक्ति का प्रभाव', 'How devotion changes us', 'homeAarti'], // 2.3
      ['सृष्टि का रहस्य', 'How creation begins', 'upanishadScripture'], // 2.4
      ['ब्रह्मा और नारद', 'Brahma teaches Narada', 'narada'], // 2.5
      ['विराट पुरुष', 'The cosmic being', 'vishvarupa'], // 2.6
      ['अवतारों के कार्य', 'The work of the avatars', 'matsya'], // 2.7
      ['परीक्षित की जिज्ञासा', 'Parikshit asks Shuka', 'kathaAshram'], // 2.8
      ['ब्रह्मा को उपदेश', 'The Lord teaches Brahma', 'vishnu'], // 2.9
      ['भागवत के दस लक्षण', 'Ten themes of the Purana', 'dohaManuscripts'], // 2.10
    ],
  },
  {
    heading: ['वराह और कपिल', 'Varaha and Kapila', 'varaha'],
    chapters: [
      ['विदुर की जिज्ञासा', 'Vidura’s questions', 'kathaAshram'], // 3.1
      ['कृष्ण का स्मरण', 'Remembering Krishna', 'flute'], // 3.2
      ['व्रज के बाद कृष्ण', 'Krishna beyond Vraja', 'bhagavatamKrishna'], // 3.3
      ['मैत्रेय से भेंट', 'Meeting Maitreya', 'ganga'], // 3.4
      ['विदुर और मैत्रेय', 'Vidura seeks guidance', 'upanishadScripture'], // 3.5
      ['विराट की उत्पत्ति', 'The cosmic form emerges', 'vishvarupa'], // 3.6
      ['विदुर का संशय', 'Vidura’s doubt', 'kathaAshram'], // 3.7
      ['कमल से ब्रह्मा का जन्म', 'Brahma and the lotus', 'vishnu'], // 3.8
      ['ब्रह्मा की प्रार्थना', 'Brahma prays', 'homeAarti'], // 3.9
      ['सृष्टि के भेद', 'Kinds of creation', 'dohaManuscripts'], // 3.10
      ['काल की गणना', 'Measuring time', 'sun'], // 3.11
      ['सनकादि का जन्म', 'The four Kumaras', 'upanishadScripture'], // 3.12
      ['वराह अवतार', 'Varaha appears', 'varaha'], // 3.13
      ['दिति और कश्यप', 'Diti and Kashyapa', 'kathaAshram'], // 3.14
      ['वैकुण्ठ का वर्णन', 'A glimpse of Vaikuntha', 'vishnu'], // 3.15
      ['जय और विजय को शाप', 'The two gatekeepers', 'dohaManuscripts'], // 3.16
      ['हिरण्याक्ष की दिग्विजय', 'Hiranyaksha’s conquests', 'upanishadScripture'], // 3.17
      ['वराह का युद्ध', 'Varaha in battle', 'boar'], // 3.18
      ['हिरण्याक्ष का वध', 'Hiranyaksha falls', 'varaha'], // 3.19
      ['मैत्रेय की सृष्टि-कथा', 'Maitreya on creation', 'kathaAshram'], // 3.20
      ['मनु और कर्दम', 'Manu meets Kardama', 'upanishadScripture'], // 3.21
      ['देवहूति का विवाह', 'Devahuti’s marriage', 'dohaManuscripts'], // 3.22
      ['देवहूति की विनती', 'Devahuti’s plea', 'kathaAshram'], // 3.23
      ['कर्दम का संन्यास', 'Kardama renounces home', 'upanishadScripture'], // 3.24
      ['भक्ति की महिमा', 'The power of devotion', 'homeAarti'], // 3.25
      ['प्रकृति के तत्त्व', 'Elements of nature', 'dohaManuscripts'], // 3.26
      ['प्रकृति और पुरुष', 'Spirit and nature', 'vishnu'], // 3.27
      ['कपिल की ध्यान-विधि', 'Kapila on meditation', 'upanishadScripture'], // 3.28
      ['भक्ति के भेद', 'Paths of devotion', 'homeAarti'], // 3.29
      ['कर्मों का फल', 'Consequences of action', 'yama'], // 3.30
      ['गर्भ में जीव', 'Life in the womb', 'dohaManuscripts'], // 3.31
      ['कर्म का बन्धन', 'The bonds of action', 'upanishadScripture'], // 3.32
      ['देवहूति की सिद्धि', 'Devahuti finds freedom', 'kathaAshram'], // 3.33
    ],
  },
  {
    heading: ['ध्रुव और पृथु', 'Dhruva and Prithu', 'narada'],
    chapters: [
      ['मनु की कन्याएँ', 'Manu’s daughters', 'dohaManuscripts'], // 4.1
      ['दक्ष और शिव', 'Daksha confronts Shiva', 'shiva'], // 4.2
      ['सती का आग्रह', 'Sati’s request', 'parvati'], // 4.3
      ['सती का देहत्याग', 'Sati gives up her body', 'dohaManuscripts'], // 4.4
      ['दक्ष के यज्ञ का विध्वंस', 'Daksha’s rite disrupted', 'shiva'], // 4.5
      ['ब्रह्मा की शिव से भेंट', 'Brahma visits Shiva', 'shiv'], // 4.6
      ['यज्ञ की पूर्णता', 'The rite resumes', 'vishnu'], // 4.7
      ['ध्रुव को नारद की शिक्षा', 'Narada guides Dhruva', 'narada'], // 4.8
      ['ध्रुव की घर वापसी', 'Dhruva returns home', 'vishnu'], // 4.9
      ['ध्रुव और यक्ष', 'Dhruva faces the Yakshas', 'dohaManuscripts'], // 4.10
      ['मनु की सलाह', 'Manu counsels peace', 'upanishadScripture'], // 4.11
      ['ध्रुव का परम धाम', 'Dhruva’s ascent', 'vishnu'], // 4.12
      ['ध्रुव का वंश', 'The line of Dhruva', 'dohaManuscripts'], // 4.13
      ['राजा वेन', 'King Vena', 'kathaAshram'], // 4.14
      ['पृथु का राज्याभिषेक', 'Prithu crowned', 'dohaManuscripts'], // 4.15
      ['पृथु की प्रशंसा', 'The bards praise Prithu', 'upanishadScripture'], // 4.16
      ['पृथ्वी से प्रश्न', 'Prithu questions Earth', 'cow'], // 4.17
      ['पृथ्वी का दोहन', 'Earth yields her bounty', 'dohaManuscripts'], // 4.18
      ['पृथु का अश्वमेध', 'Prithu’s horse sacrifice', 'kathaAshram'], // 4.19
      ['विष्णु का आगमन', 'Vishnu visits Prithu', 'vishnu'], // 4.20
      ['पृथु का उपदेश', 'Prithu addresses his people', 'upanishadScripture'], // 4.21
      ['सनकादि से भेंट', 'Prithu meets the Kumaras', 'kathaAshram'], // 4.22
      ['पृथु का वनवास', 'Prithu retires to the forest', 'dohaManuscripts'], // 4.23
      ['रुद्रगीत', 'Shiva’s song', 'shiva'], // 4.24
      ['पुरञ्जन की नगरी', 'Puranjana’s city', 'narada'], // 4.25
      ['पुरञ्जन का आखेट', 'Puranjana goes hunting', 'dohaManuscripts'], // 4.26
      ['चण्डवेग का आक्रमण', 'Chandavega’s siege', 'upanishadScripture'], // 4.27
      ['पुरञ्जन का पुनर्जन्म', 'Puranjana reborn', 'dohaManuscripts'], // 4.28
      ['नारद का दृष्टान्त', 'Narada explains the tale', 'sage'], // 4.29
      ['प्रचेताओं की तपस्या', 'The Prachetas in prayer', 'vishnu'], // 4.30
      ['प्रचेताओं को उपदेश', 'Narada and the Prachetas', 'narada'], // 4.31
    ],
  },
  {
    heading: ['भरत और भूगोल', 'Bharata and the cosmos', 'sun'],
    chapters: [
      ['प्रियव्रत का राज्य', 'Priyavrata’s reign', 'narada'], // 5.1
      ['आग्नीध्र और पूर्वचित्ति', 'Agnidhra and Purvachitti', 'dohaManuscripts'], // 5.2
      ['ऋषभ का जन्म', 'Birth of Rishabha', 'vishnu'], // 5.3
      ['ऋषभ का राज्य', 'Rishabha as king', 'dohaManuscripts'], // 5.4
      ['पुत्रों को ऋषभ की शिक्षा', 'Rishabha teaches his sons', 'upanishadScripture'], // 5.5
      ['ऋषभ का वैराग्य', 'Rishabha’s renunciation', 'kathaAshram'], // 5.6
      ['भरत की साधना', 'Bharata in worship', 'homeAarti'], // 5.7
      ['भरत और मृगशावक', 'Bharata and the fawn', 'dohaManuscripts'], // 5.8
      ['जड़भरत का जीवन', 'The life of Jada Bharata', 'kathaAshram'], // 5.9
      ['रहूगण से भेंट', 'Meeting Rahugana', 'upanishadScripture'], // 5.10
      ['जड़भरत की शिक्षा', 'Jada Bharata teaches', 'dohaManuscripts'], // 5.11
      ['रहूगण की जिज्ञासा', 'Rahugana’s questions', 'kathaAshram'], // 5.12
      ['भवाटवी का दृष्टान्त', 'A forest parable', 'upanishadScripture'], // 5.13
      ['संसार रूपी वन', 'The forest of worldly life', 'dohaManuscripts'], // 5.14
      ['प्रियव्रत के वंशज', 'Priyavrata’s descendants', 'upanishadScripture'], // 5.15
      ['जम्बूद्वीप की रचना', 'Exploring Jambudvipa', 'dohaManuscripts'], // 5.16
      ['गंगा की धाराएँ', 'The streams of Ganga', 'ganga'], // 5.17
      ['वर्षों में हरि की पूजा', 'Worship across the regions', 'vishnu'], // 5.18
      ['भारतवर्ष की महिमा', 'The land of Bharata', 'ramaHanuman'], // 5.19
      ['द्वीप और समुद्र', 'Islands and oceans', 'dohaManuscripts'], // 5.20
      ['सूर्य की गति', 'The path of the Sun', 'sun'], // 5.21
      ['ग्रहों की गति', 'Orbits of the planets', 'moon'], // 5.22
      ['शिशुमार चक्र', 'The celestial dolphin', 'dohaManuscripts'], // 5.23
      ['पाताल लोक', 'The lower worlds', 'naga'], // 5.24
      ['अनन्त की महिमा', 'Ananta’s glory', 'vishnu'], // 5.25
      ['नरक का वर्णन', 'The realms of punishment', 'yama'], // 5.26
    ],
  },
  {
    heading: ['अजामिल और वृत्रासुर', 'Ajamila and Vritra', 'yama'],
    chapters: [
      ['अजामिल की पुकार', 'Ajamila calls out', 'yama'], // 6.1
      ['अजामिल का उद्धार', 'Ajamila is saved', 'vishnu'], // 6.2
      ['यमराज की आज्ञा', 'Yama instructs his envoys', 'yama'], // 6.3
      ['दक्ष की स्तुति', 'Daksha’s prayer', 'homeAarti'], // 6.4
      ['नारद को शाप', 'Daksha curses Narada', 'narada'], // 6.5
      ['दक्ष की पुत्रियों का वंश', 'Daksha’s grandchildren', 'dohaManuscripts'], // 6.6
      ['इन्द्र और बृहस्पति', 'Indra slights his teacher', 'kathaAshram'], // 6.7
      ['नारायण कवच', 'Narayana Kavacha', 'vishnu'], // 6.8
      ['वृत्रासुर का जन्म', 'Vritra arises', 'dohaManuscripts'], // 6.9
      ['वृत्रासुर से युद्ध', 'Facing Vritra', 'upanishadScripture'], // 6.10
      ['वृत्रासुर की भक्ति', 'Vritra’s devotion', 'vishnu'], // 6.11
      ['वृत्रासुर का अन्त', 'The fall of Vritra', 'dohaManuscripts'], // 6.12
      ['इन्द्र का प्रायश्चित्त', 'Indra seeks atonement', 'homeAarti'], // 6.13
      ['चित्रकेतु का शोक', 'Chitraketu’s grief', 'kathaAshram'], // 6.14
      ['नारद और अंगिरा', 'Narada and Angiras', 'narada'], // 6.15
      ['चित्रकेतु को दर्शन', 'Chitraketu’s vision', 'vishnu'], // 6.16
      ['पार्वती का शाप', 'Parvati’s curse', 'parvati'], // 6.17
      ['दिति का व्रत', 'Diti’s vow', 'dohaManuscripts'], // 6.18
      ['पुंसवन व्रत', 'The Pumsavana rite', 'homeAarti'], // 6.19
    ],
  },
  {
    heading: ['प्रह्लाद और नृसिंह', 'Prahlada and Narasimha', 'narasimhaPrahlada'],
    chapters: [
      ['भगवान की समदृष्टि', 'Hari’s impartiality', 'vishnu'], // 7.1
      ['हिरण्यकशिपु का शोक', 'Hiranyakashipu grieves', 'dohaManuscripts'], // 7.2
      ['अमरता की तपस्या', 'A quest for immortality', 'upanishadScripture'], // 7.3
      ['हिरण्यकशिपु का शासन', 'Hiranyakashipu’s rule', 'dohaManuscripts'], // 7.4
      ['बालक प्रह्लाद', 'Young Prahlada', 'prahlad'], // 7.5
      ['सहपाठियों को उपदेश', 'Prahlada teaches his friends', 'kathaAshram'], // 7.6
      ['गर्भ में नारद की शिक्षा', 'Hearing Narada before birth', 'narada'], // 7.7
      ['स्तम्भ से नृसिंह', 'Narasimha from the pillar', 'narasimhaPrahlada'], // 7.8
      ['प्रह्लाद की प्रार्थना', 'Prahlada prays', 'prahlad'], // 7.9
      ['प्रह्लाद को वरदान', 'A boon for Prahlada', 'narasimhaPrahlada'], // 7.10
      ['वर्ण और धर्म', 'Varna and duty', 'sage'], // 7.11
      ['आश्रम के नियम', 'Stages of life', 'kathaAshram'], // 7.12
      ['अवधूत का आचरण', 'The way of the ascetic', 'upanishadScripture'], // 7.13
      ['गृहस्थ का धर्म', 'Household duties', 'homeAarti'], // 7.14
      ['मुक्ति का मार्ग', 'The path to freedom', 'narada'], // 7.15
    ],
  },
  {
    heading: ['गजेन्द्र और वामन', 'Gajendra and Vamana', 'vamana'],
    chapters: [
      ['मन्वन्तरों की कथा', 'The ages of the Manus', 'dohaManuscripts'], // 8.1
      ['गजेन्द्र का संकट', 'Gajendra in danger', 'upanishadScripture'], // 8.2
      ['गजेन्द्र की प्रार्थना', 'Gajendra calls for help', 'vishnu'], // 8.3
      ['गजेन्द्र मोक्ष', 'Gajendra set free', 'garudPuran'], // 8.4
      ['देवताओं की प्रार्थना', 'The gods seek refuge', 'vishnu'], // 8.5
      ['देव और असुरों की सन्धि', 'A truce before the churning', 'dohaManuscripts'], // 8.6
      ['शिव का विषपान', 'Shiva drinks the poison', 'shiva'], // 8.7
      ['समुद्र मन्थन', 'Treasures of the ocean', 'dhanvantari'], // 8.8
      ['मोहिनी और अमृत', 'Mohini serves the nectar', 'dohaManuscripts'], // 8.9
      ['देवासुर संग्राम', 'The truce ends', 'upanishadScripture'], // 8.10
      ['इन्द्र की विजय', 'Indra prevails', 'dohaManuscripts'], // 8.11
      ['शिव और मोहिनी', 'Shiva beholds Mohini', 'shiv'], // 8.12
      ['आने वाले मनु', 'Manus yet to come', 'sun'], // 8.13
      ['मनु के कर्तव्य', 'Duties of a Manu', 'upanishadScripture'], // 8.14
      ['बलि की स्वर्ग विजय', 'Bali takes heaven', 'dohaManuscripts'], // 8.15
      ['अदिति का पयोव्रत', 'Aditi’s vow of milk', 'homeAarti'], // 8.16
      ['अदिति को वरदान', 'Vishnu’s promise to Aditi', 'vishnu'], // 8.17
      ['वामन का जन्म', 'The birth of Vamana', 'vamana'], // 8.18
      ['तीन पग भूमि', 'Three steps of land', 'dohaManuscripts'], // 8.19
      ['त्रिविक्रम रूप', 'Vamana spans the worlds', 'vamana'], // 8.20
      ['बलि का बन्धन', 'Bali bound', 'garudPuran'], // 8.21
      ['बलि का समर्पण', 'Bali offers his head', 'vamana'], // 8.22
      ['इन्द्र को स्वर्ग की वापसी', 'Indra’s realm restored', 'vishnu'], // 8.23
      ['मत्स्य अवतार', 'Matsya and the flood', 'matsya'], // 8.24
    ],
  },
  {
    heading: ['सूर्यवंश और चन्द्रवंश', 'Solar and lunar dynasties', 'ramaDarbar'],
    chapters: [
      ['सुद्युम्न और इला', 'Sudyumna and Ila', 'shiv'], // 9.1
      ['मनु के पुत्र', 'Manu’s sons', 'dohaManuscripts'], // 9.2
      ['सुकन्या और च्यवन', 'Sukanya and Chyavana', 'kathaAshram'], // 9.3
      ['अम्बरीष और दुर्वासा', 'Ambarisha and Durvasa', 'vishnu'], // 9.4
      ['दुर्वासा की रक्षा', 'Durvasa finds safety', 'homeAarti'], // 9.5
      ['सौभरि की कथा', 'Saubhari’s story', 'kathaAshram'], // 9.6
      ['मान्धाता का वंश', 'Mandhata’s line', 'dohaManuscripts'], // 9.7
      ['सगर के पुत्र', 'Sagara’s sons', 'upanishadScripture'], // 9.8
      ['भगीरथ और गंगा', 'Bhagiratha brings Ganga', 'ganga'], // 9.9
      ['श्रीराम की कथा', 'Rama’s journey', 'ramaHanuman'], // 9.10
      ['रामराज्य', 'The reign of Rama', 'ramaDarbar'], // 9.11
      ['कुश के वंशज', 'Kusha’s descendants', 'dohaManuscripts'], // 9.12
      ['निमि और मिथिला', 'Nimi and Mithila', 'upanishadScripture'], // 9.13
      ['पुरूरवा और उर्वशी', 'Pururavas and Urvashi', 'moon'], // 9.14
      ['परशुराम का पराक्रम', 'Parashurama’s valor', 'parashurama'], // 9.15
      ['जमदग्नि के पुत्र', 'The sons of Jamadagni', 'kathaAshram'], // 9.16
      ['पुरूरवा का वंश', 'The line of Pururavas', 'moon'], // 9.17
      ['ययाति का यौवन', 'Yayati regains his youth', 'dohaManuscripts'], // 9.18
      ['ययाति का वैराग्य', 'Yayati renounces desire', 'upanishadScripture'], // 9.19
      ['पूरु का वंश', 'Puru’s descendants', 'dohaManuscripts'], // 9.20
      ['भरत और रन्तिदेव', 'Bharata and Rantideva', 'kathaAshram'], // 9.21
      ['कुरुवंश', 'The Kuru line', 'bhishma'], // 9.22
      ['ययाति के वंशज', 'Yayati’s descendants', 'dohaManuscripts'], // 9.23
      ['यदुवंश में कृष्ण', 'Krishna in the Yadu line', 'bhagavatamKrishna'], // 9.24
    ],
  },
  {
    heading: ['श्रीकृष्ण की लीलाएँ', 'Krishna’s life and pastimes', 'bhagavatamKrishna'],
    chapters: [
      ['देवकी और वसुदेव', 'Devaki and Vasudeva', 'yamunaCrossing'], // 10.1
      ['गर्भस्थ कृष्ण की स्तुति', 'Prayers before Krishna’s birth', 'vishnu'], // 10.2
      ['श्रीकृष्ण जन्म', 'Krishna is born', 'yamunaCrossing'], // 10.3
      ['कंस और योगमाया', 'Kamsa faces Yogamaya', 'durgaLion'], // 10.4
      ['नन्द और वसुदेव', 'Nanda meets Vasudeva', 'braj'], // 10.5
      ['पूतना का उद्धार', 'The fate of Putana', 'child'], // 10.6
      ['तृणावर्त का अन्त', 'Krishna and the whirlwind', 'bhagavatamKrishna'], // 10.7
      ['मुख में ब्रह्माण्ड', 'The universe in a mouth', 'child'], // 10.8
      ['यशोदा और दामोदर', 'Yashoda binds Krishna', 'saptahEntry'], // 10.9
      ['यमलार्जुन का उद्धार', 'The twin trees fall', 'child'], // 10.10
      ['वृन्दावन में बाललीला', 'Childhood in Vrindavan', 'braj'], // 10.11
      ['अघासुर का अन्त', 'Krishna faces Aghasura', 'naga'], // 10.12
      ['ब्रह्मा और बछड़े', 'Brahma takes the calves', 'herd'], // 10.13
      ['ब्रह्मा की स्तुति', 'Brahma praises Krishna', 'flute'], // 10.14
      ['धेनुकासुर का वध', 'Balarama faces Dhenuka', 'balarama'], // 10.15
      ['कालिय दमन', 'Krishna subdues Kaliya', 'bhagavatamKrishna'], // 10.16
      ['कालिय की कथा', 'Why Kaliya came to Yamuna', 'naga'], // 10.17
      ['बलराम और प्रलम्ब', 'Balarama and Pralamba', 'balarama'], // 10.18
      ['दावानल से रक्षा', 'Rescue from the forest fire', 'herd'], // 10.19
      ['वर्षा और शरद', 'Rain and autumn in Vraja', 'braj'], // 10.20
      ['वेणुगीत', 'The song of the flute', 'flute'], // 10.21
      ['गोपियों का व्रत', 'The gopis’ vow', 'bhagavatamKrishna'], // 10.22
      ['यज्ञपत्नियों की भक्ति', 'The offering of food', 'herd'], // 10.23
      ['गोवर्धन पूजा', 'Worship at Govardhan', 'cow'], // 10.24
      ['गोवर्धन धारण', 'Krishna lifts Govardhan', 'govardhan'], // 10.25
      ['व्रजवासियों का विस्मय', 'Wonder in Vraja', 'braj'], // 10.26
      ['इन्द्र और सुरभि', 'Indra and Surabhi', 'cow'], // 10.27
      ['नन्द की रक्षा', 'Krishna rescues Nanda', 'bhagavatamKrishna'], // 10.28
      ['रास का आह्वान', 'The call to dance', 'flute'], // 10.29
      ['कृष्ण की खोज', 'The gopis look for Krishna', 'braj'], // 10.30
      ['गोपीगीत', 'The gopis sing of longing', 'radha'], // 10.31
      ['श्रीकृष्ण का पुनर्दर्शन', 'Krishna returns to the gopis', 'bhagavatamKrishna'], // 10.32
      ['महारास', 'The rasa dance', 'radha'], // 10.33
      ['शंखचूड़ का अन्त', 'The fall of Shankhachuda', 'braj'], // 10.34
      ['युगलगीत', 'Songs of the forest', 'flute'], // 10.35
      ['अरिष्टासुर का वध', 'The bull demon Arishta', 'bhagavatamKrishna'], // 10.36
      ['केशी और व्योमासुर', 'Keshi and Vyoma', 'herd'], // 10.37
      ['अक्रूर का व्रज आगमन', 'Akrura reaches Vraja', 'braj'], // 10.38
      ['अक्रूर को दर्शन', 'Akrura’s vision in the river', 'vishnu'], // 10.39
      ['अक्रूर की प्रार्थना', 'Akrura prays', 'homeAarti'], // 10.40
      ['मथुरा में प्रवेश', 'The brothers reach Mathura', 'balarama'], // 10.41
      ['धनुष भंग', 'Krishna breaks the bow', 'bhagavatamKrishna'], // 10.42
      ['कुवलयापीड से सामना', 'The elephant at the gate', 'dohaManuscripts'], // 10.43
      ['कंस का अन्त', 'The fall of Kamsa', 'bhagavatamKrishna'], // 10.44
      ['गुरुदक्षिणा', 'The teacher’s son returns', 'kathaAshram'], // 10.45
      ['उद्धव का व्रज आगमन', 'Uddhava visits Vraja', 'braj'], // 10.46
      ['भ्रमरगीत', 'The song to the bee', 'radha'], // 10.47
      ['कुब्जा और अक्रूर', 'Kubja and Akrura', 'bhagavatamKrishna'], // 10.48
      ['हस्तिनापुर में अक्रूर', 'Akrura in Hastinapura', 'dohaManuscripts'], // 10.49
      ['द्वारका की स्थापना', 'Founding Dwaraka', 'bhagavatamKrishna'], // 10.50
      ['मुचुकुन्द का उद्धार', 'Muchukunda awakens', 'upanishadScripture'], // 10.51
      ['रुक्मिणी का सन्देश', 'Rukmini sends word', 'dohaManuscripts'], // 10.52
      ['रुक्मिणी हरण', 'Krishna takes Rukmini away', 'bhagavatamKrishna'], // 10.53
      ['रुक्मिणी विवाह', 'Rukmini’s wedding', 'dohaManuscripts'], // 10.54
      ['प्रद्युम्न की वापसी', 'Pradyumna returns', 'upanishadScripture'], // 10.55
      ['स्यमन्तक मणि', 'The Syamantaka gem', 'bhagavatamKrishna'], // 10.56
      ['सत्राजित का अन्त', 'The death of Satrajit', 'dohaManuscripts'], // 10.57
      ['पाँच राजकुमारियों से विवाह', 'Five royal marriages', 'upanishadScripture'], // 10.58
      ['नरकासुर का वध', 'Krishna defeats Naraka', 'bhagavatamKrishna'], // 10.59
      ['रुक्मिणी से परिहास', 'A jest with Rukmini', 'dohaManuscripts'], // 10.60
      ['बलराम और रुक्मी', 'Balarama and Rukmi', 'balarama'], // 10.61
      ['उषा और अनिरुद्ध', 'Usha and Aniruddha', 'dohaManuscripts'], // 10.62
      ['बाणासुर से युद्ध', 'The battle with Bana', 'shiva'], // 10.63
      ['राजा नृग का उद्धार', 'King Nriga set free', 'cow'], // 10.64
      ['बलराम की व्रज यात्रा', 'Balarama returns to Vraja', 'balarama'], // 10.65
      ['पौण्ड्रक का दावा', 'Paundraka’s claim', 'bhagavatamKrishna'], // 10.66
      ['द्विविद का वध', 'Balarama faces Dvivida', 'balarama'], // 10.67
      ['साम्ब का विवाह', 'Samba’s wedding', 'dohaManuscripts'], // 10.68
      ['द्वारका में नारद', 'Narada visits Dwaraka', 'narada'], // 10.69
      ['कृष्ण की दिनचर्या', 'A day with Krishna', 'bhagavatamKrishna'], // 10.70
      ['इन्द्रप्रस्थ की यात्रा', 'Journey to Indraprastha', 'gitaSaar'], // 10.71
      ['जरासन्ध का अन्त', 'The defeat of Jarasandha', 'dohaManuscripts'], // 10.72
      ['राजाओं की मुक्ति', 'The captive kings go free', 'bhagavatamKrishna'], // 10.73
      ['राजसूय और शिशुपाल', 'Shishupala at the Rajasuya', 'upanishadScripture'], // 10.74
      ['मयसभा में दुर्योधन', 'Duryodhana in Maya’s hall', 'dohaManuscripts'], // 10.75
      ['शाल्व का आक्रमण', 'Shalva attacks Dwaraka', 'upanishadScripture'], // 10.76
      ['शाल्व का अन्त', 'Krishna defeats Shalva', 'bhagavatamKrishna'], // 10.77
      ['दन्तवक्र और रोमहरषण', 'Dantavakra and Romaharshana', 'dohaManuscripts'], // 10.78
      ['बलराम की तीर्थयात्रा', 'Balarama’s pilgrimage', 'balarama'], // 10.79
      ['सुदामा का आगमन', 'Sudama visits Krishna', 'bhagavatamKrishna'], // 10.80
      ['सुदामा की भेंट', 'Sudama’s offering', 'flute'], // 10.81
      ['कुरुक्षेत्र में पुनर्मिलन', 'Reunion at Kurukshetra', 'braj'], // 10.82
      ['द्रौपदी और कृष्ण की रानियाँ', 'Draupadi meets the queens', 'dohaManuscripts'], // 10.83
      ['कुरुक्षेत्र में ऋषि', 'Sages at Kurukshetra', 'kathaAshram'], // 10.84
      ['देवकी के पुत्रों की वापसी', 'Devaki’s sons return', 'bhagavatamKrishna'], // 10.85
      ['सुभद्रा हरण और मिथिला यात्रा', 'Subhadra and the Mithila visit', 'dohaManuscripts'], // 10.86
      ['वेदस्तुति', 'The Vedas sing in praise', 'upanishadScripture'], // 10.87
      ['शिव और वृकासुर', 'Shiva and Vrika', 'shiva'], // 10.88
      ['अर्जुन और ब्राह्मणपुत्र', 'Arjuna and the lost sons', 'gitaDialogue'], // 10.89
      ['द्वारका की श्री', 'The splendor of Dwaraka', 'bhagavatamKrishna'], // 10.90
    ],
  },
  {
    heading: ['उद्धव को उपदेश', 'Teachings for Uddhava', 'upanishadScripture'],
    chapters: [
      ['यदुवंश को शाप', 'The curse on the Yadus', 'kathaAshram'], // 11.1
      ['निमि और नौ योगी', 'Nimi meets nine yogis', 'upanishadScripture'], // 11.2
      ['माया से मुक्ति', 'Freedom from illusion', 'dohaManuscripts'], // 11.3
      ['द्रुमिल की अवतार-कथा', 'Drumila on the avatars', 'vishnu'], // 11.4
      ['वसुदेव को नारद की शिक्षा', 'Narada guides Vasudeva', 'narada'], // 11.5
      ['प्रभास की यात्रा', 'Journey to Prabhasa', 'bhagavatamKrishna'], // 11.6
      ['अवधूत के गुरु', 'The ascetic’s teachers', 'kathaAshram'], // 11.7
      ['पिंगला की कथा', 'Pingala’s story', 'dohaManuscripts'], // 11.8
      ['वैराग्य की शिक्षा', 'Lessons in detachment', 'upanishadScripture'], // 11.9
      ['कर्म और उसका फल', 'Action and its fruits', 'dohaManuscripts'], // 11.10
      ['बन्धन और मुक्ति', 'Bondage and freedom', 'bhagavatamKrishna'], // 11.11
      ['सत्संग की महिमा', 'The value of holy company', 'kathaAshram'], // 11.12
      ['हंसावतार का उपदेश', 'The swan’s teaching', 'upanishadScripture'], // 11.13
      ['ध्यान की विधि', 'How to meditate', 'flute'], // 11.14
      ['योग की सिद्धियाँ', 'Powers of yoga', 'dohaManuscripts'], // 11.15
      ['भगवान की विभूतियाँ', 'Divine manifestations', 'vishvarupa'], // 11.16
      ['वर्णाश्रम धर्म', 'Duties through life', 'kathaAshram'], // 11.17
      ['वानप्रस्थ और संन्यास', 'Retreat and renunciation', 'upanishadScripture'], // 11.18
      ['ज्ञान और विज्ञान', 'Knowledge and realization', 'bhagavatamKrishna'], // 11.19
      ['तीन योगमार्ग', 'Three paths of yoga', 'dohaManuscripts'], // 11.20
      ['वेद और आचरण', 'The Vedas and conduct', 'upanishadScripture'], // 11.21
      ['तत्त्वों की गणना', 'Counting the elements', 'dohaManuscripts'], // 11.22
      ['भिक्षुगीत', 'The mendicant’s song', 'kathaAshram'], // 11.23
      ['सांख्य का विवेचन', 'The Sankhya teaching', 'upanishadScripture'], // 11.24
      ['प्रकृति के तीन गुण', 'The three gunas', 'dohaManuscripts'], // 11.25
      ['ऐलगीत', 'Pururavas sings', 'moon'], // 11.26
      ['अर्चना की विधि', 'Worship of the divine image', 'homeAarti'], // 11.27
      ['ज्ञानयोग', 'The path of knowledge', 'upanishadScripture'], // 11.28
      ['भक्तियोग', 'The path of devotion', 'flute'], // 11.29
      ['यदुवंश का अन्त', 'The end of the Yadus', 'dohaManuscripts'], // 11.30
      ['श्रीकृष्ण का प्रस्थान', 'Krishna departs', 'bhagavatamKrishna'], // 11.31
    ],
  },
  {
    heading: ['कलियुग और भागवत महिमा', 'Kali Yuga and the Purana', 'kalki'],
    chapters: [
      ['कलियुग के राजा', 'Rulers of Kali Yuga', 'dohaManuscripts'], // 12.1
      ['कलियुग के लक्षण', 'Signs of Kali Yuga', 'kalki'], // 12.2
      ['भूमिगीत', 'Song of the Earth', 'cow'], // 12.3
      ['चार प्रकार के प्रलय', 'Four kinds of dissolution', 'vishnu'], // 12.4
      ['शुकदेव का अन्तिम उपदेश', 'Shuka’s final teaching', 'kathaAshram'], // 12.5
      ['परीक्षित और तक्षक', 'Parikshit and Takshaka', 'naga'], // 12.6
      ['पुराणों के लक्षण', 'What defines a Purana', 'dohaManuscripts'], // 12.7
      ['मार्कण्डेय की तपस्या', 'Markandeya’s austerities', 'kathaAshram'], // 12.8
      ['मार्कण्डेय को माया-दर्शन', 'Markandeya sees the deluge', 'vishnu'], // 12.9
      ['मार्कण्डेय को शिव का वरदान', 'Shiva blesses Markandeya', 'shiva'], // 12.10
      ['महापुरुष का स्वरूप', 'The form of the Great Being', 'vishvarupa'], // 12.11
      ['भागवत कथा का सार', 'The narrative in brief', 'upanishadScripture'], // 12.12
      ['भागवत की महिमा', 'The glory of the Bhagavatam', 'saptahEntry'], // 12.13
    ],
  },
];
