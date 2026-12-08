import { fullContent } from '../_helpers';
import { sankashtiReadings, sankashtiSource, sankashtiPrintEdition } from '../../monthlyKatha';

const reading = sankashtiReadings[7];
export default fullContent({
  id: reading.id, titleHi: reading.nameHi, titleEn: reading.nameEn,
  sourceUrls: [sankashtiSource(reading.slug), sankashtiPrintEdition],
  sections: [
    {
      id: 'opening', titleHi: "समुद्र की शरण", titleEn: "Beyond the reach of the devas",
      bodyHi: ["वृत्रासुर के प्रबल होने पर देवता अपने स्थानों से बिखर गए। वे विष्णु के पास पहुँचे। समुद्र के बीच शरण पाए शत्रुओं तक पहुँचना कठिन था। विष्णु ने उन्हें अगस्त्य ऋषि से सहायता माँगने भेजा। ऋषि ने देवताओं की बात सुनकर उनका भय दूर करने का वचन दिया।"],
      bodyEn: ["The devas had lost their places under Vritrasura’s rule. They turned to Vishnu. Their enemies had taken shelter beyond the waters, beyond the devas’ reach. Vishnu sent them to Agastya. The sage listened to their appeal and promised to help."],
    },
    {
      id: 'return', titleHi: "अगस्त्य का संकल्प", titleEn: "Agastya’s resolve",
      bodyHi: ["देवताओं के लौट जाने पर अगस्त्य के सामने प्रश्न रह गया कि इतना विराट समुद्र कैसे हटेगा। उन्होंने गणेश की चौथ का व्रत किया। तीन मास के उपरान्त गणेश प्रसन्न हुए। वक्रतुण्ड की इस कथा में उसी वर के बल पर अगस्त्य समुद्र पी जाते हैं। जिस जल ने शत्रुओं को छिपाया था, वही बाधा अब हट गई।"],
      bodyEn: ["After they left, Agastya considered the scale of what he had promised. How could a sage empty an ocean? He kept Ganesha’s Chaturthi vow for three months. Pleased with his devotion, Ganesha gave him the strength for his task. Agastya drank the sea, and the waters that had sheltered the enemy no longer stood in the devas’ way."],
    },
  ],
});
