import type { HomeStackParamList } from '@/navigation/types';
import { bhagavatamVerseTarget } from '../bhagavatam';

type Reader = 'GitaReader' | 'BhagavatamReader' | 'ValmikiRamayanReader' | 'SundarkandReader'
  | 'RamcharitmanasReader' | 'GarudPuranReader' | 'StutiReader' | 'ChalisaReader' | 'VishnuSahasranamaReader';
type Destination = { [R in Reader]: [R, NonNullable<HomeStackParamList[R]>] }[Reader];
type Reading = { label: string; destination: Destination };

const gita = (chapter: number, verse: number): Reading => ({
  label: `श्रीमद्भगवद्गीता ${chapter}.${verse}`, destination: ['GitaReader', { chapter, initialIndex: verse - 1 }],
});
const bhagavat = (ref: string): Reading | undefined => {
  const target = bhagavatamVerseTarget(ref);
  return target && { label: `श्रीमद्भागवत ${ref}`, destination: ['BhagavatamReader', target] };
};
const ramayan = (chapter: number, initialIndex: number, ref: string): Reading => ({
  label: `वाल्मीकि रामायण ${ref}`, destination: ['ValmikiRamayanReader', { chapter, initialIndex }],
});
const sundarkand = (chapter: number, initialIndex: number, label: string): Reading => ({
  label: `सुन्दरकाण्ड · ${label}`, destination: ['SundarkandReader', { chapter, initialIndex }],
});
const saptashati = (chapter: number, verse: number): Reading => ({
  label: `दुर्गासप्तशती ${chapter}.${verse}`,
  destination: ['StutiReader', { stutiId: `durga-saptashati-chapter-${chapter}`, initialIndex: verse - 1 }],
});
const doha = (stutiId: string, verse: number, label: string): Reading => ({
  label, destination: ['StutiReader', { stutiId, initialIndex: verse - 1 }],
});

// Authored destinations for the shipped editions. The label names the passage
// opened, including where the manuscript and bundled numbering differ.
const byStory: Readonly<Record<string, Reading | undefined>> = {
  'katha-01': gita(2, 7),
  'katha-02': gita(6, 35),
  'katha-03': gita(11, 45),
  'katha-04': ramayan(2, 4040, '2.112.21'),
  'katha-05': ramayan(3, 2187, '3.68.26'),
  'katha-06': sundarkand(2, 12, 'दोहा २'),
  'katha-07': sundarkand(6, 18, 'दोहा १३'),
  'katha-08': sundarkand(11, 30, 'चौपाई ३३·५'),
  'katha-09': { label: 'रामचरितमानस · मंगलाचरण श्लोक १', destination: ['RamcharitmanasReader', { chapter: 1, initialIndex: 0 }] },
  'katha-10': bhagavat('10.9.18'),
  'katha-11': bhagavat('10.25.19'),
  'katha-12': bhagavat('10.81.9'),
  'katha-13': bhagavat('4.8.55'),
  'katha-14': bhagavat('7.8.17'),
  'katha-15': bhagavat('8.3.32'),
  'katha-16': saptashati(13, 7),
  'katha-17': saptashati(8, 37),
  'katha-18': saptashati(10, 2),
  'katha-19': { label: 'गरुड़ पुराण · बभ्रुवाहन का चयनित प्रसंग', destination: ['GarudPuranReader', { chapter: 5, initialIndex: 0 }] },
  'katha-20': { label: 'गरुड़ पुराण · पुष्कर का चयनित प्रसंग', destination: ['GarudPuranReader', { chapter: 8, initialIndex: 0 }] },
  'katha-21': doha('kabir-bhakti-dohe', 3, 'कबीर · दोहा ३'),
  'katha-22': doha('rahim-bhakti-dohe', 2, 'रहीम · दोहा २'),
  'katha-23': { label: 'हनुमान चालीसा · चौपाई ९', destination: ['ChalisaReader', { chalisaId: 'hanuman-chalisa', initialIndex: 10 }] },
  'katha-24': ramayan(6, 4653, '6.107.1 · आदित्यहृदय'),
  'katha-28': gita(2, 54),
  'katha-29': gita(3, 1),
  'katha-30': gita(3, 36),
  'katha-31': gita(6, 40),
  'katha-32': gita(10, 41),
  'katha-33': gita(18, 73),
  'katha-34': ramayan(1, 669, '1.19.8'),
  'katha-35': ramayan(1, 1933, '1.67.17'),
  'katha-36': ramayan(2, 441, '2.11.20'),
  'katha-37': ramayan(2, 1171, '2.27.3'),
  'katha-38': ramayan(2, 1950, '2.51.1 · गुह का प्रसंग'),
  'katha-39': ramayan(2, 2754, '2.72.1'),
  'katha-40': ramayan(4, 186, '4.3.28'),
  'katha-41': ramayan(4, 622, '4.15.12'),
  'katha-42': ramayan(4, 2055, '4.53.8'),
  'katha-43': ramayan(4, 2168, '4.58.1'),
  'katha-44': ramayan(5, 1675, '5.38.69'),
  'katha-45': ramayan(6, 4965, '6.114.100'),
  'katha-74': ramayan(1, 1279, '1.43.3'),
  'katha-76': saptashati(1, 67),
  'katha-77': saptashati(2, 6),
  'katha-78': saptashati(3, 25),
  'katha-79': saptashati(4, 1),
  'katha-80': saptashati(5, 1),
  'katha-81': saptashati(11, 1),
  'katha-88': { label: 'विष्णुसहस्रनाम · युधिष्ठिर के प्रश्न', destination: ['VishnuSahasranamaReader', { chapter: 1, initialIndex: 8 }] },
  'katha-93': doha('kabir-bhakti-dohe', 2, 'कबीर · दोहा २'),
};

export const kathaReading = (id: string) => byStory[id];
