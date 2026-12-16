import type { ImageSourcePropType } from 'react-native';

const art = {
  bhagavatamKrishna: require('./bhagavatam-krishna.webp'),
  bhishma: require('./bhishma.webp'),
  braj: require('./braj.webp'),
  deviMahatmya: require('./devi-mahatmya.webp'),
  dohaManuscripts: require('./doha-manuscripts.webp'),
  durgaLion: require('./durga-lion.webp'),
  ganga: require('./ganga.webp'),
  garudPuran: require('./garud-puran.webp'),
  gitaDialogue: require('./gita-dialogue.webp'),
  gitaSaar: require('./gita-saar.webp'),
  govardhan: require('./govardhan.webp'),
  hanumanHymns: require('./hanuman-hymns.webp'),
  hanumanSita: require('./hanuman-sita.webp'),
  homeAarti: require('./home-aarti.webp'),
  kabir: require('./kabir.webp'),
  kathaAshram: require('./katha-ashram.webp'),
  kathaGarudPretas: require('./katha-garud-pretas.webp'),
  kathaGitaConversation: require('./katha-gita-conversation.webp'),
  kathaSavitri: require('./katha-savitri.webp'),
  kathaVishvamitra: require('./katha-vishvamitra.webp'),
  narada: require('./narada.webp'),
  narasimhaPrahlada: require('./narasimha-prahlada.webp'),
  ramaDarbar: require('./rama-darbar.webp'),
  ramaHanuman: require('./rama-hanuman.webp'),
  saptahEntry: require('./saptah-entry.webp'),
  shiva: require('./shiva.webp'),
  sundarkand: require('./sundarkand.webp'),
  upanishadScripture: require('./upanishad-scripture.webp'),
  valmiki: require('./valmiki.webp'),
  varaha: require('./varaha.webp'),
  vishvarupa: require('./vishvarupa.webp'),
  yamunaCrossing: require('./yamuna-crossing.webp'),
} as const satisfies Record<string, ImageSourcePropType>;

export const kathaVachanThumbnail = art.kathaAshram;
export const vratKathaThumbnail = art.homeAarti;

export const granthThumbnails: Readonly<Partial<Record<string, ImageSourcePropType>>> = {
  'bhagavad-gita': art.gitaDialogue,
  'srimad-bhagavatam': art.bhagavatamKrishna,
  'gita-saar': art.gitaSaar,
  'katha-vachan': kathaVachanThumbnail,
  'garud-puran': art.garudPuran,
  sundarkand: art.sundarkand,
  ramcharitmanas: art.ramaDarbar,
  'durga-saptashati-core': art.durgaLion,
  'valmiki-ramayan': art.valmiki,
  'kabir-bhakti-dohe': art.kabir,
  'rahim-bhakti-dohe': art.dohaManuscripts,
};

/** Wide covers for the Pustakalay Granth shelf, framed like Home's featured readings. */
export const granthTileThumbnails: Readonly<Partial<Record<string, ImageSourcePropType>>> = {
  'bhagavad-gita': require('./granth-tile-bhagavad-gita.webp'),
  'srimad-bhagavatam': require('./granth-tile-srimad-bhagavatam.webp'),
  'gita-saar': require('./granth-tile-gita-saar.webp'),
  'katha-vachan': require('./granth-tile-katha-vachan.webp'),
  'garud-puran': require('./granth-tile-garud-puran.webp'),
  sundarkand: require('./granth-tile-sundarkand.webp'),
  ramcharitmanas: require('./granth-tile-ramcharitmanas.webp'),
  'durga-saptashati-core': require('./granth-tile-durga-saptashati-core.webp'),
  'valmiki-ramayan': require('./granth-tile-valmiki-ramayan.webp'),
  'kabir-bhakti-dohe': require('./granth-tile-kabir-bhakti-dohe.webp'),
  'rahim-bhakti-dohe': require('./granth-tile-rahim-bhakti-dohe.webp'),
};

export const kathaChapterThumbnails: Readonly<Partial<Record<number, ImageSourcePropType>>> = {
  1: art.vishvarupa,
  2: art.valmiki,
  3: art.hanumanSita,
  4: art.bhagavatamKrishna,
  5: art.durgaLion,
  6: art.kathaGarudPretas,
  7: art.hanumanHymns,
  8: art.dohaManuscripts,
  9: art.kathaGitaConversation,
  10: art.kathaVishvamitra,
  11: art.ramaHanuman,
  12: art.bhishma,
  13: art.kathaSavitri,
  14: art.yamunaCrossing,
  15: art.narasimhaPrahlada,
  16: art.shiva,
  17: art.deviMahatmya,
  18: art.upanishadScripture,
  19: art.homeAarti,
};

export const saptahThumbnail = art.saptahEntry;

export const saptahDayThumbnails: Readonly<Partial<Record<number, ImageSourcePropType>>> = {
  1: art.narada,
  2: art.varaha,
  3: art.narasimhaPrahlada,
  4: art.yamunaCrossing,
  5: art.govardhan,
  6: art.braj,
  7: art.ganga,
};

/** Reuse offline miniatures only. Never import the full-size reader or share masters here. */
export const granthArt = {
  ashoka: require('../icons/observance-thumbnails/hanuman-sita.webp'),
  ...art,
  vishnu: require('../icons/observance-thumbnails/source-vishnu-narayana.webp'),
  flute: require('../icons/observance-thumbnails/deity-krishna-bansuri.webp'),
  radha: require('../icons/observance-thumbnails/deity-radha-krishna.webp'),
  prahlad: require('../icons/observance-thumbnails/deity-narasimha-prahlad.webp'),
  parvati: require('../icons/observance-thumbnails/deity-parvati-bhavani.webp'),
  sun: require('../icons/observance-thumbnails/deity-surya.webp'),
  shiv: require('../icons/observance-thumbnails/shiva.webp'),
  child: require('../icons/observance-scenes/bal-krishna-makhan-muted.webp'),
  herd: require('../icons/observance-scenes/krishna-gau-mata.webp'),
  sage: require('../icons/observance-portraits/narada.webp'),
  boar: require('../icons/observance-portraits/varaha.webp'),
  cow: require('../icons/observance-portraits/gau-mata.webp'),
  moon: require('../icons/observance-portraits/chandra.webp'),
  yama: require('../icons/observance-portraits/yama.webp'),
  kalki: require('../icons/observance-portraits/kalki.webp'),
  matsya: require('../icons/observance-portraits/matsya.webp'),
  vamana: require('../icons/observance-portraits/vamana.webp'),
  parashurama: require('../icons/observance-portraits/parashurama.webp'),
  balarama: require('../icons/observance-portraits/balarama.webp'),
  dhanvantari: require('../icons/observance-portraits/dhanvantari.webp'),
  naga: require('../icons/observance-portraits/naga.webp'),
} as const satisfies Record<string, ImageSourcePropType>;
