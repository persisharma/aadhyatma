import type { DevotionalArt } from '@/utils/devotionalShareLayout';
import type { CachedAssetRequest } from '@/utils/assetCache';
import { assetBaseUrl, remoteAssetRequest, type RemoteAssetManifest } from './assetManifest';
import { devotionalSceneArt, devotionalScenes } from './devotionalScenes';
import devotionalShareManifestJson from './devotionalShareManifest.json';

const devotionalShareManifest: RemoteAssetManifest = devotionalShareManifestJson;

/** Complete portrait paintings; every card slice uses its own master. */
export const devotionalSubjectArt = {
  ...devotionalSceneArt,
  parshuram: 'parshuram',
  'mahakaal': 'mahakaal',
  'lakshmi': 'lakshmi',
  'khatu-shyam': 'khatu-shyam',
  'shani': 'shani',
  'dattatreya': 'dattatreya',
  'ganga': 'ganga',
  'kali': 'kali',
  'kubera': 'kubera',
  'radha': 'radha',
  'kartikeya': 'kartikeya',
  'narasimha': 'narasimha',
  'navagraha': 'navagraha',
  'gayatri': 'gayatri',
  'santoshi': 'santoshi',
  'ahoi': 'ahoi',
  'vaishno': 'vaishno',
  'ekadashi': 'ekadashi',
  'tulsi': 'tulsi',
  'shakambhari': 'shakambhari',
} as const;
export type DevotionalSubjectArt = keyof typeof devotionalSubjectArt;
export function isDevotionalSubjectArt(art: DevotionalArt): art is DevotionalSubjectArt {
  return Object.prototype.hasOwnProperty.call(devotionalSubjectArt, art);
}
export function devotionalPlateArt(art: DevotionalArt) {
  return art === 'prayer' ? 'ganesha' : art;
}

export const devotionalSourceArt: Readonly<Record<string, DevotionalArt>> = {
  'parshuram-stotram': 'parshuram',
  'aditya-hridayam': 'surya',
  'kanakadhara-stotram': 'lakshmi', 'shri-suktam': 'lakshmi',
  'kalabhairav-ashtakam': 'shiva', 'hanuman-bahuk': 'hanuman',
  'durga-devi-kavacham': 'durga', 'durga-argala-stotram': 'durga',
  'durga-kilak-stotram': 'durga', 'durga-saptashati-chapter-1': 'durga',
  'durga-saptashati-chapter-2': 'durga',
  'durga-saptashati-chapter-3': 'durga',
  'durga-saptashati-chapter-4': 'durga',
  'durga-saptashati-chapter-5': 'durga',
  'durga-saptashati-chapter-6': 'durga',
  'durga-saptashati-chapter-7': 'durga',
  'durga-saptashati-chapter-8': 'durga',
  'durga-saptashati-chapter-9': 'durga',
  'durga-saptashati-chapter-10': 'durga',
  'durga-saptashati-chapter-11': 'durga',
  'durga-saptashati-chapter-12': 'durga',
  'durga-saptashati-chapter-13': 'durga',
  // Poet collections use the existing neutral master, with no invented deity portrait.
  'kabir-bhakti-dohe': 'prayer', 'rahim-bhakti-dohe': 'prayer',
  'gita-saar': 'krishna', 'bhagavad-gita': 'krishna', 'krishna-stotram': 'krishna',
  'srimad-bhagavatam': 'krishna', 'gopala-stotram': 'krishna',
  'shiva-strotam': 'shiva', 'om-namah-shivaya': 'mahakaal', 'mahamrityunjaya-mantra': 'shiva',
  'durga-stotram': 'durga', 'saraswati-stotram': 'saraswati',
  'saraswati-moola-mantra': 'saraswati', 'vidyarambha-prarthana': 'saraswati',
  'ganesh-stotram': 'ganesha', 'vishnu-sahasranama': 'vishnu',
  'om-namo-bhagavate-vasudevaya': 'vishnu', 'hanuman-ashtak': 'hanuman',
  sundarkand: 'hanuman', 'bajrang-baan': 'hanuman', 'ram-stuti': 'rama',
  ramcharitmanas: 'rama', 'valmiki-ramayan': 'rama', 'hare-krishna-mahamantra': 'krishna',
  'gayatri-mantra': 'surya', 'surya-namaskar': 'surya', 'bhojan-mantra': 'krishna',
  'ganapati-gam-mantra': 'ganesha', 'om-namo-narayanaya': 'vishnu',
  'mahalakshmi-mantra': 'lakshmi', 'kubera-mantra': 'kubera',
  'krishna-beej-mantra': 'krishna', 'rudra-mantra': 'shiva', 'sita-ram-naam': 'rama', 'om-ham-hanumate-namah': 'hanuman',
  'rama-moola-mantra': 'rama', 'navarna-mantra': 'durga', 'shani-moola-mantra': 'shani',
  'hanuman-moola-mantra': 'hanuman', 'shri-ram-jai-ram': 'rama', 'durga-beej-mantra': 'durga',
  'surya-beej-mantra': 'surya',
  'gau-seva': 'prayer', 'matribhumi-vandana': 'prayer', 'prabhati-shloka': 'prayer',
  'sandhya-deepam': 'prayer', 'tulsi-puja': 'tulsi', 'ratri-shloka': 'rama',
  // Chalisas, aartis, ashtakams, suktams, kavachs and stutis: a painted deity
  // only when the text is addressed to it by name; general prayers retain the neutral plate.
  'gayatri-chalisa': 'gayatri', 'khatu-shyam-chalisa': 'khatu-shyam', 'lakshmi-chalisa': 'lakshmi',
  'gayatri-aarti': 'gayatri', 'khatu-shyam-aarti': 'khatu-shyam', 'om-jai-lakshmi-mata': 'lakshmi',
  'satyanarayan-aarti': 'vishnu',
  'shani-aarti': 'shani', 'dattatreya-aarti': 'dattatreya', 'om-jai-gange-mata': 'ganga',
  'ambe-tu-hai-jagdambe-kali': 'kali', 'kubera-aarti': 'kubera', 'santoshi-mata-aarti': 'santoshi',
  'ahoi-mata-aarti': 'ahoi', 'vaishno-devi-aarti': 'vaishno', 'ekadashi-mata-aarti': 'ekadashi',
  'tulsi-aarti': 'tulsi', 'shakambhari-aarti': 'shakambhari',
  'mahalakshmi-ashtakam': 'lakshmi', radhashtakam: 'radha', 'subrahmanya-ashtakam': 'kartikeya',
  gangashtakam: 'ganga', 'narasimha-ashtakam': 'narasimha', 'datta-ashtakam': 'dattatreya',
  'shani-ashtakam': 'shani', 'kalika-ashtakam': 'kali',
  'kubera-stotram': 'kubera', 'navagraha-stotram': 'navagraha',
  'hanuman-chalisa': 'hanuman', 'hanuman-aarti': 'hanuman',
  'shiv-chalisa': 'shiva', 'om-jai-shiv-omkara': 'shiva', lingashtakam: 'mahakaal',
  rudrashtakam: 'shiva', 'shiva-kavacham': 'shiva',
  'durga-chalisa': 'durga', 'jai-ambe-gauri': 'durga', 'jay-adhya-shakti': 'durga',
  'bhavani-ashtakam': 'durga', 'devi-suktam': 'durga', 'durga-kavach': 'durga',
  'durga-stuti-arjuna': 'durga',
  'ganesh-chalisa': 'ganesha', 'jai-ganesh-deva': 'ganesha', 'ganesha-kavacham': 'ganesha',
  'ram-chalisa': 'rama', 'rama-raksha-stotra': 'rama',
  'krishna-chalisa': 'krishna', 'aarti-kunj-bihari': 'krishna', madhurashtakam: 'krishna',
  achyutashtakam: 'krishna', 'krishna-stuti': 'krishna',
  'vishnu-chalisa': 'vishnu', 'om-jai-jagdish': 'vishnu', 'narayana-suktam': 'vishnu',
  'purusha-suktam': 'vishnu',
  'saraswati-chalisa': 'saraswati', 'saraswati-aarti': 'saraswati',
  'surya-chalisa': 'surya', 'surya-ashtakam': 'surya',
};
const verseArt: Readonly<Record<string, DevotionalArt>> = {
  'prabhati-shloka:3': 'ganesha', 'vidyarambha-prarthana:1': 'ganesha',
  'vidyarambha-prarthana:3': 'prayer', 'ratri-shloka:2': 'shiva',
  'ratri-shloka:3': 'prayer', 'gau-seva:1': 'krishna',
  'bhojan-mantra:2': 'prayer', 'bhojan-mantra:3': 'prayer',
};
export function devotionalArtForVerse(v: { sourceId: string; chapter?: number; verseIndex?: number }): DevotionalArt {
  const { verseIndex, chapter, sourceId } = v;
  if (verseIndex != null && Number.isInteger(verseIndex) && Object.prototype.hasOwnProperty.call(devotionalScenes, sourceId)) {
    const match = devotionalScenes[sourceId].find(r => r.chapter === chapter && r.from <= verseIndex && verseIndex <= r.through);
    if (match && devotionalShareManifest.assets[match.art]) return match.art;
  }
  const art = verseArt[`${v.sourceId}:${v.verseIndex}`] ?? devotionalSourceArt[v.sourceId] ?? 'prayer';
  // Keep the existing Shiva painting until Mahakaal's public object is byte-verified.
  return art === 'mahakaal' && !devotionalShareManifest.assets.mahakaal ? 'shiva' : art;
}
/**
 * The complete portrait masters ship from R2 (prefix `devotional-share`), not the bundle.
 * `mobile/assets/devotional-share/` keeps the reviewed sources and their provenance;
 * `scripts/prepare-devotional-share.mjs` publishes them and writes this manifest.
 */
export function devotionalArtRequest(art: DevotionalArt): CachedAssetRequest | null {
  return remoteAssetRequest(devotionalShareManifest, art, assetBaseUrl());
}
