// Monthly titles use the Purnimanta convention of the app's Sankashti calendar.
export const sankashtiReadings = [
  { id: 'bhalachandra-sankashti-katha', nameHi: 'चैत्र · भालचन्द्र संकष्टी कथा', nameEn: 'Chaitra · Bhalachandra Sankashti Katha', slug: 'bhalachandra' },
  { id: 'vikata-sankashti-katha', nameHi: 'वैशाख · विकट संकष्टी कथा', nameEn: 'Vaishakha · Vikata Sankashti Katha', slug: 'vikata' },
  { id: 'ekadanta-sankashti-katha', nameHi: 'ज्येष्ठ · एकदन्त संकष्टी कथा', nameEn: 'Jyeshtha · Ekadanta Sankashti Katha', slug: 'ekadanta' },
  { id: 'krishnapingala-sankashti-katha', nameHi: 'आषाढ़ · कृष्णपिंगल संकष्टी कथा', nameEn: 'Ashadha · Krishnapingala Sankashti Katha', slug: 'krishnapingala' },
  { id: 'gajanana-sankashti-katha', nameHi: 'श्रावण · गजानन संकष्टी कथा', nameEn: 'Shravana · Gajanana Sankashti Katha', slug: 'gajanana' },
  { id: 'heramba-sankashti-katha', nameHi: 'भाद्रपद · हेरम्ब संकष्टी कथा', nameEn: 'Bhadrapada · Heramba Sankashti Katha', slug: 'heramba' },
  { id: 'vighnaraja-sankashti-katha', nameHi: 'आश्विन · विघ्नराज संकष्टी कथा', nameEn: 'Ashwina · Vighnaraja Sankashti Katha', slug: 'vighnaraja' },
  { id: 'vakratunda-sankashti-katha', nameHi: 'कार्तिक · वक्रतुण्ड संकष्टी कथा', nameEn: 'Kartika · Vakratunda Sankashti Katha', slug: 'vakratunda' },
  { id: 'ganadhipa-sankashti-katha', nameHi: 'मार्गशीर्ष · गणाधिप संकष्टी कथा', nameEn: 'Margashirsha · Ganadhipa Sankashti Katha', slug: 'ganadhipa' },
  { id: 'akhuratha-sankashti-katha', nameHi: 'पौष · आखुरथ संकष्टी कथा', nameEn: 'Pausha · Akhuratha Sankashti Katha', slug: 'akhuratha' },
  { id: 'lambodara-sankashti-katha', nameHi: 'माघ · लम्बोदर संकष्टी कथा', nameEn: 'Magha · Lambodara Sankashti Katha', slug: 'lambodara' },
  { id: 'dwijapriya-sankashti-katha', nameHi: 'फाल्गुन · द्विजप्रिय संकष्टी कथा', nameEn: 'Phalguna · Dwijapriya Sankashti Katha', slug: 'dwijapriya' },
];

export const sankashtiSource = (slug: string) =>
  `https://www.drikpanchang.com/vrat-katha/sankashti/${slug}/${slug}-sankashti-vrat-katha.html`;

export const sankashtiPrintEdition = 'https://archive.org/details/kwsE_ganesh-chaturthi-vrat-kathaye-randhir-prakashan-haridwar';
