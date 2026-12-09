import { fullContent } from '../_helpers';
import { sankashtiReadings, sankashtiSource, sankashtiPrintEdition } from '../../monthlyKatha';

const reading = sankashtiReadings[5];
export default fullContent({
  id: reading.id, titleHi: reading.nameHi, titleEn: reading.nameEn,
  sourceUrls: [sankashtiSource(reading.slug), sankashtiPrintEdition],
  sections: [
    {
      id: 'opening', titleHi: "बिछुड़ी हुई दमयन्ती", titleEn: "Damayanti in exile",
      bodyHi: ["नल अपना राज्य खो चुके थे। परिवार भी ऐसा बिछड़ा कि राजा को दूसरे नगर में घोड़े सँभालने का काम करना पड़ा। दमयन्ती को न पति का ठिकाना मालूम था, न घर लौटने का उपाय। वन में उनकी भेंट शरभंग ऋषि से हुई। उन्होंने ऋषि से पूछा कि वे नल को फिर कब देख पाएँगी।"],
      bodyEn: ["After Nala lost his kingdom his family was scattered. The former king found work caring for horses in another town. Damayanti could see no way to bring the family together. In the forest she met Sharabhanga and asked the sage when she might see Nala again."],
    },
    {
      id: 'return', titleHi: "शरभंग का उपदेश", titleEn: "Sharabhanga’s counsel",
      bodyHi: ["शरभंग ने भाद्रपद के कृष्ण पक्ष की चौथ बताई। उस दिन हेरम्ब गणेश का स्मरण करके दमयन्ती ने व्रत आरम्भ किया और आगे भी मास की चौथ पर पूजा करती रहीं। कथा में कुछ मास बीतने पर उनका पति और पुत्र से मिलन होता है। नल को राज्य वापस मिलता है और परिवार फिर साथ रहने लगता है।"],
      bodyEn: ["Sharabhanga directed her to Heramba Ganesha on Bhadrapada’s waning fourth. Damayanti began her vow there and continued the worship as the months turned. After months of waiting, the family met again. Nala and their son returned to her, and the family recovered the kingdom they had lost."],
    },
  ],
});
