import { fullContent } from '../_helpers';
import { sankashtiReadings, sankashtiSource, sankashtiPrintEdition } from '../../monthlyKatha';

const reading = sankashtiReadings[1];
export default fullContent({
  id: reading.id, titleHi: reading.nameHi, titleEn: reading.nameEn,
  sourceUrls: [sankashtiSource(reading.slug), sankashtiPrintEdition],
  sections: [
    {
      id: 'opening', titleHi: "एक घर की दो माताएँ", titleEn: "Two mothers under one roof",
      bodyHi: ["धर्मकेतु की पत्नियाँ सुशीला और चंचला एक ही घर में रहती थीं। सुशीला की बेटी थी और चंचला का बेटा। चंचला अपनी संतान पर गर्व करके सुशीला के व्रत का उपहास करती थी। सुशीला ने मन की पीड़ा गणपति के सामने रखी। बेटी को गणपति का वर मिला और घर का पुराना वैर और गहरा हुआ।"],
      bodyEn: ["Dharmaketu’s two wives raised their children in the same household. Chanchala took pride in having a son and mocked Sushila, whose child was a girl, for all the time she spent in prayer. Sushila turned to Ganesha with her hurt. When her daughter received his blessing, Chanchala’s envy grew."],
    },
    {
      id: 'return', titleHi: "कुएँ से लौटी बेटी", titleEn: "The girl at the well",
      bodyHi: ["चंचला ने लड़की को कुएँ में गिरा दिया। उसे लगा कि अब उसका किया हुआ कौन जान पाएगा। पर बेटी जीवित अपनी माँ के पास लौट आई। उसे सकुशल देखकर चंचला ने सुशीला के सामने अपना अपराध स्वीकार किया। सुशीला ने उसे क्षमा किया। कथा के अंत में दोनों स्त्रियाँ गणेश का व्रत करती हैं और एक-दूसरे के प्रति उनका स्नेह फिर जागता है।"],
      bodyEn: ["Chanchala pushed the girl into a well. She expected never to see the child again. Yet the girl came home alive, and her mother took her in her arms. Chanchala could no longer conceal what she had done. She went to Sushila and asked forgiveness. The story closes with the two women sharing the observance that had once divided their house."],
    },
  ],
});
