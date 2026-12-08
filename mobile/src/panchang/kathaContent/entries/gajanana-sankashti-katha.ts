import { fullContent } from '../_helpers';
import { sankashtiReadings, sankashtiSource, sankashtiPrintEdition } from '../../monthlyKatha';

const reading = sankashtiReadings[4];
export default fullContent({
  id: reading.id, titleHi: reading.nameHi, titleEn: reading.nameEn,
  sourceUrls: [sankashtiSource(reading.slug), sankashtiPrintEdition],
  sections: [
    {
      id: 'opening', titleHi: "वन में पार्वती का प्रश्न", titleEn: "Parvati’s question in the forest",
      bodyHi: ["वनवास में युधिष्ठिर ने कृष्ण से पूछा कि विपत्ति के दिनों में किस आचरण का आश्रय लिया जाए। उत्तर में पार्वती की तपस्या की कथा आती है। शिव को वर रूप में पाने की इच्छा से वे वन में तप कर रही थीं। बहुत दिन बीते तो उन्होंने गणेश को स्मरण किया और उनसे मार्ग पूछा।"],
      bodyEn: ["During the Pandavas’ exile Yudhishthira asked Krishna what practice might sustain a person in adversity. Krishna answered with a conversation. Parvati, seeking Shiva in marriage, had spent a long time in the forest in austerity. When Shiva had yet to appear, she remembered Ganesha and asked him for guidance."],
    },
    {
      id: 'return', titleHi: "गजानन का उत्तर", titleEn: "Gajanana’s teaching",
      bodyHi: ["गजानन ने चतुर्थी का संकल्प, पूजन और चन्द्र को अर्घ्य देने का क्रम बताया। मोदकों का एक भाग बाँटा जाता है। संवाद में उस साधक के लिए भी स्थान है जो लंबे समय तक व्रत निभाने में असमर्थ हो। पार्वती ने यह साधना अपनाई। कृष्ण ने युधिष्ठिर को सुनाया कि पार्वती का मनोरथ पूरा हुआ और उनका शिव से विवाह हुआ।"],
      bodyEn: ["Gajanana described a vow kept through the lunar fourth, the worship of Ganesha, the offering to the moon and a share of the sweets set aside for another. He also spoke of what was possible for someone unable to sustain a lifelong observance. Parvati took up the practice. Krishna concluded his answer to Yudhishthira with the fulfilment of her wish to marry Shiva."],
    },
  ],
});
