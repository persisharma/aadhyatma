import type { BhajanGroupId } from './ids';

export {
  bhajanCatalog,
  bhajanIds,
  bhajanGroupOf,
  BHAJAN_REGIONS,
  type BhajanCatalogRow,
  type BhajanGroupId,
  type BhajanRegion,
} from './ids';

/** Same page shape as an aarti verse, so the shared `VersePage` renders it. */
export type BhajanVerse = {
  id: string;
  type: 'refrain' | 'stanza';
  section: 'body';
  number: number;
  labelHi: string;
  labelEn: string;
  lines: string[];
  linesEn: string[];
  meaningHi: string;
  meaningEn: string;
  meaningGu?: string;
  meaningKn?: string;
  meaningMr?: string;
  meaningTe?: string;
};

export type BhajanData = {
  id: string;
  titleHi: string;
  titleEn: string;
  subtitleHi: string;
  subtitleEn: string;
  group: BhajanGroupId;
  /** Poet or tradition, e.g. मीराबाई / Meerabai, पारम्परिक / Traditional. */
  attributionHi: string;
  attributionEn: string;
  /** Spoken language of the lines, e.g. `hi`, `raj` (Rajasthani), `bho` (Bhojpuri). */
  language: string;
  source: {
    baseText: string;
    referenceUrls: string[];
    retrievedOn: string;
    notes?: string;
    maintainerAttestation?: string;
    canonicalEditionStatus?: string;
    canonicalEditionUrls?: string[];
  };
  counts: { totalVerses: number };
  verses: BhajanVerse[];
};

/**
 * Payload loaders, keyed by catalog id. `require` thunks keep every JSON out of
 * module evaluation until a reader (or the search index) asks for it.
 * `bhajanLibrary.test.ts` pins this map to `bhajanCatalog` one-to-one.
 */
export const bhajanLoaders: Readonly<Record<string, () => unknown>> = {
  'ganesh-sharanam': () => require('./ganesh-sharanam.json'),
  'hari-sundar-nand-mukund': () => require('./hari-sundar-nand-mukund.json'),
  'mere-to-girdhar-gopal': () => require('./mere-to-girdhar-gopal.json'),
  'jai-durge-durgati-pariharini': () => require('./jai-durge-durgati-pariharini.json'),
  'aaj-biraj-mein-hori-re-rasiya': () => require('./aaj-biraj-mein-hori-re-rasiya.json'),
  'mhane-chakar-rakho-ji': () => require('./mhane-chakar-rakho-ji.json'),
  'jhini-jhini-bini-chadariya': () => require('./jhini-jhini-bini-chadariya.json'),
  'jay-jay-bhairavi': () => require('./jay-jay-bhairavi.json'),
  'raghupati-raghav-rajaram': () => require('./raghupati-raghav-rajaram.json'),
  'payo-ji-maine-ram-ratan-dhan': () => require('./payo-ji-maine-ram-ratan-dhan.json'),
  'pag-ghungroo-bandh-meera-nachi': () => require('./pag-ghungroo-bandh-meera-nachi.json'),
  'man-lago-mero-yaar-fakiri-mein': () => require('./man-lago-mero-yaar-fakiri-mein.json'),
  'jai-jai-radha-raman-hari-bol': () => require('./jai-jai-radha-raman-hari-bol.json'),
  'shri-krishna-govind-hare-murari': () => require('./shri-krishna-govind-hare-murari.json'),
  'thumak-chalat-ramchandra': () => require('./thumak-chalat-ramchandra.json'),
  'kanch-hi-bans-ke-bahangiya': () => require('./kanch-hi-bans-ke-bahangiya.json'),
  'sundar-te-dhyan': () => require('./sundar-te-dhyan.json'),
  'vaishnav-jan-to': () => require('./vaishnav-jan-to.json'),
  'gokul-mein-bajat-badhai': () => require('./gokul-mein-bajat-badhai.json'),
  'jag-mein-sundar-hain-do-naam': () => require('./jag-mein-sundar-hain-do-naam.json'),
  'jai-bhola-bhandari': () => require('./jai-bhola-bhandari.json'),
};

const cache = new Map<string, BhajanData>();

export function getBhajan(id: string): BhajanData | null {
  const cached = cache.get(id);
  if (cached) return cached;
  const load = bhajanLoaders[id];
  if (!load) return null;
  const data = load() as BhajanData;
  cache.set(id, data);
  return data;
}
