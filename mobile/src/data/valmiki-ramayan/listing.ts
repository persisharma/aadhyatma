import type { GranthArtKey } from '../granthListingArt';
import { valmikiSargaStarts } from './sargaStarts';
import { valmikiRamayanChaptersManifest } from './index';

// Short editorial navigation topics, in the order of the bundled recension.
// Keep titles independent of verse payloads and persisted Kanda offsets.
type Topic = readonly [hi: string, en: string, painting: GranthArtKey];
const topics: readonly (readonly Topic[])[] = [
  [
    ['नारद से प्रश्न', 'Valmiki asks Narada', 'narada'], // 1.1
    ['प्रथम श्लोक', 'The first shloka', 'valmiki'], // 1.2
    ['रामकथा का दर्शन', 'A vision of Rama’s life', 'dohaManuscripts'], // 1.3
    ['कुश और लव', 'Kusha and Lava', 'valmiki'], // 1.4
    ['अयोध्या नगरी', 'The city of Ayodhya', 'ramaDarbar'], // 1.5
    ['दशरथ का राज्य', 'Dasharatha’s kingdom', 'ramaDarbar'], // 1.6
    ['राजा के मन्त्री', 'The royal ministers', 'dohaManuscripts'], // 1.7
    ['अश्वमेध का संकल्प', 'A vow of sacrifice', 'homeAarti'], // 1.8
    ['ऋष्यशृंग की कथा', 'Rishyasringa’s story', 'kathaAshram'], // 1.9
    ['अंगदेश की वर्षा', 'Rain in Anga', 'kathaAshram'], // 1.10
    ['ऋष्यशृंग का स्वागत', 'Welcoming the sage', 'kathaAshram'], // 1.11
    ['यज्ञ की योजना', 'Planning the sacrifice', 'homeAarti'], // 1.12
    ['वसिष्ठ के निर्देश', 'Vasishtha’s instructions', 'kathaAshram'], // 1.13
    ['अश्वमेध यज्ञ', 'The horse sacrifice', 'homeAarti'], // 1.14
    ['देवताओं की प्रार्थना', 'The gods appeal to Vishnu', 'vishnu'], // 1.15
    ['दिव्य पायस', 'The divine offering', 'vishnu'], // 1.16
    ['वानरों का जन्म', 'The vanaras are born', 'hanumanHymns'], // 1.17
    ['रामजन्म', 'The birth of Rama', 'ramaDarbar'], // 1.18
    ['विश्वामित्र की माँग', 'Vishvamitra’s request', 'kathaVishvamitra'], // 1.19
    ['दशरथ की चिन्ता', 'Dasharatha’s fears', 'ramaDarbar'], // 1.20
    ['वसिष्ठ की सलाह', 'Vasishtha’s counsel', 'kathaAshram'], // 1.21
    ['बला और अतिबला', 'Bala and Atibala', 'kathaVishvamitra'], // 1.22
    ['कामदेव का आश्रम', 'The hermitage of Kama', 'shiva'], // 1.23
    ['ताड़का वन', 'Tataka’s forest', 'kathaVishvamitra'], // 1.24
    ['ताड़का का अतीत', 'Tataka’s past', 'kathaAshram'], // 1.25
    ['ताड़का का अन्त', 'The fall of Tataka', 'kathaVishvamitra'], // 1.26
    ['दिव्य अस्त्र', 'Divine gifts', 'kathaVishvamitra'], // 1.27
    ['अस्त्रों की निवृत्ति', 'Recalling the gifts', 'kathaVishvamitra'], // 1.28
    ['सिद्धाश्रम', 'The sacred hermitage', 'vamana'], // 1.29
    ['यज्ञ की रक्षा', 'Protecting the rite', 'kathaVishvamitra'], // 1.30
    ['मिथिला की राह', 'On the road to Mithila', 'kathaVishvamitra'], // 1.31
    ['कुशनाभ की कन्याएँ', 'Kushanabha’s daughters', 'dohaManuscripts'], // 1.32
    ['ब्रह्मदत्त का विवाह', 'Brahmadatta’s marriage', 'dohaManuscripts'], // 1.33
    ['कौशिकी की कथा', 'The story of Kaushiki', 'kathaVishvamitra'], // 1.34
    ['हिमवान की पुत्रियाँ', 'Himavan’s daughters', 'ganga'], // 1.35
    ['शिव और उमा', 'Shiva and Uma', 'parvati'], // 1.36
    ['कार्तिकेय जन्म', 'The birth of Kartikeya', 'ganga'], // 1.37
    ['राजा सगर', 'King Sagara', 'dohaManuscripts'], // 1.38
    ['यज्ञ के अश्व की खोज', 'The missing horse', 'homeAarti'], // 1.39
    ['कपिल और सगरपुत्र', 'Kapila and Sagara’s sons', 'kathaAshram'], // 1.40
    ['अंशुमान की खोज', 'Anshuman’s quest', 'garudPuran'], // 1.41
    ['भगीरथ का तप', 'Bhagiratha’s penance', 'ganga'], // 1.42
    ['शिव की जटाओं में गंगा', 'Ganga in Shiva’s locks', 'shiva'], // 1.43
    ['सगरपुत्रों का उद्धार', 'Redemption of Sagara’s sons', 'ganga'], // 1.44
    ['समुद्र मन्थन', 'The ocean churned', 'dhanvantari'], // 1.45
    ['दिति का व्रत', 'Diti’s vow', 'dohaManuscripts'], // 1.46
    ['मरुद्गण और विशाला', 'The Maruts and Vishala', 'dohaManuscripts'], // 1.47
    ['गौतम का आश्रम', 'Gautama’s hermitage', 'kathaAshram'], // 1.48
    ['अहल्या का उद्धार', 'Ahalya’s redemption', 'kathaAshram'], // 1.49
    ['जनक से भेंट', 'Meeting Janaka', 'kathaVishvamitra'], // 1.50
    ['विश्वामित्र का वंश', 'Vishvamitra’s lineage', 'kathaVishvamitra'], // 1.51
    ['वसिष्ठ का आतिथ्य', 'Vasishtha’s hospitality', 'cow'], // 1.52
    ['शबला की माँग', 'A request for Shabala', 'cow'], // 1.53
    ['शबला की पुकार', 'Shabala’s plea', 'cow'], // 1.54
    ['विश्वामित्र का संघर्ष', 'Vishvamitra’s struggle', 'kathaVishvamitra'], // 1.55
    ['ब्रह्मदण्ड का बल', 'The power of Brahma’s staff', 'kathaAshram'], // 1.56
    ['त्रिशंकु का संकल्प', 'Trishanku’s wish', 'kathaVishvamitra'], // 1.57
    ['त्रिशंकु को शाप', 'The curse on Trishanku', 'kathaAshram'], // 1.58
    ['त्रिशंकु का यज्ञ', 'A rite for Trishanku', 'kathaVishvamitra'], // 1.59
    ['त्रिशंकु का स्वर्ग', 'Trishanku’s heaven', 'kathaVishvamitra'], // 1.60
    ['शुनःशेप की कथा', 'The story of Shunahshepa', 'dohaManuscripts'], // 1.61
    ['शुनःशेप की रक्षा', 'Shunahshepa saved', 'kathaVishvamitra'], // 1.62
    ['मेनका और तपस्या', 'Menaka and the sage', 'kathaAshram'], // 1.63
    ['रम्भा का प्रसंग', 'The encounter with Rambha', 'kathaVishvamitra'], // 1.64
    ['ब्रह्मर्षि विश्वामित्र', 'Vishvamitra becomes a Brahmarshi', 'kathaVishvamitra'], // 1.65
    ['शिवधनुष की कथा', 'The bow of Shiva', 'shiva'], // 1.66
    ['धनुष भंग', 'The bow breaks', 'ramaDarbar'], // 1.67
    ['अयोध्या को सन्देश', 'A message to Ayodhya', 'dohaManuscripts'], // 1.68
    ['मिथिला में दशरथ', 'Dasharatha in Mithila', 'ramaDarbar'], // 1.69
    ['इक्ष्वाकु वंश', 'The line of Ikshvaku', 'sun'], // 1.70
    ['जनक का वंश', 'Janaka’s lineage', 'dohaManuscripts'], // 1.71
    ['विवाह की तैयारी', 'Wedding preparations', 'kathaAshram'], // 1.72
    ['सीता राम विवाह', 'Sita and Rama marry', 'ramaDarbar'], // 1.73
    ['परशुराम का आगमन', 'Parashurama arrives', 'parashurama'], // 1.74
    ['दो धनुषों की कथा', 'The tale of two bows', 'parashurama'], // 1.75
    ['परशुराम की विदाई', 'Parashurama departs', 'parashurama'], // 1.76
    ['अयोध्या वापसी', 'Return to Ayodhya', 'ramaDarbar'], // 1.77
  ],
  [
    ['श्रीराम के गुण', 'Rama’s virtues', 'ramaDarbar'], // 2.1
    ['दशरथ का प्रस्ताव', 'Dasharatha’s proposal', 'ramaDarbar'], // 2.2
    ['राज्याभिषेक की आज्ञा', 'The royal decree', 'ramaDarbar'], // 2.3
    ['पिता का परामर्श', 'A father’s advice', 'ramaDarbar'], // 2.4
    ['वसिष्ठ और राम', 'Vasishtha visits Rama', 'kathaAshram'], // 2.5
    ['उत्सव की तैयारी', 'Ayodhya prepares', 'homeAarti'], // 2.6
    ['मन्थरा का समाचार', 'Manthara brings news', 'dohaManuscripts'], // 2.7
    ['कैकेयी का संशय', 'Kaikeyi’s doubts', 'dohaManuscripts'], // 2.8
    ['मन्थरा की योजना', 'Manthara’s plan', 'dohaManuscripts'], // 2.9
    ['कोपभवन', 'The chamber of anger', 'ramaDarbar'], // 2.10
    ['कैकेयी के दो वर', 'Kaikeyi’s two boons', 'dohaManuscripts'], // 2.11
    ['दशरथ का शोक', 'Dasharatha grieves', 'ramaDarbar'], // 2.12
    ['राजा की विनती', 'The king’s plea', 'dohaManuscripts'], // 2.13
    ['अभिषेक की सुबह', 'Dawn of the coronation', 'sun'], // 2.14
    ['वसिष्ठ और सुमन्त्र', 'Vasishtha and Sumantra', 'kathaAshram'], // 2.15
    ['राम को बुलावा', 'Rama is summoned', 'ramaDarbar'], // 2.16
    ['राजमार्ग पर राम', 'Rama on the royal road', 'ramaDarbar'], // 2.17
    ['कैकेयी की आज्ञा', 'Kaikeyi’s command', 'dohaManuscripts'], // 2.18
    ['राम की स्वीकृति', 'Rama accepts exile', 'ramaDarbar'], // 2.19
    ['कौसल्या का शोक', 'Kausalya’s sorrow', 'ramaDarbar'], // 2.20
    ['लक्ष्मण का आक्रोश', 'Lakshmana protests', 'dohaManuscripts'], // 2.21
    ['राम का धैर्य', 'Rama stands firm', 'upanishadScripture'], // 2.22
    ['दैव और पुरुषार्थ', 'Destiny and effort', 'dohaManuscripts'], // 2.23
    ['माता से विदा', 'Farewell to Mother', 'ramaDarbar'], // 2.24
    ['कौसल्या का आशीर्वाद', 'Kausalya’s blessing', 'homeAarti'], // 2.25
    ['सीता को समाचार', 'Rama tells Sita', 'ramaDarbar'], // 2.26
    ['सीता का आग्रह', 'Sita’s request', 'ramaDarbar'], // 2.27
    ['वन के कष्ट', 'Hardships of the forest', 'kathaAshram'], // 2.28
    ['सीता का निश्चय', 'Sita’s resolve', 'ramaDarbar'], // 2.29
    ['साथ चलने की अनुमति', 'Rama agrees', 'ramaDarbar'], // 2.30
    ['लक्ष्मण का संकल्प', 'Lakshmana’s resolve', 'dohaManuscripts'], // 2.31
    ['राम का दान', 'Rama gives away his wealth', 'cow'], // 2.32
    ['नगरवासियों की व्यथा', 'The people’s sorrow', 'ramaDarbar'], // 2.33
    ['राजा से विदा', 'Farewell to the king', 'ramaDarbar'], // 2.34
    ['सुमन्त्र का विरोध', 'Sumantra objects', 'dohaManuscripts'], // 2.35
    ['वनयात्रा की व्यवस्था', 'Arranging the journey', 'ramaDarbar'], // 2.36
    ['वल्कल धारण', 'Robes of bark', 'dohaManuscripts'], // 2.37
    ['दशरथ की वेदना', 'Dasharatha’s anguish', 'ramaDarbar'], // 2.38
    ['सुमित्रा का सन्देश', 'Sumitra’s counsel', 'ramaDarbar'], // 2.39
    ['अयोध्या से प्रस्थान', 'Leaving Ayodhya', 'ramaDarbar'], // 2.40
    ['सूनी अयोध्या', 'The silent city', 'sun'], // 2.41
    ['दशरथ का विलाप', 'The king laments', 'ramaDarbar'], // 2.42
    ['कौसल्या की पीड़ा', 'Kausalya’s pain', 'dohaManuscripts'], // 2.43
    ['सुमित्रा का ढाढ़स', 'Sumitra comforts Kausalya', 'ramaDarbar'], // 2.44
    ['राम के पीछे प्रजा', 'The citizens follow Rama', 'dohaManuscripts'], // 2.45
    ['तमसा तट की रात', 'Night on the Tamasa', 'moon'], // 2.46
    ['प्रजा का जागना', 'The people awaken', 'sun'], // 2.47
    ['नगर में शोक', 'Mourning in the city', 'dohaManuscripts'], // 2.48
    ['कोसल से विदा', 'Farewell to Kosala', 'sun'], // 2.49
    ['गुह से भेंट', 'Meeting Guha', 'ganga'], // 2.50
    ['गुह और लक्ष्मण', 'Guha and Lakshmana', 'moon'], // 2.51
    ['गंगा पार', 'Crossing the Ganga', 'ganga'], // 2.52
    ['वन में पहली रात', 'First night in the forest', 'moon'], // 2.53
    ['भरद्वाज का आश्रम', 'Bharadwaja’s hermitage', 'kathaAshram'], // 2.54
    ['यमुना पार', 'Crossing the Yamuna', 'dohaManuscripts'], // 2.55
    ['चित्रकूट में कुटी', 'A hut in Chitrakuta', 'valmiki'], // 2.56
    ['सुमन्त्र की वापसी', 'Sumantra returns', 'ramaDarbar'], // 2.57
    ['राम का सन्देश', 'Rama’s message', 'dohaManuscripts'], // 2.58
    ['राजा का पश्चात्ताप', 'The king’s regret', 'ramaDarbar'], // 2.59
    ['सुमन्त्र की सान्त्वना', 'Sumantra offers comfort', 'dohaManuscripts'], // 2.60
    ['कौसल्या का उलाहना', 'Kausalya reproaches the king', 'ramaDarbar'], // 2.61
    ['शोक और क्षमा', 'Grief and forgiveness', 'upanishadScripture'], // 2.62
    ['दशरथ की पुरानी भूल', 'Dasharatha recalls his mistake', 'dohaManuscripts'], // 2.63
    ['तपस्वी का शाप', 'The ascetic’s curse', 'kathaAshram'], // 2.64
    ['दशरथ का निधन', 'Dasharatha passes away', 'sun'], // 2.65
    ['रानियों का शोक', 'The queens mourn', 'ramaDarbar'], // 2.66
    ['राजसभा की चिन्ता', 'The council’s concern', 'kathaAshram'], // 2.67
    ['केकय को दूत', 'Messengers to Kekaya', 'dohaManuscripts'], // 2.68
    ['भरत का स्वप्न', 'Bharata’s dream', 'moon'], // 2.69
    ['भरत को बुलावा', 'Bharata is summoned', 'dohaManuscripts'], // 2.70
    ['भरत की अयोध्या यात्रा', 'Bharata travels home', 'sun'], // 2.71
    ['भरत और कैकेयी', 'Bharata meets Kaikeyi', 'ramaDarbar'], // 2.72
    ['भरत का रोष', 'Bharata’s anger', 'dohaManuscripts'], // 2.73
    ['सुरभि का दृष्टान्त', 'The story of Surabhi', 'cow'], // 2.74
    ['कौसल्या और भरत', 'Kausalya meets Bharata', 'ramaDarbar'], // 2.75
    ['दशरथ की अन्त्येष्टि', 'Dasharatha’s last rites', 'homeAarti'], // 2.76
    ['दोनों भाइयों का शोक', 'Two brothers mourn', 'dohaManuscripts'], // 2.77
    ['शत्रुघ्न और मन्थरा', 'Shatrughna and Manthara', 'ramaDarbar'], // 2.78
    ['भरत का निर्णय', 'Bharata’s decision', 'dohaManuscripts'], // 2.79
    ['मार्ग की तैयारी', 'Preparing the road', 'sun'], // 2.80
    ['भरत की सभा', 'Bharata’s council', 'ramaDarbar'], // 2.81
    ['राम को लौटाने का प्रण', 'A pledge to bring Rama back', 'ramaDarbar'], // 2.82
    ['गंगा तट पर भरत', 'Bharata reaches the Ganga', 'ganga'], // 2.83
    ['गुह का संशय', 'Guha’s doubts', 'ganga'], // 2.84
    ['भरत से गुह की भेंट', 'Guha meets Bharata', 'ganga'], // 2.85
    ['गुह का वृत्तान्त', 'Guha recalls the night', 'moon'], // 2.86
    ['राम का विश्राम स्थल', 'Where Rama rested', 'dohaManuscripts'], // 2.87
    ['कुश की शय्या', 'A bed of grass', 'moon'], // 2.88
    ['भरत का गंगा पार करना', 'Bharata crosses the Ganga', 'ganga'], // 2.89
    ['भरद्वाज से भेंट', 'Meeting Bharadwaja', 'kathaAshram'], // 2.90
    ['भरद्वाज का आतिथ्य', 'Bharadwaja’s hospitality', 'kathaAshram'], // 2.91
    ['चित्रकूट का मार्ग', 'The way to Chitrakuta', 'kathaAshram'], // 2.92
    ['चित्रकूट के निकट', 'Approaching Chitrakuta', 'sun'], // 2.93
    ['चित्रकूट की शोभा', 'The beauty of Chitrakuta', 'dohaManuscripts'], // 2.94
    ['मन्दाकिनी तट', 'Beside the Mandakini', 'ganga'], // 2.95
    ['लक्ष्मण की आशंका', 'Lakshmana’s suspicion', 'dohaManuscripts'], // 2.96
    ['राम का विश्वास', 'Rama trusts Bharata', 'upanishadScripture'], // 2.97
    ['कुटी की खोज', 'Finding the hut', 'kathaAshram'], // 2.98
    ['राम भरत मिलन', 'The brothers reunite', 'ramaDarbar'], // 2.99
    ['राजधर्म के प्रश्न', 'Questions on kingship', 'upanishadScripture'], // 2.100
    ['भरत की प्रार्थना', 'Bharata’s appeal', 'dohaManuscripts'], // 2.101
    ['पिता के निधन का समाचार', 'News of their father', 'ramaDarbar'], // 2.102
    ['पिता को जलांजलि', 'An offering for their father', 'ganga'], // 2.103
    ['माताओं से मिलन', 'Reunion with the queens', 'ramaDarbar'], // 2.104
    ['जीवन की अनित्यता', 'The passing nature of life', 'upanishadScripture'], // 2.105
    ['भरत का अनुनय', 'Bharata pleads again', 'dohaManuscripts'], // 2.106
    ['पिता के वचन का मान', 'Honoring a promise', 'upanishadScripture'], // 2.107
    ['जाबालि का तर्क', 'Jabali’s argument', 'kathaAshram'], // 2.108
    ['सत्य की महिमा', 'The worth of truth', 'upanishadScripture'], // 2.109
    ['वंश का इतिहास', 'History of the royal line', 'sun'], // 2.110
    ['वसिष्ठ की सलाह', 'Vasishtha advises Rama', 'kathaAshram'], // 2.111
    ['राम की पादुकाएँ', 'Rama’s sandals', 'ramaDarbar'], // 2.112
    ['भरद्वाज के पास वापसी', 'Return to Bharadwaja', 'kathaAshram'], // 2.113
    ['अयोध्या का सूनापन', 'Ayodhya without Rama', 'moon'], // 2.114
    ['नन्दिग्राम में भरत', 'Bharata in Nandigrama', 'dohaManuscripts'], // 2.115
    ['ऋषियों का प्रस्थान', 'The sages move on', 'kathaAshram'], // 2.116
    ['अत्रि और अनसूया', 'Atri and Anasuya', 'kathaAshram'], // 2.117
    ['सीता की विवाह-कथा', 'Sita recalls her wedding', 'ramaDarbar'], // 2.118
    ['आश्रम से विदा', 'Leaving the hermitage', 'kathaAshram'], // 2.119
  ],
  [
    ['दण्डकारण्य के आश्रम', 'Hermitages of Dandaka', 'kathaAshram'], // 3.1
    ['विराध से भेंट', 'Encounter with Viradha', 'forest'], // 3.2
    ['विराध का संघर्ष', 'Viradha’s challenge', 'forest'], // 3.3
    ['विराध की मुक्ति', 'Viradha freed', 'forest'], // 3.4
    ['शरभंग के दर्शन', 'Visiting Sharabhanga', 'kathaAshram'], // 3.5
    ['ऋषियों की प्रार्थना', 'The sages seek help', 'kathaAshram'], // 3.6
    ['सुतीक्ष्ण का स्वागत', 'Sutikshna welcomes Rama', 'kathaAshram'], // 3.7
    ['आश्रमों की यात्रा', 'A journey to the hermitages', 'forest'], // 3.8
    ['सीता की सलाह', 'Sita’s counsel', 'forest'], // 3.9
    ['राम की प्रतिज्ञा', 'Rama’s pledge', 'brothers'], // 3.10
    ['अगस्त्य की कथा', 'The story of Agastya', 'kathaAshram'], // 3.11
    ['अगस्त्य से भेंट', 'Meeting Agastya', 'kathaAshram'], // 3.12
    ['पंचवटी का मार्ग', 'The road to Panchavati', 'forest'], // 3.13
    ['जटायु का परिचय', 'Jatayu introduces himself', 'dohaManuscripts'], // 3.14
    ['पंचवटी में कुटी', 'A hut in Panchavati', 'forest'], // 3.15
    ['हेमन्त ऋतु', 'Winter in the forest', 'forest'], // 3.16
    ['शूर्पणखा का आगमन', 'Shurpanakha arrives', 'forest'], // 3.17
    ['शूर्पणखा का क्रोध', 'Shurpanakha’s anger', 'brothers'], // 3.18
    ['खर से शिकायत', 'A complaint to Khara', 'dohaManuscripts'], // 3.19
    ['चौदह राक्षस', 'Fourteen rakshasas', 'brothers'], // 3.20
    ['शूर्पणखा का विलाप', 'Shurpanakha laments', 'dohaManuscripts'], // 3.21
    ['खर की सेना', 'Khara’s army', 'brothers'], // 3.22
    ['अशुभ संकेत', 'Ominous signs', 'sun'], // 3.23
    ['राम की तैयारी', 'Rama prepares', 'brothers'], // 3.24
    ['जनस्थान का युद्ध', 'Battle at Janasthana', 'dohaManuscripts'], // 3.25
    ['दूषण का अन्त', 'The fall of Dushana', 'brothers'], // 3.26
    ['त्रिशिरा का सामना', 'Facing Trishiras', 'dohaManuscripts'], // 3.27
    ['खर का आक्रमण', 'Khara attacks', 'brothers'], // 3.28
    ['राम और खर का संवाद', 'Rama confronts Khara', 'brothers'], // 3.29
    ['खर का अन्त', 'Khara falls', 'dohaManuscripts'], // 3.30
    ['अकम्पन की सूचना', 'Akampana reports', 'dohaManuscripts'], // 3.31
    ['रावण के दरबार में', 'In Ravana’s court', 'dohaManuscripts'], // 3.32
    ['शूर्पणखा का उलाहना', 'Shurpanakha reproaches Ravana', 'dohaManuscripts'], // 3.33
    ['सीता का वर्णन', 'Shurpanakha describes Sita', 'forest'], // 3.34
    ['मारीच के पास रावण', 'Ravana visits Maricha', 'dohaManuscripts'], // 3.35
    ['रावण की योजना', 'Ravana’s plan', 'dohaManuscripts'], // 3.36
    ['मारीच की चेतावनी', 'Maricha’s warning', 'kathaAshram'], // 3.37
    ['मारीच की स्मृति', 'Maricha recalls Rama', 'kathaVishvamitra'], // 3.38
    ['दण्डक वन की घटना', 'An encounter in Dandaka', 'forest'], // 3.39
    ['रावण की धमकी', 'Ravana’s threat', 'dohaManuscripts'], // 3.40
    ['मारीच का निर्णय', 'Maricha decides', 'dohaManuscripts'], // 3.41
    ['स्वर्णमृग', 'The golden deer', 'forest'], // 3.42
    ['सीता का अनुरोध', 'Sita’s request', 'forest'], // 3.43
    ['मारीच की पुकार', 'Maricha’s cry', 'brothers'], // 3.44
    ['लक्ष्मण का प्रस्थान', 'Lakshmana leaves the hut', 'forest'], // 3.45
    ['वेश बदलकर रावण', 'Ravana in disguise', 'dohaManuscripts'], // 3.46
    ['सीता का परिचय', 'Sita tells her story', 'forest'], // 3.47
    ['रावण का प्रस्ताव', 'Ravana’s proposal', 'dohaManuscripts'], // 3.48
    ['सीताहरण', 'Sita’s abduction', 'forest'], // 3.49
    ['जटायु की चुनौती', 'Jatayu intervenes', 'dohaManuscripts'], // 3.50
    ['जटायु का पराक्रम', 'Jatayu’s courage', 'dohaManuscripts'], // 3.51
    ['आकाशमार्ग से लंका', 'Through the sky to Lanka', 'dohaManuscripts'], // 3.52
    ['सीता की फटकार', 'Sita rebukes Ravana', 'forest'], // 3.53
    ['सीता के आभूषण', 'Sita drops her jewels', 'dohaManuscripts'], // 3.54
    ['लंका का वैभव', 'The splendor of Lanka', 'dohaManuscripts'], // 3.55
    ['सीता का उत्तर', 'Sita’s reply', 'forest'], // 3.56
    ['राम की आशंका', 'Rama fears the worst', 'brothers'], // 3.57
    ['सूनी कुटी', 'The empty hut', 'brothers'], // 3.58
    ['लक्ष्मण का वृत्तान्त', 'Lakshmana explains', 'brothers'], // 3.59
    ['वृक्षों से प्रश्न', 'Rama questions the trees', 'forest'], // 3.60
    ['राम का विलाप', 'Rama laments', 'brothers'], // 3.61
    ['वन में खोज', 'Searching the forest', 'brothers'], // 3.62
    ['सीता का स्मरण', 'Remembering Sita', 'forest'], // 3.63
    ['गोदावरी तट पर खोज', 'Clues by the Godavari', 'brothers'], // 3.64
    ['लक्ष्मण का सान्त्वना-वचन', 'Lakshmana offers comfort', 'brothers'], // 3.65
    ['धैर्य की सीख', 'A plea for patience', 'brothers'], // 3.66
    ['घायल जटायु', 'Finding Jatayu', 'brothers'], // 3.67
    ['जटायु का अन्तिम संस्कार', 'Last rites for Jatayu', 'homeAarti'], // 3.68
    ['कबन्ध का सामना', 'The encounter with Kabandha', 'brothers'], // 3.69
    ['कबन्ध से मुक्ति', 'Escaping Kabandha', 'brothers'], // 3.70
    ['कबन्ध का पूर्वरूप', 'Kabandha’s past', 'dohaManuscripts'], // 3.71
    ['सुग्रीव का पता', 'News of Sugriva', 'brothers'], // 3.72
    ['पम्पा का मार्ग', 'The way to Pampa', 'forest'], // 3.73
    ['शबरी की भक्ति', 'Shabari’s devotion', 'kathaAshram'], // 3.74
    ['पम्पा सरोवर', 'Lake Pampa', 'brothers'], // 3.75
  ],
  [
    ['पम्पा पर विरह', 'Longing beside Pampa', 'brothers'], // 4.1
    ['सुग्रीव की शंका', 'Sugriva’s fears', 'dohaManuscripts'], // 4.2
    ['हनुमान से प्रथम भेंट', 'First meeting with Hanuman', 'ramaHanuman'], // 4.3
    ['सुग्रीव की ओर', 'Onward to Sugriva', 'trio'], // 4.4
    ['अग्नि साक्षी मैत्री', 'Friendship sealed by fire', 'homeAarti'], // 4.5
    ['सीता के आभूषण', 'Sita’s ornaments', 'dohaManuscripts'], // 4.6
    ['सुग्रीव का आश्वासन', 'Sugriva offers hope', 'brothers'], // 4.7
    ['सहायता का वचन', 'A promise of help', 'dohaManuscripts'], // 4.8
    ['बालि और मायावी', 'Vali and Mayavi', 'dohaManuscripts'], // 4.9
    ['भाइयों का विवाद', 'The brothers’ dispute', 'dohaManuscripts'], // 4.10
    ['दुन्दुभि की कथा', 'The tale of Dundubhi', 'brothers'], // 4.11
    ['सात साल वृक्ष', 'Seven sala trees', 'brothers'], // 4.12
    ['सप्तजन आश्रम', 'The hermitage of seven sages', 'kathaAshram'], // 4.13
    ['सुग्रीव की चुनौती', 'Sugriva challenges Vali', 'dohaManuscripts'], // 4.14
    ['तारा की सलाह', 'Tara’s counsel', 'dohaManuscripts'], // 4.15
    ['बालि और सुग्रीव का युद्ध', 'The brothers fight', 'brothers'], // 4.16
    ['बालि के प्रश्न', 'Vali questions Rama', 'dohaManuscripts'], // 4.17
    ['राम का धर्म-विचार', 'Rama explains dharma', 'upanishadScripture'], // 4.18
    ['तारा का आगमन', 'Tara arrives', 'dohaManuscripts'], // 4.19
    ['तारा का विलाप', 'Tara’s lament', 'dohaManuscripts'], // 4.20
    ['हनुमान की सान्त्वना', 'Hanuman comforts Tara', 'hanumanHymns'], // 4.21
    ['बालि का अन्तिम सन्देश', 'Vali’s last words', 'dohaManuscripts'], // 4.22
    ['अंगद का शोक', 'Angada grieves', 'dohaManuscripts'], // 4.23
    ['सुग्रीव का पश्चात्ताप', 'Sugriva’s remorse', 'dohaManuscripts'], // 4.24
    ['बालि की अन्त्येष्टि', 'Vali’s last rites', 'homeAarti'], // 4.25
    ['सुग्रीव का राज्याभिषेक', 'Sugriva is crowned', 'dohaManuscripts'], // 4.26
    ['प्रस्रवण पर्वत', 'Mount Prasravana', 'brothers'], // 4.27
    ['वर्षा ऋतु', 'The rains begin', 'brothers'], // 4.28
    ['हनुमान ने वचन याद दिलाया', 'Hanuman’s reminder', 'hanumanHymns'], // 4.29
    ['शरद में प्रतीक्षा', 'Waiting in autumn', 'brothers'], // 4.30
    ['लक्ष्मण का रोष', 'Lakshmana’s anger', 'brothers'], // 4.31
    ['सुग्रीव को परामर्श', 'Advice for Sugriva', 'hanumanHymns'], // 4.32
    ['तारा और लक्ष्मण', 'Tara meets Lakshmana', 'dohaManuscripts'], // 4.33
    ['लक्ष्मण का उलाहना', 'Lakshmana reproaches Sugriva', 'dohaManuscripts'], // 4.34
    ['तारा का उत्तर', 'Tara’s reply', 'dohaManuscripts'], // 4.35
    ['सुग्रीव की क्षमा-याचना', 'Sugriva asks forgiveness', 'dohaManuscripts'], // 4.36
    ['वानरों को बुलावा', 'Summoning the vanaras', 'hanumanHymns'], // 4.37
    ['राम से सुग्रीव की भेंट', 'Sugriva meets Rama again', 'trio'], // 4.38
    ['वानर सेना का आगमन', 'The vanaras assemble', 'trio'], // 4.39
    ['पूर्व दिशा में खोज', 'The eastern search', 'sun'], // 4.40
    ['दक्षिण दिशा में खोज', 'The southern search', 'hanumanHymns'], // 4.41
    ['पश्चिम दिशा में खोज', 'The western search', 'dohaManuscripts'], // 4.42
    ['उत्तर दिशा में खोज', 'The northern search', 'dohaManuscripts'], // 4.43
    ['हनुमान को मुद्रिका', 'Rama gives Hanuman his ring', 'ramaHanuman'], // 4.44
    ['वानरों का प्रस्थान', 'The search parties depart', 'hanumanHymns'], // 4.45
    ['सुग्रीव का भूज्ञान', 'Sugriva describes the earth', 'dohaManuscripts'], // 4.46
    ['तीन दलों की वापसी', 'Three parties return', 'brothers'], // 4.47
    ['दक्षिण में भटकाव', 'Wandering in the south', 'hanumanHymns'], // 4.48
    ['अंगद का उत्साह', 'Angada rallies the search', 'dohaManuscripts'], // 4.49
    ['रहस्यमयी गुफा', 'The mysterious cave', 'hanumanHymns'], // 4.50
    ['स्वयंप्रभा का परिचय', 'Meeting Svayamprabha', 'kathaAshram'], // 4.51
    ['गुफा से बाहर', 'Leaving the cave', 'hanumanHymns'], // 4.52
    ['अंगद की चिन्ता', 'Angada’s dilemma', 'dohaManuscripts'], // 4.53
    ['अंगद को हनुमान की सलाह', 'Hanuman advises Angada', 'hanumanHymns'], // 4.54
    ['उपवास का निश्चय', 'A vow to fast', 'dohaManuscripts'], // 4.55
    ['सम्पाति का आगमन', 'Sampati arrives', 'dohaManuscripts'], // 4.56
    ['जटायु का समाचार', 'News of Jatayu', 'dohaManuscripts'], // 4.57
    ['सीता का पता', 'Sampati locates Sita', 'sundarkand'], // 4.58
    ['सुपार्श्व का वृत्तान्त', 'Suparshva’s account', 'dohaManuscripts'], // 4.59
    ['सम्पाति और निशाकर', 'Sampati and Nishakara', 'kathaAshram'], // 4.60
    ['सूर्य की ओर उड़ान', 'Flight toward the sun', 'sun'], // 4.61
    ['मुनि का वचन', 'The sage’s prediction', 'kathaAshram'], // 4.62
    ['सम्पाति को पंख मिले', 'Sampati’s wings return', 'dohaManuscripts'], // 4.63
    ['समुद्र तट पर विचार', 'A council on the shore', 'sundarkand'], // 4.64
    ['छलाँग की सामर्थ्य', 'Who can cross the ocean?', 'hanumanHymns'], // 4.65
    ['हनुमान का बाल्यकाल', 'Hanuman’s childhood', 'sun'], // 4.66
    ['हनुमान का संकल्प', 'Hanuman resolves to leap', 'sundarkand'], // 4.67
  ],
  [
    ['सागर लंघन', 'Crossing the ocean', 'sundarkand'], // 5.1
    ['लंका का दर्शन', 'First sight of Lanka', 'sundarkand'], // 5.2
    ['लंका में प्रवेश', 'Entering Lanka', 'hanumanHymns'], // 5.3
    ['रात्रि में खोज', 'Searching by night', 'hanumanHymns'], // 5.4
    ['चन्द्रोदय', 'Moonrise over Lanka', 'moon'], // 5.5
    ['रावण का भवन', 'Ravana’s palace', 'hanumanHymns'], // 5.6
    ['महल का वैभव', 'Splendor of the palace', 'dohaManuscripts'], // 5.7
    ['पुष्पक विमान', 'The Pushpaka chariot', 'dohaManuscripts'], // 5.8
    ['अन्तःपुर में खोज', 'Inside the royal chambers', 'hanumanHymns'], // 5.9
    ['मन्दोदरी का दर्शन', 'A glimpse of Mandodari', 'dohaManuscripts'], // 5.10
    ['हनुमान का विचार', 'Hanuman reflects', 'hanumanHymns'], // 5.11
    ['सीता की खोज में निराशा', 'A fruitless search', 'hanumanHymns'], // 5.12
    ['हनुमान की प्रार्थना', 'Hanuman prays', 'homeAarti'], // 5.13
    ['अशोक वाटिका', 'The Ashoka grove', 'hanumanHymns'], // 5.14
    ['सीता का दर्शन', 'Hanuman sees Sita', 'hanumanSita'], // 5.15
    ['हनुमान की करुणा', 'Hanuman’s compassion', 'ashoka'], // 5.16
    ['राक्षसियों का पहरा', 'Sita’s guards', 'dohaManuscripts'], // 5.17
    ['रावण का आगमन', 'Ravana arrives', 'dohaManuscripts'], // 5.18
    ['सीता की व्यथा', 'Sita’s distress', 'ashoka'], // 5.19
    ['रावण का प्रलोभन', 'Ravana’s enticement', 'dohaManuscripts'], // 5.20
    ['सीता की दृढ़ता', 'Sita stands firm', 'ashoka'], // 5.21
    ['रावण की धमकी', 'Ravana’s threat', 'dohaManuscripts'], // 5.22
    ['राक्षसियों का आग्रह', 'The guards press Sita', 'dohaManuscripts'], // 5.23
    ['सीता का निश्चय', 'Sita’s resolve', 'ashoka'], // 5.24
    ['विरह का दुःख', 'The pain of separation', 'ashoka'], // 5.25
    ['राम की प्रतीक्षा', 'Waiting for Rama', 'ashoka'], // 5.26
    ['त्रिजटा का स्वप्न', 'Trijata’s dream', 'moon'], // 5.27
    ['सीता का विलाप', 'Sita laments', 'ashoka'], // 5.28
    ['शुभ शकुन', 'Signs of hope', 'sun'], // 5.29
    ['हनुमान का निर्णय', 'Hanuman decides to speak', 'hanumanHymns'], // 5.30
    ['रामकथा का गान', 'Hanuman recounts Rama’s life', 'hanumanSita'], // 5.31
    ['सीता का आश्चर्य', 'Sita’s surprise', 'ashoka'], // 5.32
    ['प्रथम संवाद', 'The first exchange', 'hanumanSita'], // 5.33
    ['सीता का संशय', 'Sita’s doubt', 'ashoka'], // 5.34
    ['राम के लक्षण', 'Hanuman describes Rama', 'hanumanSita'], // 5.35
    ['राम की मुद्रिका', 'Rama’s ring', 'hanumanSita'], // 5.36
    ['हनुमान का प्रस्ताव', 'Hanuman offers rescue', 'ashoka'], // 5.37
    ['काक की कथा', 'The story of the crow', 'hanumanSita'], // 5.38
    ['सीता को आश्वासन', 'Hope for Sita', 'ashoka'], // 5.39
    ['चूड़ामणि और सन्देश', 'The jewel and the message', 'hanumanSita'], // 5.40
    ['वाटिका का विध्वंस', 'The grove laid waste', 'hanumanHymns'], // 5.41
    ['किंकरों का सामना', 'Facing the Kinkaras', 'hanumanHymns'], // 5.42
    ['चैत्य प्रासाद', 'The sanctuary', 'hanumanHymns'], // 5.43
    ['जम्बुमाली का अन्त', 'Jambumali falls', 'dohaManuscripts'], // 5.44
    ['मन्त्रियों के पुत्र', 'The ministers’ sons', 'dohaManuscripts'], // 5.45
    ['पाँच सेनापति', 'The five commanders', 'hanumanHymns'], // 5.46
    ['अक्ष से युद्ध', 'Hanuman faces Aksha', 'hanumanHymns'], // 5.47
    ['इन्द्रजित का बन्धन', 'Indrajit captures Hanuman', 'dohaManuscripts'], // 5.48
    ['रावण की सभा', 'In Ravana’s court', 'hanumanHymns'], // 5.49
    ['हनुमान से प्रश्न', 'Questioning Hanuman', 'dohaManuscripts'], // 5.50
    ['रामदूत का सन्देश', 'Rama’s message', 'hanumanHymns'], // 5.51
    ['विभीषण की सलाह', 'Vibhishana’s counsel', 'dohaManuscripts'], // 5.52
    ['पूँछ में अग्नि', 'The burning tail', 'lanka'], // 5.53
    ['लंका दहन', 'Lanka in flames', 'lanka'], // 5.54
    ['सीता की कुशलता की चिन्ता', 'Hanuman fears for Sita', 'hanumanHymns'], // 5.55
    ['सीता से विदा', 'Farewell to Sita', 'hanumanSita'], // 5.56
    ['सागर पार वापसी', 'Flight back across the sea', 'sundarkand'], // 5.57
    ['हनुमान का वृत्तान्त', 'Hanuman recounts his journey', 'hanumanHymns'], // 5.58
    ['आगे की योजना', 'What to do next', 'dohaManuscripts'], // 5.59
    ['अंगद का प्रस्ताव', 'Angada’s proposal', 'hanumanHymns'], // 5.60
    ['मधुवन में आनन्द', 'Celebration in Madhuvana', 'hanumanHymns'], // 5.61
    ['दधिमुख का विरोध', 'Dadhimukha protests', 'dohaManuscripts'], // 5.62
    ['सुग्रीव को समाचार', 'News reaches Sugriva', 'dohaManuscripts'], // 5.63
    ['राम के पास वापसी', 'Return to Rama', 'trio'], // 5.64
    ['चूड़ामणि की भेंट', 'Hanuman presents the jewel', 'ramaHanuman'], // 5.65
    ['सीता के स्मरण में राम', 'Rama remembers Sita', 'brothers'], // 5.66
    ['सीता के वचन', 'Sita’s words', 'ramaHanuman'], // 5.67
    ['हनुमान का आश्वासन', 'Hanuman offers reassurance', 'trio'], // 5.68
  ],
  [
    ['राम का आलिंगन', 'Rama embraces Hanuman', 'ramaHanuman'], // 6.1
    ['सुग्रीव का उत्साह', 'Sugriva encourages Rama', 'trio'], // 6.2
    ['लंका की सुरक्षा', 'Hanuman describes Lanka', 'hanumanHymns'], // 6.3
    ['सेना का प्रस्थान', 'The army sets out', 'trio'], // 6.4
    ['सागर तट पर विरह', 'Longing by the sea', 'brothers'], // 6.5
    ['रावण की मन्त्रणा', 'Ravana calls a council', 'dohaManuscripts'], // 6.6
    ['मन्त्रियों का मत', 'The ministers reply', 'dohaManuscripts'], // 6.7
    ['राक्षसों का उत्साह', 'The rakshasas boast', 'dohaManuscripts'], // 6.8
    ['विभीषण का परामर्श', 'Vibhishana advises peace', 'upanishadScripture'], // 6.9
    ['अशुभ लक्षण', 'Signs of danger', 'dohaManuscripts'], // 6.10
    ['सभा में रावण', 'Ravana addresses the court', 'dohaManuscripts'], // 6.11
    ['कुम्भकर्ण की फटकार', 'Kumbhakarna objects', 'dohaManuscripts'], // 6.12
    ['रावण और महापार्श्व', 'Ravana and Mahaparshva', 'dohaManuscripts'], // 6.13
    ['विभीषण की चेतावनी', 'Vibhishana’s warning', 'upanishadScripture'], // 6.14
    ['इन्द्रजित का विरोध', 'Indrajit disagrees', 'dohaManuscripts'], // 6.15
    ['विभीषण का प्रस्थान', 'Vibhishana leaves Lanka', 'dohaManuscripts'], // 6.16
    ['शरण पर विचार', 'A debate on refuge', 'trio'], // 6.17
    ['राम का अभयदान', 'Rama grants protection', 'brothers'], // 6.18
    ['विभीषण का स्वागत', 'Welcoming Vibhishana', 'ramaHanuman'], // 6.19
    ['शुक का सन्देश', 'Shuka’s message', 'dohaManuscripts'], // 6.20
    ['समुद्र से प्रार्थना', 'Rama appeals to the sea', 'brothers'], // 6.21
    ['सेतु निर्माण', 'Building the bridge', 'sundarkand'], // 6.22
    ['लंका की ओर', 'Toward Lanka', 'trio'], // 6.23
    ['समुद्र के उस पार', 'Across the sea', 'sundarkand'], // 6.24
    ['शुक और सारण', 'Shuka and Sarana', 'dohaManuscripts'], // 6.25
    ['वानर सेनापति', 'The vanara commanders', 'hanumanHymns'], // 6.26
    ['सेना का परिचय', 'Surveying the army', 'dohaManuscripts'], // 6.27
    ['प्रमुख योद्धा', 'Leaders of the host', 'trio'], // 6.28
    ['रावण का असन्तोष', 'Ravana’s displeasure', 'dohaManuscripts'], // 6.29
    ['शार्दूल का वृत्तान्त', 'Shardula reports', 'dohaManuscripts'], // 6.30
    ['रावण की माया', 'Ravana’s illusion', 'dohaManuscripts'], // 6.31
    ['सीता का विलाप', 'Sita grieves', 'ashoka'], // 6.32
    ['सरमा का ढाढ़स', 'Sarama comforts Sita', 'ashoka'], // 6.33
    ['सरमा का समाचार', 'Sarama brings news', 'dohaManuscripts'], // 6.34
    ['माल्यवान की सीख', 'Malyavan’s counsel', 'upanishadScripture'], // 6.35
    ['लंका के द्वार', 'The gates of Lanka', 'dohaManuscripts'], // 6.36
    ['राम की योजना', 'Rama’s council', 'brothers'], // 6.37
    ['सुवेल पर्वत', 'Mount Suvela', 'trio'], // 6.38
    ['सुवेल से लंका', 'Lanka from the heights', 'sundarkand'], // 6.39
    ['सुग्रीव और रावण', 'Sugriva confronts Ravana', 'dohaManuscripts'], // 6.40
    ['अंगद का दूतकर्म', 'Angada as envoy', 'dohaManuscripts'], // 6.41
    ['लंका का घेरा', 'The siege begins', 'trio'], // 6.42
    ['द्वन्द्व युद्ध', 'The first duels', 'dohaManuscripts'], // 6.43
    ['रात्रि का युद्ध', 'Battle by night', 'moon'], // 6.44
    ['इन्द्रजित का आक्रमण', 'Indrajit attacks', 'brothers'], // 6.45
    ['नागपाश', 'The serpent bonds', 'naga'], // 6.46
    ['सीता को रणभूमि का दर्शन', 'Sita sees the battlefield', 'ashoka'], // 6.47
    ['त्रिजटा का आश्वासन', 'Trijata gives hope', 'ashoka'], // 6.48
    ['लक्ष्मण के लिए शोक', 'Rama grieves for Lakshmana', 'brothers'], // 6.49
    ['गरुड़ का आगमन', 'Garuda arrives', 'garudPuran'], // 6.50
    ['धूम्राक्ष का प्रस्थान', 'Dhumraksha sets out', 'dohaManuscripts'], // 6.51
    ['हनुमान और धूम्राक्ष', 'Hanuman faces Dhumraksha', 'hanumanHymns'], // 6.52
    ['वज्रदंष्ट्र का आक्रमण', 'Vajradamshtra attacks', 'dohaManuscripts'], // 6.53
    ['अंगद की विजय', 'Angada prevails', 'dohaManuscripts'], // 6.54
    ['अकम्पन का आगमन', 'Akampana arrives', 'dohaManuscripts'], // 6.55
    ['हनुमान का पराक्रम', 'Hanuman’s valor', 'hanumanHymns'], // 6.56
    ['प्रहस्त का प्रस्थान', 'Prahasta advances', 'dohaManuscripts'], // 6.57
    ['नील और प्रहस्त', 'Nila and Prahasta', 'dohaManuscripts'], // 6.58
    ['रावण से सामना', 'Rama confronts Ravana', 'brothers'], // 6.59
    ['कुम्भकर्ण का जागरण', 'Kumbhakarna wakes', 'dohaManuscripts'], // 6.60
    ['कुम्भकर्ण की कथा', 'Kumbhakarna’s past', 'dohaManuscripts'], // 6.61
    ['रावण की विनती', 'Ravana asks for help', 'dohaManuscripts'], // 6.62
    ['कुम्भकर्ण का उत्तर', 'Kumbhakarna replies', 'dohaManuscripts'], // 6.63
    ['महोदर की युक्ति', 'Mahodara’s plan', 'dohaManuscripts'], // 6.64
    ['कुम्भकर्ण का प्रस्थान', 'Kumbhakarna sets out', 'dohaManuscripts'], // 6.65
    ['वानरों का संघर्ष', 'The vanaras regroup', 'hanumanHymns'], // 6.66
    ['कुम्भकर्ण का अन्त', 'Kumbhakarna falls', 'brothers'], // 6.67
    ['रावण का शोक', 'Ravana mourns', 'dohaManuscripts'], // 6.68
    ['नरान्तक का सामना', 'Facing Narantaka', 'dohaManuscripts'], // 6.69
    ['त्रिशिरा का युद्ध', 'The battle with Trishiras', 'hanumanHymns'], // 6.70
    ['लक्ष्मण और अतिकाय', 'Lakshmana and Atikaya', 'brothers'], // 6.71
    ['लंका की चिन्ता', 'Fears in Lanka', 'dohaManuscripts'], // 6.72
    ['इन्द्रजित की माया', 'Indrajit’s illusion', 'dohaManuscripts'], // 6.73
    ['औषधि पर्वत', 'The mountain of herbs', 'hanumanHymns'], // 6.74
    ['लंका में अग्नि', 'Fire in Lanka', 'lanka'], // 6.75
    ['कुम्भ और सुग्रीव', 'Kumbha and Sugriva', 'dohaManuscripts'], // 6.76
    ['हनुमान और निकुम्भ', 'Hanuman and Nikumbha', 'hanumanHymns'], // 6.77
    ['मकराक्ष का प्रस्थान', 'Makaraksha advances', 'dohaManuscripts'], // 6.78
    ['मकराक्ष का अन्त', 'Makaraksha falls', 'brothers'], // 6.79
    ['इन्द्रजित का छल', 'Indrajit’s deception', 'dohaManuscripts'], // 6.80
    ['मायामयी सीता', 'The illusion of Sita', 'hanumanHymns'], // 6.81
    ['हनुमान की वापसी', 'Hanuman withdraws', 'hanumanHymns'], // 6.82
    ['राम का शोक', 'Rama grieves', 'brothers'], // 6.83
    ['विभीषण का स्पष्टीकरण', 'Vibhishana explains', 'upanishadScripture'], // 6.84
    ['निकुम्भिला की ओर', 'Toward Nikumbhila', 'brothers'], // 6.85
    ['निकुम्भिला में युद्ध', 'Battle at Nikumbhila', 'hanumanHymns'], // 6.86
    ['विभीषण और इन्द्रजित', 'Vibhishana and Indrajit', 'dohaManuscripts'], // 6.87
    ['लक्ष्मण की चुनौती', 'Lakshmana’s challenge', 'brothers'], // 6.88
    ['इन्द्रजित का रथ', 'Indrajit’s chariot', 'dohaManuscripts'], // 6.89
    ['लक्ष्मण का पराक्रम', 'Lakshmana’s valor', 'brothers'], // 6.90
    ['इन्द्रजित का अन्त', 'The fall of Indrajit', 'brothers'], // 6.91
    ['विजयी लक्ष्मण', 'Lakshmana returns victorious', 'trio'], // 6.92
    ['पुत्रशोक में रावण', 'Ravana mourns his son', 'dohaManuscripts'], // 6.93
    ['राक्षस सेना की हार', 'The rakshasas retreat', 'dohaManuscripts'], // 6.94
    ['लंका में विलाप', 'Lanka mourns', 'dohaManuscripts'], // 6.95
    ['रणभूमि में रावण', 'Ravana takes the field', 'dohaManuscripts'], // 6.96
    ['सुग्रीव और विरूपाक्ष', 'Sugriva and Virupaksha', 'dohaManuscripts'], // 6.97
    ['महोदर का अन्त', 'Mahodara falls', 'dohaManuscripts'], // 6.98
    ['अंगद और महापार्श्व', 'Angada and Mahaparshva', 'dohaManuscripts'], // 6.99
    ['राम रावण संग्राम', 'Rama battles Ravana', 'brothers'], // 6.100
    ['घायल लक्ष्मण', 'Lakshmana wounded', 'brothers'], // 6.101
    ['संजीवनी का आगमन', 'The healing herbs arrive', 'hanumanHymns'], // 6.102
    ['इन्द्र का रथ', 'Indra’s chariot', 'brothers'], // 6.103
    ['युद्ध की तीव्रता', 'The struggle intensifies', 'dohaManuscripts'], // 6.104
    ['रावण का रथ लौटता है', 'Ravana’s chariot turns back', 'brothers'], // 6.105
    ['सारथि का उत्तर', 'The charioteer replies', 'dohaManuscripts'], // 6.106
    ['आदित्यहृदय', 'Aditya Hridayam', 'sun'], // 6.107
    ['युद्ध के संकेत', 'Omens before the duel', 'sun'], // 6.108
    ['अन्तिम द्वन्द्व', 'The final duel', 'brothers'], // 6.109
    ['निर्णायक क्षण', 'The decisive moment', 'dohaManuscripts'], // 6.110
    ['रावण का अन्त', 'The fall of Ravana', 'brothers'], // 6.111
    ['विभीषण का शोक', 'Vibhishana mourns', 'dohaManuscripts'], // 6.112
    ['रानियों का विलाप', 'The queens lament', 'dohaManuscripts'], // 6.113
    ['मन्दोदरी का शोक', 'Mandodari grieves', 'homeAarti'], // 6.114
    ['विभीषण का राज्याभिषेक', 'Vibhishana crowned', 'trio'], // 6.115
    ['सीता को विजय का समाचार', 'Hanuman brings news of victory', 'hanumanSita'], // 6.116
    ['राम के पास सीता', 'Sita approaches Rama', 'ashoka'], // 6.117
    ['राम के वचन', 'Rama speaks to Sita', 'brothers'], // 6.118
    ['सीता का अग्निप्रवेश', 'Sita enters the fire', 'homeAarti'], // 6.119
    ['ब्रह्मा के वचन', 'Brahma addresses Rama', 'vishnu'], // 6.120
    ['अग्निदेव की साक्षी', 'Agni bears witness', 'homeAarti'], // 6.121
    ['दशरथ से मिलन', 'Reunion with Dasharatha', 'shiva'], // 6.122
    ['इन्द्र का वरदान', 'Indra’s boon', 'trio'], // 6.123
    ['वापसी की तैयारी', 'Preparing to return', 'dohaManuscripts'], // 6.124
    ['पुष्पक में प्रस्थान', 'Departure in Pushpaka', 'trio'], // 6.125
    ['आकाश से यात्रा पथ', 'The journey seen from above', 'forest'], // 6.126
    ['भरद्वाज के आश्रम में', 'At Bharadwaja’s hermitage', 'kathaAshram'], // 6.127
    ['भरत के पास हनुमान', 'Hanuman visits Bharata', 'hanumanHymns'], // 6.128
    ['भरत को वनकथा', 'Bharata hears of the exile', 'hanumanHymns'], // 6.129
    ['भरत मिलन', 'Reunion with Bharata', 'ramaDarbar'], // 6.130
    ['श्रीराम का राज्याभिषेक', 'Rama’s coronation', 'ramaDarbar'], // 6.131
  ],
  [
    ['ऋषियों का आगमन', 'The sages visit Rama', 'kathaAshram'], // 7.1
    ['पुलस्त्य की कथा', 'The story of Pulastya', 'kathaAshram'], // 7.2
    ['विश्रवा और कुबेर', 'Vishrava and Kubera', 'dohaManuscripts'], // 7.3
    ['राक्षसों की उत्पत्ति', 'Origins of the rakshasas', 'dohaManuscripts'], // 7.4
    ['सुकेश के पुत्र', 'The sons of Sukesha', 'dohaManuscripts'], // 7.5
    ['देवताओं की गुहार', 'The gods appeal for help', 'vishnu'], // 7.6
    ['विष्णु का पराक्रम', 'Vishnu’s valor', 'vishnu'], // 7.7
    ['माल्यवान की वापसी', 'Malyavan retreats', 'dohaManuscripts'], // 7.8
    ['कैकसी के पुत्र', 'Kaikasi’s sons', 'dohaManuscripts'], // 7.9
    ['रावण की तपस्या', 'Ravana’s penance', 'kathaAshram'], // 7.10
    ['लंका पर अधिकार', 'Ravana claims Lanka', 'dohaManuscripts'], // 7.11
    ['मन्दोदरी से विवाह', 'Ravana weds Mandodari', 'dohaManuscripts'], // 7.12
    ['कुबेर का सन्देश', 'Kubera’s message', 'dohaManuscripts'], // 7.13
    ['यक्षों से युद्ध', 'Battle with the Yakshas', 'dohaManuscripts'], // 7.14
    ['पुष्पक पर अधिकार', 'Ravana takes Pushpaka', 'dohaManuscripts'], // 7.15
    ['रावण और कैलास', 'Ravana at Kailasa', 'shiva'], // 7.16
    ['वेदवती की कथा', 'Vedavati’s story', 'kathaAshram'], // 7.17
    ['मरुत्त का यज्ञ', 'Marutta’s rite', 'homeAarti'], // 7.18
    ['अनरण्य का शाप', 'Anaranya’s curse', 'sun'], // 7.19
    ['नारद और रावण', 'Narada meets Ravana', 'narada'], // 7.20
    ['यमलोक की यात्रा', 'Journey to Yama’s realm', 'yama'], // 7.21
    ['यम और रावण', 'Yama and Ravana', 'yama'], // 7.22
    ['वरुण लोक', 'Varuna’s realm', 'dohaManuscripts'], // 7.23
    ['खर और शूर्पणखा', 'Khara and Shurpanakha', 'dohaManuscripts'], // 7.24
    ['मेघनाद के यज्ञ', 'Meghanada’s sacrifices', 'homeAarti'], // 7.25
    ['नलकूबर का शाप', 'Nalakubara’s curse', 'dohaManuscripts'], // 7.26
    ['देवलोक पर चढ़ाई', 'Ravana invades heaven', 'dohaManuscripts'], // 7.27
    ['देव और राक्षस', 'Gods and rakshasas', 'dohaManuscripts'], // 7.28
    ['इन्द्र का बन्धन', 'Indra captured', 'dohaManuscripts'], // 7.29
    ['इन्द्रजित का नामकरण', 'How Indrajit got his name', 'dohaManuscripts'], // 7.30
    ['नर्मदा तट पर रावण', 'Ravana by the Narmada', 'dohaManuscripts'], // 7.31
    ['कार्तवीर्य अर्जुन', 'Kartavirya Arjuna', 'dohaManuscripts'], // 7.32
    ['पुलस्त्य का अनुरोध', 'Pulastya intervenes', 'kathaAshram'], // 7.33
    ['बालि और रावण', 'Vali meets Ravana', 'dohaManuscripts'], // 7.34
    ['बाल हनुमान और सूर्य', 'Young Hanuman and the sun', 'sun'], // 7.35
    ['हनुमान के वरदान', 'Boons for Hanuman', 'hanumanHymns'], // 7.36
    ['अगस्त्य की विदाई', 'Agastya departs', 'kathaAshram'], // 7.37
    ['राजाओं की विदाई', 'Farewell to the kings', 'ramaDarbar'], // 7.38
    ['मित्रों का सत्कार', 'Honoring Rama’s allies', 'trio'], // 7.39
    ['हनुमान की प्रार्थना', 'Hanuman’s prayer', 'ramaHanuman'], // 7.40
    ['पुष्पक की वापसी', 'Pushpaka returns', 'dohaManuscripts'], // 7.41
    ['अशोक वन में राम', 'Rama in the Ashoka grove', 'ramaDarbar'], // 7.42
    ['भद्र की सूचना', 'Bhadra reports', 'dohaManuscripts'], // 7.43
    ['भाइयों से मन्त्रणा', 'Rama consults his brothers', 'brothers'], // 7.44
    ['गंगा की ओर', 'Toward the Ganga', 'ganga'], // 7.45
    ['गंगा पार', 'Across the Ganga', 'ganga'], // 7.46
    ['लक्ष्मण की विवशता', 'Lakshmana’s dilemma', 'brothers'], // 7.47
    ['सीता का सन्देश', 'Sita’s message', 'dohaManuscripts'], // 7.48
    ['वाल्मीकि की शरण', 'Shelter with Valmiki', 'valmiki'], // 7.49
    ['सुमन्त्र की सान्त्वना', 'Sumantra offers comfort', 'dohaManuscripts'], // 7.50
    ['पूर्वकथा का रहस्य', 'A prophecy recalled', 'kathaAshram'], // 7.51
    ['लक्ष्मण की वापसी', 'Lakshmana returns', 'brothers'], // 7.52
    ['राजा का कर्तव्य', 'A king’s duty', 'upanishadScripture'], // 7.53
    ['राजा नृग की कथा', 'King Nriga’s story', 'cow'], // 7.54
    ['निमि और वसिष्ठ', 'Nimi and Vasishtha', 'kathaAshram'], // 7.55
    ['मित्र और वरुण', 'Mitra and Varuna', 'dohaManuscripts'], // 7.56
    ['निमि का वंश', 'The line of Nimi', 'kathaAshram'], // 7.57
    ['ययाति की कथा', 'The story of Yayati', 'dohaManuscripts'], // 7.58
    ['ययाति और पूरु', 'Yayati and Puru', 'dohaManuscripts'], // 7.59
    ['ऋषियों की प्रार्थना', 'The sages seek protection', 'kathaAshram'], // 7.60
    ['मधु और लवण', 'Madhu and Lavana', 'shiva'], // 7.61
    ['शत्रुघ्न का संकल्प', 'Shatrughna volunteers', 'brothers'], // 7.62
    ['शत्रुघ्न का अभिषेक', 'Shatrughna crowned', 'ramaDarbar'], // 7.63
    ['राम के निर्देश', 'Rama’s instructions', 'brothers'], // 7.64
    ['वाल्मीकि के आश्रम में', 'At Valmiki’s hermitage', 'valmiki'], // 7.65
    ['कुश और लव का जन्म', 'The birth of Kusha and Lava', 'valmiki'], // 7.66
    ['च्यवन से भेंट', 'Meeting Chyavana', 'kathaAshram'], // 7.67
    ['मान्धाता की कथा', 'Mandhata’s story', 'dohaManuscripts'], // 7.68
    ['लवण से युद्ध', 'Shatrughna faces Lavana', 'dohaManuscripts'], // 7.69
    ['मधुपुरी की स्थापना', 'Founding Madhupuri', 'dohaManuscripts'], // 7.70
    ['आश्रम में रामकथा', 'Rama’s story at the hermitage', 'valmiki'], // 7.71
    ['शत्रुघ्न का अयोध्या आगमन', 'Shatrughna visits Ayodhya', 'ramaDarbar'], // 7.72
    ['पिता की पुकार', 'A father’s plea', 'dohaManuscripts'], // 7.73
    ['नारद का युग-विवेचन', 'Narada explains the ages', 'narada'], // 7.74
    ['शम्बूक की खोज', 'The search for Shambuka', 'dohaManuscripts'], // 7.75
    ['अगस्त्य के पास राम', 'Rama visits Agastya', 'kathaAshram'], // 7.76
    ['राजा श्वेत की कथा', 'The story of King Shveta', 'dohaManuscripts'], // 7.77
    ['अगस्त्य का उपकार', 'Agastya’s kindness', 'kathaAshram'], // 7.78
    ['दण्ड का राज्य', 'The kingdom of Danda', 'sun'], // 7.79
    ['दण्ड और अरजा', 'Danda and Araja', 'dohaManuscripts'], // 7.80
    ['शुक्र का शाप', 'Shukra’s curse', 'kathaAshram'], // 7.81
    ['अयोध्या में वापसी', 'Returning to Ayodhya', 'ramaDarbar'], // 7.82
    ['राजसूय पर विचार', 'Considering the Rajasuya', 'homeAarti'], // 7.83
    ['लक्ष्मण का प्रस्ताव', 'Lakshmana’s proposal', 'brothers'], // 7.84
    ['इन्द्र और वृत्र', 'Indra and Vritra', 'dohaManuscripts'], // 7.85
    ['इन्द्र का प्रायश्चित्त', 'Indra’s atonement', 'homeAarti'], // 7.86
    ['राजा इल की कथा', 'The story of King Ila', 'shiva'], // 7.87
    ['बुध और इला', 'Budha and Ila', 'moon'], // 7.88
    ['पुरूरवा का जन्म', 'The birth of Pururavas', 'moon'], // 7.89
    ['इल का अश्वमेध', 'Ila’s horse sacrifice', 'homeAarti'], // 7.90
    ['अश्वमेध की तैयारी', 'Preparing the Ashvamedha', 'homeAarti'], // 7.91
    ['नैमिष में यज्ञ', 'The rite at Naimisha', 'homeAarti'], // 7.92
    ['शिष्यों को वाल्मीकि की शिक्षा', 'Valmiki guides his pupils', 'valmiki'], // 7.93
    ['कुश लव का रामायण गान', 'Kusha and Lava sing', 'valmiki'], // 7.94
    ['राम का निमन्त्रण', 'Rama’s invitation', 'ramaDarbar'], // 7.95
    ['वाल्मीकि की साक्षी', 'Valmiki bears witness', 'valmiki'], // 7.96
    ['धरती की गोद में सीता', 'Sita returns to the earth', 'dohaManuscripts'], // 7.97
    ['राम का विलाप', 'Rama grieves for Sita', 'ramaDarbar'], // 7.98
    ['राम के यज्ञ', 'Rama’s sacrifices', 'homeAarti'], // 7.99
    ['केकय का सन्देश', 'A message from Kekaya', 'dohaManuscripts'], // 7.100
    ['भरत की विजय', 'Bharata’s victory', 'dohaManuscripts'], // 7.101
    ['लक्ष्मण के पुत्र', 'Lakshmana’s sons', 'brothers'], // 7.102
    ['काल का आगमन', 'Time visits Rama', 'dohaManuscripts'], // 7.103
    ['ब्रह्मा का सन्देश', 'Brahma’s message', 'vishnu'], // 7.104
    ['दुर्वासा का आगमन', 'Durvasa arrives', 'kathaAshram'], // 7.105
    ['लक्ष्मण की विदाई', 'Farewell to Lakshmana', 'brothers'], // 7.106
    ['कुश और लव को राज्य', 'Kingdoms for Kusha and Lava', 'ramaDarbar'], // 7.107
    ['मित्रों को आदेश', 'Rama instructs his friends', 'ramaHanuman'], // 7.108
    ['अयोध्या से महाप्रस्थान', 'The final departure', 'ramaDarbar'], // 7.109
    ['सरयू में प्रवेश', 'Entering the Sarayu', 'vishnu'], // 7.110
    ['रामायण की महिमा', 'The glory of the Ramayana', 'valmiki'], // 7.111
  ],
];

export function sargasForKanda(kanda: number) {
  const starts = valmikiSargaStarts[kanda];
  const total = valmikiRamayanChaptersManifest[kanda - 1].verseCount;
  return starts.map((start, i) => {
    const [titleHi, titleEn, painting] = topics[kanda - 1][i];
    return {
      chapter: kanda, titleHi, titleEn, painting,
      sarga: { number: i + 1, start },
      verseCount: (starts[i + 1] ?? total) - start,
      testID: `valmiki-sarga-${kanda}-${i + 1}`,
    };
  });
}
