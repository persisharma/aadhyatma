import { fullContent } from '../_helpers';
import { monthlyReadings } from '../monthly';

// Keep the first six pages of the original anthology at their saved positions.
const order = ['bhalachandra', 'vikata', 'ganadhipa', 'lambodara', 'heramba', 'ekadanta',
  'krishnapingala', 'gajanana', 'vighnaraja', 'vakratunda', 'akhuratha', 'dwijapriya', 'vibhuvana'];
const episodes = order.map(slug => {
  const reading = monthlyReadings.find(item => item.id === `${slug}-sankashti-katha`)!;
  return { id: slug, titleHi: reading.titleHi, titleEn: reading.titleEn,
    bodyHi: reading.sections.flatMap(section => section.bodyHi),
    bodyEn: reading.sections.flatMap(section => section.bodyEn),
  };
});

export default fullContent({
  id: 'sankashti-chaturthi-vrat-katha', titleHi: 'संकष्टी चतुर्थी कथा संग्रह', titleEn: 'Sankashti Chaturthi Story Collection',
  sourceUrls: [...new Set(monthlyReadings.filter(item => item.id.endsWith('-sankashti-katha')).flatMap(item => item.sourceUrls ?? []))],
  sections: [{
    id: 'monthly-cycle', titleHi: 'कृष्ण पक्ष की चौथ', titleEn: 'The waning fourth',
    bodyHi: ['पूर्णिमा के बाद की चौथ को गणपति की संकष्टी मानने की परंपरा है। इस संग्रह में माघ की लम्बोदर चौथ पर कुम्हार के आँवे में मिले बालक की कथा आती है। भाद्रपद की हेरम्ब चौथ पर दमयन्ती शरभंग ऋषि से अपने बिछुड़े परिवार का पता पूछती हैं।',
      'यहाँ मास के नाम पूर्णिमांत पद्धति से दिए गए हैं। अमांत गणना में कृष्ण पक्ष का मास एक नाम पीछे होता है। अधिक मास की कृष्ण चौथ का पाठ भी इस संग्रह में है।'],
    bodyEn: ['In the Sankashti tradition the fourth tithi after the full moon belongs to Ganesha. On Lambodara in Magha a mother finds her child alive in a potter’s kiln. On Heramba in Bhadrapada it is Damayanti who seeks her lost family and meets Sharabhanga.',
      'The month names in this collection follow the Purnimanta calendar. In the Amanta calendar the same waning fortnight carries the preceding month’s name. The collection also includes a reading for the extra lunar month.'],
  }, ...episodes],
});
