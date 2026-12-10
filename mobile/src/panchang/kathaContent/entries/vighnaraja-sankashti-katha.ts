import { fullContent } from '../_helpers';
import { sankashtiReadings, sankashtiSource, sankashtiPrintEdition } from '../../monthlyKatha';

const reading = sankashtiReadings[6];
export default fullContent({
  id: reading.id, titleHi: reading.nameHi, titleEn: reading.nameEn,
  sourceUrls: [sankashtiSource(reading.slug), sankashtiPrintEdition],
  sections: [
    {
      id: 'opening', titleHi: "चित्रलेखा का चित्र", titleEn: "The portrait Usha recognised",
      bodyHi: ["बाणासुर की कन्या उषा को स्वप्न में दिखाई दिए युवक का नाम भी नहीं मालूम था। सखी चित्रलेखा ने अनेक चित्र बनाए। अनिरुद्ध के चित्र पर उषा की दृष्टि ठहर गई। चित्रलेखा उन्हें द्वारका से उषा के महल में ले आई। उधर अनिरुद्ध के परिजन उन्हें खोजते रह गए।"],
      bodyEn: ["Usha, daughter of Banasura, did not know the name of the young man she had seen in a dream. Her friend Chitralekha drew portraits until Usha recognised Aniruddha. Chitralekha brought him from Dvaraka to Usha’s palace. In his own city his family searched for him in vain."],
    },
    {
      id: 'return', titleHi: "द्वारका में समाचार", titleEn: "Word reaches Dvaraka",
      bodyHi: ["लोमश ऋषि ने कृष्ण को बताया कि उनका पौत्र बाणासुर के घर में है। इस व्रतकथा में ऋषि विघ्नराज की चौथ का उपदेश देते हैं। कृष्ण ने व्रत किया और बाणासुर से युद्ध करने पहुँचे। बाणासुर को शिव का संरक्षण था, फिर भी युद्ध में उसकी पराजय हुई और अनिरुद्ध को वापस लाने का मार्ग खुला।"],
      bodyEn: ["Lomasha brought Krishna news of his grandson’s whereabouts. In this Chaturthi tradition the sage also taught him the vow of Vighnaraja. Krishna observed it before setting out to face Banasura. Though Shiva defended Banasura, Krishna overcame him in battle, opening the way for Aniruddha’s return."],
    },
  ],
});
