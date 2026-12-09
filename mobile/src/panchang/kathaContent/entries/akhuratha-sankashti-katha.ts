import { fullContent } from '../_helpers';
import { sankashtiReadings, sankashtiSource, sankashtiPrintEdition } from '../../monthlyKatha';

const reading = sankashtiReadings[9];
export default fullContent({
  id: reading.id, titleHi: reading.nameHi, titleEn: reading.nameEn,
  sourceUrls: [sankashtiSource(reading.slug), sankashtiPrintEdition],
  sections: [
    {
      id: 'opening', titleHi: "किष्किन्धा में रावण", titleEn: "Ravana in Kishkindha",
      bodyHi: ["अपनी विजयों के मद में रावण उस समय वानरराज बालि से भिड़ा जब बालि संध्यावन्दन कर रहे थे। बालि ने उसे बाँह तले दबा लिया और किष्किन्धा ले गए। वहाँ अंगद के हाथों अपमानित होकर रावण का अभिमान टूट गया। उसने मन ही मन पुलस्त्य ऋषि को पुकारा।"],
      bodyEn: ["Flush with victory, Ravana challenged the vanara king Vali at his evening devotions. Vali caught him under his arm and carried him away to Kishkindha. In the hands of young Angada the conqueror became a spectacle. Humbled, Ravana called inwardly to the sage Pulastya."],
    },
    {
      id: 'return', titleHi: "पुलस्त्य का उत्तर", titleEn: "Pulastya comes to his aid",
      bodyHi: ["पुलस्त्य ने रावण से पूछा कि वह इस दशा में कैसे पहुँचा। रावण ने अपनी भूल बताई। ऋषि ने उसे फिर बल आजमाने के स्थान पर गणेश का व्रत करने का मार्ग दिया। रावण ने वह बात मानी। पौष कृष्ण चौथ की यह कथा उसके बन्धन खुलने और लंका लौटने पर पूरी होती है।"],
      bodyEn: ["Pulastya heard him and asked how he had come to such a pass. Ravana acknowledged the pride that had brought him there. The sage offered him a way out through the vow of Ganesha. Ravana accepted the counsel. His release from captivity and return to his kingdom close this Pausha telling."],
    },
  ],
});
