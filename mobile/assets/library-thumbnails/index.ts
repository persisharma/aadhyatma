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
