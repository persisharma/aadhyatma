import { fullContent } from '../_helpers';
import { sankashtiReadings, sankashtiSource, sankashtiPrintEdition } from '../../monthlyKatha';

const reading = sankashtiReadings[3];
export default fullContent({
  id: reading.id, titleHi: reading.nameHi, titleEn: reading.nameEn,
  sourceUrls: [sankashtiSource(reading.slug), sankashtiPrintEdition],
  sections: [
    {
      id: 'opening', titleHi: "महिष्मती की सभा", titleEn: "An assembly in Mahishmati",
      bodyHi: ["राजा महीजित ने जीवन भर अपनी प्रजा की चिंता की थी। वृद्धावस्था आ चली, फिर भी उनके घर कोई संतान नहीं थी। उन्होंने अपनी व्यथा सभा में कही। नगर के लोग उत्तर खोजते हुए वन में गए और लोमश ऋषि के आश्रम पहुँचे।"],
      bodyEn: ["Mahijit had looked after the people of Mahishmati through a long reign. As he grew old he grieved that he had no child. He spoke of it in an assembly. His subjects undertook a journey into the forest on his behalf and brought their question to the sage Lomasha."],
    },
    {
      id: 'return', titleHi: "सुदक्षिणा के आँगन में", titleEn: "Sudakshina’s child",
      bodyHi: ["लोमश ने उन्हें आषाढ़ कृष्ण चतुर्थी पर कृष्णपिंगल गणेश के पूजन की कथा सुनाई। लोगों ने लौटकर राजा को ऋषि का संदेश दिया। महीजित ने व्रत किया और अन्न-वस्त्र बाँटे। इस चतुर्थी की परंपरा में रानी सुदक्षिणा के घर पुत्र का जन्म कथा का समापन करता है।"],
      bodyEn: ["Lomasha taught them the worship of Krishnapingala Ganesha on the waning Chaturthi of Ashadha. They brought the teaching home to their king. Mahijit kept the vow and gave food and clothing. In this Chaturthi telling, the news for which Mahishmati had waited came from Queen Sudakshina, who gave birth to a son."],
    },
  ],
});
