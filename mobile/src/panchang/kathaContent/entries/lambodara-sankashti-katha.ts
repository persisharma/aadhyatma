import { fullContent } from '../_helpers';
import { sankashtiReadings, sankashtiSource, sankashtiPrintEdition } from '../../monthlyKatha';

const reading = sankashtiReadings[10];
export default fullContent({
  id: reading.id, titleHi: reading.nameHi, titleEn: reading.nameEn,
  sourceUrls: [sankashtiSource(reading.slug), sankashtiPrintEdition],
  sections: [
    {
      id: 'opening', titleHi: "तिल के लड्डू और बालक", titleEn: "Sesame sweets and a child",
      bodyHi: ["ऋषिशर्मा की मृत्यु के बाद उनकी पत्नी भिक्षा से बेटे को पालती थीं। माघ की चौथ पर उन्होंने पूजा के लिए तिल के लड्डू बनाए। उनका बालक गणेश की छोटी प्रतिमा लेकर बाहर खेलने निकला। तभी एक कुम्हार उसे उठा ले गया। अपने बर्तन पकाने के लिए उसने बच्चे को जलते आँवे में रख दिया।"],
      bodyEn: ["After Rishi Sharma died his widow raised their boy on what she received in alms. On the Chaturthi of Magha she prepared sesame sweets for worship. Her child went out carrying a little image of Ganesha. A potter took him away and left him inside the kiln when the pots were fired."],
    },
    {
      id: 'return', titleHi: "आँवा खुला", titleEn: "When the kiln was opened",
      bodyHi: ["सवेरे कुम्हार ने आँवा खोला। अग्नि के बीच बालक सकुशल था और उसके चारों ओर पानी था। कुम्हार ने राजा हरिश्चन्द्र को जाकर सब बता दिया। माँ अपने बच्चे से मिली। राजा ने पूछा कि यह रक्षा कैसे हुई। माँ ने किसी सिद्धि का दावा नहीं किया। उसने केवल इतना कहा कि वह गणेश की चौथ मानती आई है।"],
      bodyEn: ["In the morning the potter opened the kiln and saw the child sitting safely in water. He went straight to King Harishchandra and told him what he had done. The mother took her boy into her arms. When the king asked what power she possessed, she claimed none. She told him of the Chaturthi worship that had sustained her."],
    },
  ],
});
