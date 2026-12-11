import { backgroundImages } from '@assets/backgrounds';
import { chalisaImages } from '@assets/chalisa';
import { garudPuranImages } from '@assets/garud-puran';
import { gitaImages } from '@assets/gita';
import { shivaStrotamImages } from '@assets/shiva-strotam';
import { aartiIdByIndex } from './aarti/ids';
import { BHAGAVATAM_ID } from './bhagavatam';
import { bhajanGroupOf } from './bhajan/ids';
import { categories } from './categories';
import { deities } from './deities';
import { japamMantras } from './japam';
import { library, type ContentCategory, type Deity } from './texts';

import type { BackgroundImage } from './backgroundAsset';
export type { BackgroundImage } from './backgroundAsset';

type ReaderBackgroundVerse = {
  id?: string;
  stanza?: number;
};

const categoryBackgrounds: Record<ContentCategory, BackgroundImage> = {
  granth: backgroundImages.category_granth_open_scripture,
  stotram: backgroundImages.category_stotram_hymn_scroll,
  chalisa: backgroundImages.category_chalisa_booklet_mala,
  japam: backgroundImages.category_japam_mala,
  aarti: backgroundImages.category_aarti_diya,
  // Theerth has no faded-sketch background of its own yet — the CategoryList
  // re-uses the granth scripture image as a neutral parchment plate while
  // PRD-07 Phase 4 commissions a dedicated kshetra sketch. Replace once
  // the asset lands.
  theerth: backgroundImages.category_granth_open_scripture,
  sanskar: backgroundImages.source_gayatri_savitri_sun,
  kavacham: backgroundImages.category_kavacham_protection,
  // Ashtakam reuses the hymn-scroll plate (Stotram-family form). Per-text reader
  // backgrounds resolve by source id below (Lingashtakam → Shiva sketch).
  ashtakam: backgroundImages.category_stotram_hymn_scroll,
  suktam: backgroundImages.category_stotram_hymn_scroll,
  // Bhajan shelf reuses the diya plate (sung devotion, like aarti). Each
  // bhajan's reader resolves to its group deity's plate (getSourceBackground).
  bhajan: backgroundImages.category_aarti_diya,
  // No `stuti` key — स्तुति folded into `stotram` (not a category). Its texts
  // resolve per-id reader backgrounds via sourceBackgrounds below.
};

const deityBackgrounds: Record<Deity, BackgroundImage> = {
  rama: backgroundImages.deity_rama_darbar,
  krishna: backgroundImages.deity_krishna_bansuri,
  vishnu: backgroundImages.source_vishnu_narayana,
  shiva: shivaStrotamImages.shiva,
  hanuman: chalisaImages.hanuman_sea,
  durga: backgroundImages.deity_durga_lion,
  ganesha: backgroundImages.deity_ganesha_modak,
  savitr: backgroundImages.source_gayatri_savitri_sun,
  saraswati: backgroundImages.deity_saraswati_veena,
  lakshmi: backgroundImages.deity_lakshmi,
  surya: backgroundImages.deity_surya,
  radha: backgroundImages.deity_radha_krishna,
  kartikeya: backgroundImages.theerth_vetrimalai_murugan,
  kubera: backgroundImages.deity_kubera,
  ganga: backgroundImages.deity_ganga,
  parvati: backgroundImages.deity_parvati_bhavani,
  narasimha: backgroundImages.deity_narasimha_prahlad,
  dattatreya: backgroundImages.deity_dattatreya,
  parshuram: backgroundImages.deity_parshuram,
  shani: backgroundImages.deity_shani,
  kali: backgroundImages.deity_kali,
  navagraha: backgroundImages.deity_navagraha_icons,
};

const sourceBackgrounds: Record<string, BackgroundImage> = {
  'durga-saptashati-core': backgroundImages.deity_durga_lion,
  'durga-devi-kavacham': backgroundImages.deity_durga_lion,
  'durga-saptashati-chapter-1': backgroundImages.deity_durga_lion,
  'durga-saptashati-chapter-2': backgroundImages.deity_durga_lion,
  'durga-saptashati-chapter-3': backgroundImages.deity_durga_lion,
  'durga-saptashati-chapter-4': backgroundImages.deity_durga_lion,
  'durga-saptashati-chapter-5': backgroundImages.deity_durga_lion,
  'durga-saptashati-chapter-6': backgroundImages.deity_durga_lion,
  'durga-saptashati-chapter-7': backgroundImages.deity_durga_lion,
  'durga-saptashati-chapter-8': backgroundImages.deity_durga_lion,
  'durga-saptashati-chapter-9': backgroundImages.deity_durga_lion,
  'durga-saptashati-chapter-10': backgroundImages.deity_durga_lion,
  'durga-saptashati-chapter-11': backgroundImages.deity_durga_lion,
  'durga-saptashati-chapter-12': backgroundImages.deity_durga_lion,
  'durga-saptashati-chapter-13': backgroundImages.deity_durga_lion,
  'durga-kilak-stotram': backgroundImages.deity_durga_lion,
  'durga-argala-stotram': backgroundImages.deity_durga_lion,
  'hanuman-bahuk': chalisaImages.hanuman_sea,
  'aditya-hridayam': backgroundImages.deity_surya,
  'kanakadhara-stotram': backgroundImages.deity_lakshmi,
  'shri-suktam': backgroundImages.deity_lakshmi,
  'kalabhairav-ashtakam': shivaStrotamImages.shiva,
  'hanuman-chalisa': chalisaImages.ram_hanuman,
  'bhagavad-gita': gitaImages.krishna_arjuna_vishvarupa,
  [BHAGAVATAM_ID]: backgroundImages.category_granth_open_scripture,
  'katha-vachan': backgroundImages.category_granth_open_scripture,
  'garud-puran': garudPuranImages.cover,
  'gita-saar': gitaImages.krishna_arjuna_vishvarupa,
  sundarkand: chalisaImages.hanuman_sea,
  'shiva-strotam': shivaStrotamImages.shiva,
  'om-namah-shivaya': shivaStrotamImages.shiva,
  'hare-krishna-mahamantra': backgroundImages.deity_krishna_bansuri,
  'krishna-beej-mantra': backgroundImages.deity_krishna_bansuri,
  'gayatri-mantra': backgroundImages.source_gayatri_savitri_sun,
  'om-namo-bhagavate-vasudevaya': backgroundImages.source_vishnu_narayana,
  'radha-naam': backgroundImages.deity_radha_krishna,
  'jai-shri-ram': backgroundImages.deity_rama_darbar,
  'sita-ram-naam': backgroundImages.deity_rama_darbar,
  'jai-jai-ram-sitaram': backgroundImages.deity_rama_darbar,
  'saraswati-moola-mantra': backgroundImages.deity_saraswati_veena,
  'mahamrityunjaya-mantra': shivaStrotamImages.shiva,
  'rudra-mantra': shivaStrotamImages.shiva,
  'ganapati-gam-mantra': backgroundImages.deity_ganesha_modak,
  'om-namo-narayanaya': backgroundImages.source_vishnu_narayana,
  'hanuman-moola-mantra': chalisaImages.ram_hanuman,
  'om-ham-hanumate-namah': chalisaImages.ram_hanuman,
  'mahalakshmi-mantra': backgroundImages.deity_lakshmi,
  'kubera-mantra': backgroundImages.deity_kubera,
  'shri-ram-jai-ram': backgroundImages.deity_rama_darbar,
  'rama-moola-mantra': backgroundImages.deity_rama_darbar,
  'durga-beej-mantra': backgroundImages.deity_durga_lion,
  'navarna-mantra': backgroundImages.deity_durga_lion,
  'surya-beej-mantra': backgroundImages.deity_surya,
  'chandra-beej-mantra': backgroundImages.deity_navagraha_icons,
  'mangal-beej-mantra': backgroundImages.deity_navagraha_icons,
  'budh-beej-mantra': backgroundImages.deity_navagraha_icons,
  'guru-beej-mantra': backgroundImages.deity_navagraha_icons,
  'shukra-beej-mantra': backgroundImages.deity_navagraha_icons,
  'shani-beej-mantra': backgroundImages.deity_shani,
  'rahu-beej-mantra': backgroundImages.deity_navagraha_icons,
  'ketu-beej-mantra': backgroundImages.deity_navagraha_icons,
  'shani-moola-mantra': backgroundImages.deity_shani,
  ramcharitmanas: backgroundImages.deity_rama_darbar,
  'valmiki-ramayan': backgroundImages.deity_rama_darbar,
  'durga-stotram': backgroundImages.deity_durga_lion,
  'ganesh-stotram': backgroundImages.deity_ganesha_modak,
  'vishnu-sahasranama': backgroundImages.source_vishnu_narayana,
  'shiv-chalisa': shivaStrotamImages.shiva,
  'durga-chalisa': backgroundImages.deity_durga_lion,
  'ganesh-chalisa': backgroundImages.deity_ganesha_modak,
  'gayatri-chalisa': backgroundImages.source_gayatri_savitri_sun,
  'ram-chalisa': backgroundImages.deity_rama_darbar,
  'krishna-chalisa': backgroundImages.deity_krishna_bansuri,
  'vishnu-chalisa': backgroundImages.source_vishnu_narayana,
  'saraswati-chalisa': backgroundImages.deity_saraswati_veena,
  // Commissioned Khatu Shyam temple plate (shared with khatu-shyam-aarti).
  'khatu-shyam-chalisa': backgroundImages.theerth_khatu_shyam,
  'lakshmi-chalisa': backgroundImages.deity_lakshmi,
  'surya-chalisa': backgroundImages.deity_surya,
  'vaishno-devi-chalisa': backgroundImages.deity_durga_lion,
  'shani-chalisa': backgroundImages.deity_shani,
  'santoshi-mata-chalisa': backgroundImages.deity_durga_lion,
  'kali-chalisa': backgroundImages.deity_kali,
  'radha-chalisa': backgroundImages.deity_radha_krishna,
  'hanuman-ashtak': chalisaImages.hanuman_lankadahan,
  'bajrang-baan': chalisaImages.hanuman_lankadahan,
  'ram-stuti': backgroundImages.deity_rama_darbar,
  'ram-aarti': backgroundImages.deity_rama_darbar,
  'krishna-stotram': backgroundImages.deity_krishna_bansuri,
  'om-jai-jagdish': backgroundImages.source_vishnu_narayana,
  'satyanarayan-aarti': backgroundImages.source_vishnu_narayana,
  'hanuman-aarti': chalisaImages.hanuman_lankadahan,
  'jai-ganesh-deva': backgroundImages.deity_ganesha_modak,
  'om-jai-shiv-omkara': shivaStrotamImages.shiva,
  'jai-ambe-gauri': backgroundImages.deity_durga_lion,
  'aarti-kunj-bihari': backgroundImages.deity_krishna_bansuri,
  'prabhati-shloka': backgroundImages.category_stotram_hymn_scroll,
  'surya-namaskar': backgroundImages.source_gayatri_savitri_sun,
  'tulsi-puja': backgroundImages.deity_krishna_bansuri,
  'bhojan-mantra': backgroundImages.category_granth_open_scripture,
  'gau-seva': backgroundImages.deity_krishna_bansuri,
  'sandhya-deepam': backgroundImages.category_aarti_diya,
  'ratri-shloka': backgroundImages.deity_rama_darbar,
  'saraswati-stotram': backgroundImages.deity_saraswati_veena,
  'saraswati-aarti': backgroundImages.deity_saraswati_veena,
  'gayatri-aarti': backgroundImages.source_gayatri_savitri_sun,
  // The commissioned Khatu Shyam temple plate, so the aarti does not borrow
  // Krishna's bansuri art (precedent: subrahmanya-ashtakam → Vetrimalai plate).
  'khatu-shyam-aarti': backgroundImages.theerth_khatu_shyam,
  'om-jai-lakshmi-mata': backgroundImages.deity_lakshmi,
  'om-jai-gange-mata': backgroundImages.deity_ganga,
  'ambe-tu-hai-jagdambe-kali': backgroundImages.deity_durga_lion,
  'kubera-aarti': backgroundImages.deity_kubera,
  'santoshi-mata-aarti': backgroundImages.deity_durga_lion,
  'ahoi-mata-aarti': backgroundImages.category_aarti_diya,
  'vaishno-devi-aarti': backgroundImages.deity_durga_lion,
  'ekadashi-mata-aarti': backgroundImages.category_aarti_diya,
  'tulsi-aarti': backgroundImages.category_aarti_diya,
  'shakambhari-aarti': backgroundImages.deity_durga_lion,
  'jay-adhya-shakti': backgroundImages.deity_durga_lion,
  'shani-aarti': backgroundImages.deity_shani,
  'dattatreya-aarti': backgroundImages.deity_dattatreya,
  'vidyarambha-prarthana': backgroundImages.deity_saraswati_veena,
  'matribhumi-vandana': backgroundImages.category_stotram_hymn_scroll,
  lingashtakam: shivaStrotamImages.shiva,
  madhurashtakam: backgroundImages.deity_krishna_bansuri,
  achyutashtakam: backgroundImages.source_vishnu_narayana,
  'devi-suktam': backgroundImages.deity_durga_lion,
  'purusha-suktam': backgroundImages.source_vishnu_narayana,
  'narayana-suktam': backgroundImages.source_vishnu_narayana,
  'rama-raksha-stotra': backgroundImages.deity_rama_darbar,
  'ganesha-kavacham': backgroundImages.deity_ganesha_modak,
  'shiva-kavacham': shivaStrotamImages.shiva,
  'durga-kavach': backgroundImages.deity_durga_lion,
  'krishna-stuti': backgroundImages.deity_krishna_bansuri,
  'lalita-sahasranama': backgroundImages.category_stotram_hymn_scroll,
  'gopala-stotram': backgroundImages.deity_krishna_bansuri,
  'kabir-bhakti-dohe': backgroundImages.category_granth_open_scripture,
  'rahim-bhakti-dohe': backgroundImages.category_granth_open_scripture,
  'durga-stuti-arjuna': backgroundImages.deity_durga_lion,
  'mahalakshmi-ashtakam': backgroundImages.deity_lakshmi,
  'surya-ashtakam': backgroundImages.deity_surya,
  radhashtakam: backgroundImages.deity_radha_krishna,
  'subrahmanya-ashtakam': backgroundImages.theerth_vetrimalai_murugan,
  'kubera-stotram': backgroundImages.deity_kubera,
  gangashtakam: backgroundImages.deity_ganga,
  'bhavani-ashtakam': backgroundImages.deity_parvati_bhavani,
  'narasimha-ashtakam': backgroundImages.deity_narasimha_prahlad,
  'datta-ashtakam': backgroundImages.deity_dattatreya,
  'shani-ashtakam': backgroundImages.deity_shani,
  'kalika-ashtakam': backgroundImages.deity_kali,
  rudrashtakam: shivaStrotamImages.shiva,
  'navagraha-stotram': backgroundImages.deity_navagraha_icons,
  'parshuram-stotram': backgroundImages.deity_parshuram,
};

const hanumanChalisaOverrides: Record<string, BackgroundImage> = {
  'chaupai-09': chalisaImages.hanuman_sita,
  'chaupai-10': chalisaImages.hanuman_lankadahan,
  'chaupai-17': chalisaImages.hanuman_lankadahan,
  'chaupai-18': chalisaImages.hanuman_sea,
  'chaupai-19': chalisaImages.hanuman_sea,
  'chaupai-31': chalisaImages.hanuman_sita,
};

export function getCategoryBackground(categoryId: ContentCategory): BackgroundImage {
  return categoryBackgrounds[categoryId];
}

export function getDeityBackground(deityId: Deity): BackgroundImage {
  return deityBackgrounds[deityId];
}

/** Match the guide's declared deity; remembrance guides retain neutral manuscript art. */
export function getVidhiReadingBackground(vidhi: { deities: readonly string[]; anchor?: string }): BackgroundImage {
  if (vidhi.anchor !== 'personal-tithi') {
    for (const deity of vidhi.deities) {
      if (Object.prototype.hasOwnProperty.call(deityBackgrounds, deity)) return deityBackgrounds[deity as Deity];
    }
  }
  return backgroundImages.category_granth_open_scripture;
}


/**
 * Per-temple Theerth background overrides, keyed by temple id. Used for
 * shrines whose presiding-deity plate is too generic for the temple detail.
 */
const theerthBackgroundOverrides: Record<string, BackgroundImage> = {
  'khatu-shyam': backgroundImages.theerth_khatu_shyam,
  'vetrimalai-murugan': backgroundImages.theerth_vetrimalai_murugan,
  sabarimala: backgroundImages.theerth_sabarimala,
  'gogaji-gogamedi': backgroundImages.theerth_gogaji_gogamedi,
  'tejaji-kharnal': backgroundImages.theerth_tejaji_kharnal,
  'khandoba-jejuri': backgroundImages.theerth_khandoba_jejuri,
  'mahasu-devta-hanol': backgroundImages.theerth_mahasu_devta_hanol,
  ramdevra: backgroundImages.theerth_ramdevra,
  'salasar-balaji': backgroundImages.theerth_salasar_balaji,
  'karni-mata': backgroundImages.theerth_karni_mata,
  'jeen-mata': backgroundImages.theerth_jeen_mata,
};

export function getTheerthBackground(templeId: string, deityId: Deity): BackgroundImage {
  return theerthBackgroundOverrides[templeId] ?? getDeityBackground(deityId);
}

/**
 * The temple's own commissioned sketch, when one exists — used by the detail
 * screen as an in-content illustration (design.md §27 item 4). Generic deity
 * plates are deliberately excluded: they repeat across dozens of temples and
 * belong only in the faded background layer.
 */
export function getTheerthIllustration(templeId: string): BackgroundImage | undefined {
  return theerthBackgroundOverrides[templeId];
}

const deityBackgroundList: BackgroundImage[] = deities.map(deity => deityBackgrounds[deity.id]);

/**
 * A random deity backdrop, for the "By Deity" index which isn't tied to a single
 * deity. Callers memoize per mount (useMemo []) so the pick is stable while the
 * screen is open but varies between visits — same spirit as the Home spotlight
 * shuffle.
 */
export function getRandomDeityBackground(): BackgroundImage {
  return deityBackgroundList[Math.floor(Math.random() * deityBackgroundList.length)];
}

/**
 * The दान-पुण्य home plate: Annapurna ladling anna into Shiva's bhiksha-patra —
 * the tradition's own image of giving food. A 2:3 portrait plate with both
 * figures inside the middle ~70% of its width, which is what `cover` keeps on
 * a portrait phone — keep that when it is regenerated.
 */
export function getDaanBackground(): BackgroundImage {
  return backgroundImages.daan_annapurna_bhiksha;
}

export function getSourceBackground(sourceId: string): BackgroundImage | null {
  const own = sourceBackgrounds[sourceId];
  if (own) return own;
  // Bhajans take their group deity's plate; regional groups (Rajasthani, lok
  // geet) have no deity, so they keep the shelf's diya plate.
  const bhajanGroup = bhajanGroupOf(sourceId);
  if (bhajanGroup) {
    return (deityBackgrounds as Record<string, BackgroundImage>)[bhajanGroup] ?? categoryBackgrounds.bhajan;
  }
  return null;
}

export function getReaderBackground(
  sourceId: string,
  verse?: ReaderBackgroundVerse
): BackgroundImage | null {
  if (sourceId === 'hanuman-chalisa') {
    return (verse?.id && hanumanChalisaOverrides[verse.id]) || chalisaImages.ram_hanuman;
  }

  if (sourceId === 'valmiki-ramayan') {
    // `verse.stanza` carries the kāṇḍa number (see `ValmikiRamayanVerse`), so the
    // plate changes per kāṇḍa and stays deterministic per verse.
    const kanda = verse?.stanza ?? 1;
    if (kanda === 4) return chalisaImages.ram_hanuman; // Kiṣkindhā — Rāma meets Hanumān
    if (kanda === 5) return chalisaImages.hanuman_sea; // Sundara — Hanumān crosses the ocean
    return backgroundImages.deity_rama_darbar;
  }

  if (sourceId === 'sundarkand') {
    // `stanza` is the Gita Press dohā number (chaupāīs take the dohā they close
    // on), so these bounds are dohā numbers: 1–4 ocean, 5–11 Sītā, 12–19 the
    // Ashok Vatika fight, 20+ Rām and Hanumān.
    const stanza = verse?.stanza ?? 1;
    if (stanza <= 4) return chalisaImages.hanuman_sea;
    if (stanza <= 11) return chalisaImages.hanuman_sita;
    if (stanza <= 19) return chalisaImages.hanuman_lankadahan;
    return chalisaImages.ram_hanuman;
  }

  return getSourceBackground(sourceId);
}

(function assertBackgroundCoverage() {
  for (const category of categories.filter((item) => item.status === 'active')) {
    if (!getCategoryBackground(category.id)) {
      throw new Error(`backgrounds: missing category background for ${category.id}`);
    }
  }

  for (const deity of deities) {
    if (!getDeityBackground(deity.id)) {
      throw new Error(`backgrounds: missing deity background for ${deity.id}`);
    }
  }

  for (const entry of library.filter((item) => item.status === 'active' && !item.hidden)) {
    // Theerth entries open TheerthMapScreen and a per-temple detail screen that
    // renders the temple's deity background (see TheerthDetailScreen), not a verse
    // reader — so they have no source/reader background entry here. Category
    // background is still enforced above.
    if (entry.category === 'theerth') continue;
    if (!getSourceBackground(entry.id)) {
      throw new Error(`backgrounds: missing source background for ${entry.id}`);
    }
    if (!getReaderBackground(entry.id, { id: 'coverage', stanza: 1 })) {
      throw new Error(`backgrounds: missing reader background for ${entry.id}`);
    }
  }

  for (const aartiId of aartiIdByIndex) {
    if (!getSourceBackground(aartiId)) {
      throw new Error(`backgrounds: missing aarti background for ${aartiId}`);
    }
  }

  for (const mantra of japamMantras) {
    if (!getSourceBackground(mantra.id)) {
      throw new Error(`backgrounds: missing japa background for ${mantra.id}`);
    }
  }
})();

