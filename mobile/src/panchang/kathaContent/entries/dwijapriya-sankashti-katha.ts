import { fullContent } from '../_helpers';
import { sankashtiReadings, sankashtiSource, sankashtiPrintEdition } from '../../monthlyKatha';

const reading = sankashtiReadings[11];
export default fullContent({
  id: reading.id, titleHi: reading.nameHi, titleEn: reading.nameEn,
  sourceUrls: [sankashtiSource(reading.slug), sankashtiPrintEdition],
  sections: [
    {
      id: 'opening', titleHi: "वृद्ध विष्णुशर्मा का व्रत", titleEn: "Vishnu Sharma seeks help",
      bodyHi: ["सात बेटों के अलग-अलग घर बस गए थे। वृद्ध विष्णुशर्मा चौथ के दिन पूजन की सामग्री जुटाने में असमर्थ थे। एक के बाद एक बहू ने उनकी बात टाल दी। सबसे छोटी बहू के पास भी साधन कम थे। फिर भी वह दूसरों से माँगकर पूजन के लिए आवश्यक वस्तुएँ ले आई और अपने ससुर के साथ व्रत में बैठी।"],
      bodyEn: ["Vishnu Sharma’s seven sons now lived in separate houses. On Chaturthi their father needed help gathering the materials for his worship. One household after another turned him away. The youngest daughter-in-law had very little herself. She asked others for what was needed and joined him in the observance."],
    },
    {
      id: 'return', titleHi: "धन किसने दिया", titleEn: "An unexpected gift",
      bodyHi: ["अगले दिन छोटी बहू ने अपने घर में अनपेक्षित धन देखा तो उसे भय हुआ कि कहीं उस पर चोरी का आरोप न लग जाए। विष्णुशर्मा ने इसे गणेश का प्रसाद कहा। बड़ी बहुओं को संदेह था कि ससुर ने अपनी जमा पूँजी छोटी बहू को दे दी है। उन्होंने सबको बताया कि साधन न होते हुए भी छोटी बहू ने उनका साथ कैसे दिया था। आगे चलकर भाइयों ने भी फाल्गुन की चौथ का व्रत किया।"],
      bodyEn: ["When the young woman found riches in her home she feared someone would accuse her of theft. Vishnu Sharma received them as Ganesha’s gift. The other households suspected him of handing over his savings. He explained what their sister-in-law had actually done for him when she had little to give. In time the brothers, too, took up the Chaturthi of Phalguna."],
    },
  ],
});
