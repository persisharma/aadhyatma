import type { Deity } from '../texts';

/**
 * Bhajan text shelf (भजन संग्रह) — the launch-safe half of the registry.
 *
 * Kept apart from `index.ts` so launch-path modules (`entryRoutes`,
 * `backgrounds`, `searchIndex`) can read ids and groups without pulling any
 * bhajan payload into the static launch graph (`launchGraph.test.ts`).
 *
 * A row is added here only after its JSON clears RULEBOOK §11.1–§11.6 (two
 * independent published sources, verbatim lines, complete text) and RULEBOOK §34. The
 * acquisition backlog — including rows on copyright or identity hold — lives in
 * `docs/content-parity/bhajan-library.md`, never here.
 *
 * Ids are persisted in bookmarks, reading progress and routines: append only,
 * never rename or reuse one.
 */

/**
 * Groups that are not a deity: regional devotional traditions. Devotional only —
 * a folk song with no devotional subject (Kesariya Balam, Ghoomar) never ships
 * on this shelf (RULEBOOK §34.5).
 */
export type BhajanRegion = 'rajasthani' | 'lok-bhajan';

/** Where a bhajan sits on the shelf: under the deity it addresses, or a region. */
export type BhajanGroupId = Deity | BhajanRegion;

export type BhajanCatalogRow = {
  id: string;
  group: BhajanGroupId;
};

/**
 * Bhajans with collated source references, in shelf order within each group.
 * An empty catalog hides the shelf door.
 */
export const bhajanCatalog: readonly BhajanCatalogRow[] = [
  { id: 'ganesh-sharanam', group: 'ganesha' },
  { id: 'hari-sundar-nand-mukund', group: 'krishna' },
  { id: 'mere-to-girdhar-gopal', group: 'rajasthani' },
  { id: 'jai-durge-durgati-pariharini', group: 'durga' },
  { id: 'aaj-biraj-mein-hori-re-rasiya', group: 'lok-bhajan' },
  { id: 'mhane-chakar-rakho-ji', group: 'rajasthani' },
  { id: 'jhini-jhini-bini-chadariya', group: 'rajasthani' },
  { id: 'jay-jay-bhairavi', group: 'lok-bhajan' },
  { id: 'raghupati-raghav-rajaram', group: 'rama' },
  { id: 'payo-ji-maine-ram-ratan-dhan', group: 'rama' },
  { id: 'pag-ghungroo-bandh-meera-nachi', group: 'rajasthani' },
  { id: 'man-lago-mero-yaar-fakiri-mein', group: 'rajasthani' },
  { id: 'jai-jai-radha-raman-hari-bol', group: 'krishna' },
  { id: 'shri-krishna-govind-hare-murari', group: 'krishna' },
  { id: 'thumak-chalat-ramchandra', group: 'rama' },
  { id: 'kanch-hi-bans-ke-bahangiya', group: 'lok-bhajan' },
  { id: 'sundar-te-dhyan', group: 'lok-bhajan' },
  { id: 'vaishnav-jan-to', group: 'lok-bhajan' },
  { id: 'gokul-mein-bajat-badhai', group: 'krishna' },
  { id: 'jag-mein-sundar-hain-do-naam', group: 'krishna' },
  { id: 'jai-bhola-bhandari', group: 'shiva' },
];

export const bhajanIds: ReadonlySet<string> = new Set(bhajanCatalog.map((row) => row.id));

export function bhajanGroupOf(id: string): BhajanGroupId | undefined {
  return bhajanCatalog.find((row) => row.id === id)?.group;
}

/** Region groups follow every deity group on the shelf, in this order. */
export const BHAJAN_REGIONS: readonly { id: BhajanRegion; nameHi: string; nameEn: string }[] = [
  { id: 'rajasthani', nameHi: 'राजस्थानी भजन', nameEn: 'Rajasthani Bhajans' },
  { id: 'lok-bhajan', nameHi: 'लोक भजन', nameEn: 'Folk Bhajans' },
];
