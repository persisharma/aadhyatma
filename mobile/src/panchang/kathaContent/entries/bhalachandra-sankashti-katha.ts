import { fullContent } from '../_helpers';
import { sankashtiReadings, sankashtiSource, sankashtiPrintEdition } from '../../monthlyKatha';

const reading = sankashtiReadings[0];
export default fullContent({
  id: reading.id, titleHi: reading.nameHi, titleEn: reading.nameEn,
  sourceUrls: [sankashtiSource(reading.slug), sankashtiPrintEdition],
  sections: [
    {
      id: 'opening', titleHi: "धर्मपाल की छोटी बहू", titleEn: "Dharampala’s youngest daughter-in-law",
      bodyHi: ["राजा मयूरध्वज ने बहुत समय बाद एक पुत्र पाया था। जब राजकुमार महल से ओझल हुआ, उसके वस्त्र मंत्री धर्मपाल के घर में मिले। राजा ने अपने पुराने मंत्री से पूछा कि उसका बेटा कहाँ है। धर्मपाल के पास कोई उत्तर नहीं था।"],
      bodyEn: ["King Mayurdhwaj had waited years for a child. Now the boy was missing. His clothes had turned up in the house of Dharampala, the minister whom the king had trusted with the affairs of his realm. Dharampala searched, but could give the father no news."],
    },
    {
      id: 'return', titleHi: "राजकुमार की वापसी", titleEn: "The minister asks for help",
      bodyHi: ["उसी घर की छोटी बहू गणेश का व्रत रखती थी। सास को उसके पूजन पर संदेह था और पति ने भी उसे रोकना चाहा था। अब धर्मपाल ने बहू की बात सुनी। उसके बताए अनुसार राजा और नगरवासियों ने भालचन्द्र की पूजा की। कथा कहती है कि गणेश ने राजकुमार को उसके पिता से मिला दिया। राजा ने उस बहू का आभार माना जिसकी बात पहले उसके अपने घर में अनसुनी हुई थी।"],
      bodyEn: ["One member of the minister’s household had kept her Chaturthi vow even when her husband and his mother tried to stop her. This time Dharampala listened to his youngest daughter-in-law. She taught him how she worshipped Ganesha. The king and the townspeople joined in. In the telling, Ganesha restored the boy to his father, and the king publicly thanked the woman who had shown them the way."],
    },
  ],
});
