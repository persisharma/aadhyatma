import { fullContent } from '../_helpers';
import { sankashtiReadings, sankashtiSource, sankashtiPrintEdition } from '../../monthlyKatha';

const reading = sankashtiReadings[8];
export default fullContent({
  id: reading.id, titleHi: reading.nameHi, titleEn: reading.nameEn,
  sourceUrls: [sankashtiSource(reading.slug), sankashtiPrintEdition],
  sections: [
    {
      id: 'opening', titleHi: "नदी के किनारे श्रवण", titleEn: "Shravana at the river",
      bodyHi: ["श्रवण अपने वृद्ध माता-पिता को यात्रा पर ले जा रहे थे। उन्हें प्यास लगी तो वे जल भरने उतरे। पानी की ध्वनि को किसी पशु की आहट समझकर दशरथ ने बाण छोड़ दिया। श्रवण के माता-पिता ने अपने पुत्र को खो दिया। शोक में उन्होंने दशरथ से कहा कि एक दिन पुत्र-वियोग का दुःख उन्हें भी सहना होगा।"],
      bodyEn: ["Shravana stopped at a river to fetch water for his parents on their pilgrimage. Hearing the vessel fill, Dasharatha mistook the sound for an animal. His arrow struck the young man. Shravana’s parents told the king that he too would one day know the grief of separation from a son."],
    },
    {
      id: 'return', titleHi: "सम्पाती ने समुद्र के पार देखा", titleEn: "Sampati looks across the sea",
      bodyHi: ["कथा दशरथ के पुत्र राम के वनवास तक पहुँचती है। सीता की खोज में निकले वानरों को सम्पाती मिले। उन्होंने अपनी दूरदृष्टि से समुद्र के उस पार सीता को देखा और हनुमान को पहचाना कि वे वहाँ पहुँच सकते हैं। जब हनुमान ने उपाय पूछा, सम्पाती ने गणेश की चौथ का व्रत बताया। इस परंपरा में गणाधिप का स्मरण करके हनुमान सागर पार करते हैं।"],
      bodyEn: ["The telling follows Dasharatha’s son Rama into exile. While searching for Sita the vanaras met Sampati. His far-reaching sight could distinguish her across the sea, and he recognised in Hanuman someone able to reach her. When Hanuman asked how, Sampati taught him the Chaturthi vow. In this Ganadhipa tradition Hanuman remembered Ganesha and made the crossing."],
    },
  ],
});
