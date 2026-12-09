import { fullContent } from '../_helpers';
import { sankashtiReadings, sankashtiSource, sankashtiPrintEdition } from '../../monthlyKatha';

const reading = sankashtiReadings[2];
export default fullContent({
  id: reading.id, titleHi: reading.nameHi, titleEn: reading.nameEn,
  sourceUrls: [sankashtiSource(reading.slug), sankashtiPrintEdition],
  sections: [
    {
      id: 'opening', titleHi: "दयादेव के घर की रीति", titleEn: "A vow brought to a new home",
      bodyHi: ["दयादेव की बड़ी बहू अपने मायके में गणेश चतुर्थी का व्रत करती आई थी। ब्याह के बाद उसने ससुराल में भी व्रत रखने की इच्छा जताई। घरवालों ने समझा कि सुखी गृहस्थी में ऐसे व्रत की क्या आवश्यकता। समय बीता। उसी कुल में अगली पीढ़ी का विवाह आया और विवाह के बीच वर लापता हो गया।"],
      bodyEn: ["Dayadeva’s eldest daughter-in-law wanted to continue the Chaturthi worship she had learned as a girl. Her new family could see little reason for a vow in a house where everyone was comfortable. Years later, at the wedding of Dayadeva’s grandson, the bridegroom vanished. The celebrations stopped."],
    },
    {
      id: 'return', titleHi: "अधूरा विवाह", titleEn: "The wedding resumes",
      bodyHi: ["जिस कन्या का विवाह हो रहा था, उसने गणेश से अपने वर के लौटने की प्रार्थना की। ब्राह्मण के रूप में आए गणेश ने उसे धीरज दिया। सोमशर्मा को वन में वह युवक मिला और वे उसे नगर ले आए। दयादेव ने अतिथि का आदर किया। घरवालों ने फिर मंडप सजाया और अधूरा विवाह संपन्न हुआ।"],
      bodyEn: ["The bride prayed to Ganesha for the return of her husband. In the old telling he came to her as a brahmin and assured her they would meet again. Somasharma found the lost young man in the forest and brought him back. Dayadeva received him as an honoured guest. The family built another wedding pavilion and finished the ceremony."],
    },
  ],
});
