import type { ObservanceLens } from './lenses';

export type Paksha = 'shukla' | 'krishna';

export type CalendarSystem = 'purnimant' | 'amanta';

export type GeoLocation = {
  latitude: number;
  longitude: number;
  elevation: number;
};

export type LocationSource = 'default' | 'city' | 'gps' | 'pincode';

export type PanchangLocation = GeoLocation & {
  // Either the id of a bundled city (see locations.ts) or `pin-<6 digits>` for a
  // pincode-resolved location (see pincodes.ts). GPS fixes are snapped to the
  // nearest pincode centroid, falling back to the nearest bundled city, so cache
  // keys stay finite and labels work offline in both cases.
  cityId: string;
  labelHi: string;
  labelEn: string;
  source: LocationSource;
};

export type PanchangComputationOptions = {
  calendarSystem?: CalendarSystem;
  // Omitted ⇒ Ujjain (the historical default; precomputed observance tables assume it).
  location?: GeoLocation & { cityId?: string };
  // The zone a civil date is read in. Omitted ⇒ India (`civilTime.ts`), because
  // every supported location is there; it is NOT the device zone.
  civilTimeZone?: string;
};

export type PanchangElement = {
  index: number;
  nameHi: string;
  nameEn: string;
  endTime: Date | null;
};

export type PanchangData = {
  date: Date;
  calendarSystem: CalendarSystem;
  vara: { nameHi: string; nameEn: string; index: number };
  tithi: PanchangElement & { paksha: Paksha };
  // Kshaya (skipped) angas: begin after this day's sunrise and end before the
  // next sunrise, so they are the sunrise-anga of no civil day. Null on normal
  // days. Their start instant is the main anga's endTime; endTime is non-null.
  kshayaTithi: (PanchangElement & { paksha: Paksha }) | null;
  kshayaNakshatra: PanchangElement | null;
  nakshatra: PanchangElement;
  yoga: PanchangElement;
  karana: PanchangElement;
  // Late-onset Vishti (PRD-16/P3 §0.3): a Bhadra that STARTS after sunrise —
  // the karana following the sunrise karana is Vishti. Null when the sunrise
  // karana is itself Vishti (that interval is sunrise → karana.endTime) or when
  // no Vishti begins this day. start = karana.endTime; end is its solved end.
  lateVishti: { start: Date; end: Date } | null;
  // The Moon's sidereal rashi at sunrise (Mesha = 0). endTime is the sign
  // change when it falls before the next sunrise, else null. Read by चन्द्र वास.
  moonRashi: PanchangElement;
  // The Sun's sidereal rashi at sunrise (Mesha = 0) — the solar month. Read by
  // the day panel's सूर्य card; endTime is always null (the Sun changes sign ~once
  // a month, never shown intra-day).
  sunRashi: PanchangElement;
  sunrise: Date;
  sunset: Date;
  moonrise: Date | null;
  brahmaMuhurta: { start: Date; end: Date };
  vikramSamvat: number;
  lunarMonth: { nameHi: string; nameEn: string; index: number; isAdhik: boolean };
};

export type FestivalMarker = 'star' | 'dot' | 'halfmoon';

export type ObservanceCategory = 'festival' | 'vrat' | 'upavas' | 'katha' | 'regional';

/**
 * How a rule reaches the catalog.
 *
 * - `default` — in the catalog and on the calendar.
 * - `advanced` — catalog-only, behind "show advanced" (`hidden()` rules).
 * - `regional` — RETIRED by PRD-42 W2 and deliberately left in the union with no
 *   occupants. Its two rules (`karthigai-vrat`, `rohini-vrat`) were a stand-in for
 *   "shown to everyone but really somebody's" and are now `default` + a `lens`,
 *   which is the real mechanism. Keeping the value here is how the union grows a
 *   third occupant next year instead of someone re-inventing the stand-in;
 *   `lens.test.ts` fails the build if any rule ever carries it again.
 */
export type ObservanceVisibility = 'default' | 'advanced' | 'regional';

export type ObservanceRuleType =
  | 'lunar-tithi'
  | 'solar-sankranti'
  | 'weekday-in-lunar-month'
  | 'relative-to-lunar'
  | 'nakshatra'
  | 'range'
  | 'catalog-only';

export type ObservanceRecurrence = 'annual' | 'monthly' | 'seasonal' | 'catalog';

export type ObservanceRelativeRule = 'friday-before-purnima';

/**
 * Which instant of the civil day the rule's tithi must cover for the day to BE
 * the observance day (the vyapini convention).
 *
 * - `udaya` — the tithi running at sunrise. The default, and right for the
 *   large majority: Amavasya, Navratri and most jayantis. Purnima fasting
 *   and Ekadashi have their own multi-clause rules below.
 * - `chandrodaya` — the tithi running at MOONRISE. Correct for vrats whose
 *   defining act is the evening moon that ends the fast: Sankashti Chaturthi,
 *   Karwa Chauth, Bahula Chaturthi. Their tithi typically begins mid-morning
 *   and ends before the next day's mid-morning, so the sunrise answer names
 *   the day AFTER the night on which the vrat is actually kept.
 * - `madhyahna` — the tithi running at MIDDAY (the sunrise–sunset midpoint).
 *   Correct where the defining worship happens at madhyahna: Ganesh Chaturthi
 *   (sthapana), Ram Navami (janma), monthly Vinayaka Chaturthi. When the tithi
 *   opens shortly after sunrise, the sunrise answer names the day AFTER the
 *   midday actually worshipped (Ganesh Chaturthi 2026: 15 Sep instead of 14).
 * - `aparahna` — the tithi running in the AFTERNOON (the midpoint of the fourth
 *   of the day's five equal parts). The convention for पितृ तर्पण and shraddha,
 *   which are afternoon rites: `darsha-amavasya`. An amavasya that opens between
 *   sunrise and aparahna covers this day's afternoon and tomorrow's sunrise, so
 *   the two answers name different days (Bhadrapada 2026: 10 Sep for दर्श
 *   अमावस्या, 11 Sep for the udaya snan-daan अमावस्या). Both are published, which
 *   is why the two are separate rules rather than one retagged rule. Also
 *   Dussehra (Vijayadashami's aparajita puja / vijay muhurat): 2026's dashami
 *   opens 20 Oct 12:50 PM, so udaya said 21 Oct against Drik's 20 Oct.
 * - `pradosh` — the tithi running in the EVENING (midpoint of the first three
 *   of the night's fifteen muhurtas). Diwali's Lakshmi Puja, the monthly
 *   Pradosh vrat, Bachh Baras.
 * - `pradosh-window` — like `pradosh` but the tithi need only prevail SOMEWHERE
 *   inside the pradosh kaal (sunset → +3 muhurtas, i.e. +0.2 of the night), not
 *   at its midpoint instant. Dhanteras, whose Trayodashi can open late in that
 *   window: 2028's opens 15 Oct 7:17 PM, two minutes after the midpoint sample
 *   but well before the ~8:24 PM close, so the plain instant dropped to 16 Oct
 *   while Drik keeps the 15th.
 * - `nishita` — the tithi running at MIDNIGHT (midpoint of sunset and the next
 *   sunrise). Maha Shivaratri, Masik Shivaratri, Sharad Purnima / Kojagara.
 * - `ratri` — pradosh first; when the tithi covers no day's pradosh (it opens
 *   after one evening and ends before the next), the night it covers at
 *   nishita. Kalashtami / Kaal Bhairav Jayanti: Drik 2026 keeps 10 Apr
 *   (ashtami 9 Apr 9:21 PM → 10 Apr 11:15 PM, pradosh of the 10th) but 5 Aug
 *   (ashtami 5 Aug 8:43 PM → 6 Aug 6:53 PM covers neither evening).
 * - `pradosh-next` — the day AFTER the pradosh day: Rangwali Holi, the morning
 *   after Holika Dahan (Drik 11 Mar 2028: purnima 10 Mar 10:22 AM → 11 Mar
 *   6:35 AM is kshaya, so udaya read 10 Mar). Bhadra is not modelled: in
 *   2026 Drik moved Holika Dahan off the bhadra-covered 2 Mar evening to 3 Mar,
 *   so Holi was 4 Mar, not 3 Mar (pinned as a known divergence).
 * - `sunset` — the tithi running at SUNSET, first of two: Skanda Sashti.
 * - `sunset-last` / `purvahna` — "LAST covering day" conventions: the
 *   observance is the later of two days whose sunset (Narasimha Jayanti) or
 *   third morning muhurta (purvahna, Akshaya Tritiya) the tithi covers. When no
 *   day's instant is covered, sunset-last falls back to the sunrise day and
 *   purvahna to the day the tithi opened — see `tithiAtDayFraction`.
 * - `purvahna-first` — the tithi running at PURVAHNA (the forenoon, 0.2 of the
 *   daylight span), FIRST of two. Vasant Panchami's नीराजन/सरस्वती पूजा is a
 *   forenoon rite and Drik's own nirnaya is "Panchami prevailing at purvahna,
 *   the earlier day when it spans two" — so unlike `purvahna` (Akshaya Tritiya,
 *   later day) this keeps the first. 2028: panchami 31 Jan 7:15 AM → 1 Feb
 *   9:28 AM covers purvahna on both days, so purvahna-last/udaya read 1 Feb
 *   against Drik's 31 Jan.
 * - `aparahna-first` — the tithi running at APARAHNA, FIRST of two (contrast
 *   `aparahna`, which spans-covers with the later tie-break for darsha/shraddha
 *   rites). Durva Ashtami's दूर्वा-गणेश पूजा is an afternoon rite taken on the
 *   earlier day: 2026 ashtami opens 18 Sep (present at that afternoon) and runs
 *   to 19 Sep sunrise, so udaya read 19 Sep against Drik's 18 Sep.
 *
 * Every rule's choice is pinned against published dates by
 * `scripts/verify-observances.mts`, which FAILS on a ±1-day shift — a wrong
 * convention can no longer pass as a documented warning.
 */
export type ObservanceDayRule =
  | 'udaya' | 'chandrodaya' | 'madhyahna' | 'aparahna' | 'pradosh' | 'pradosh-window' | 'nishita' | 'ratri' | 'pradosh-next'
  | 'sunset' | 'sunset-last' | 'purvahna' | 'purvahna-first' | 'aparahna-first'
  // Multi-clause published rules (`specialDayRules.ts`, RULEBOOK §23.14–23.17):
  | 'ekadashi' | 'ekadashi-vaishnava' | 'shravani' | 'holika-dahan-next'
  | 'janmashtami-smarta' | 'janmashtami-vaishnava'
  | 'rishi-panchami' | 'purnima-vrat';

/**
 * Where a rule sits inside a multi-day festival arc (PRD-28, पर्व-अर्क).
 *
 * - `sthapana` — the day the deity is installed / the arc opens (Ganesh
 *   Chaturthi, Navratri ghatasthapana). Always ordinal 1.
 * - `day` — a named day inside the arc (each of Diwali's five days).
 * - `visarjan` — the day the rite is concluded and the murti immersed
 *   (Anant Chaturdashi for the ten-day Ganesh arc, Vijayadashami for
 *   Navratri). The arc's LAST rule-bound ordinal.
 *
 * The relation is purely additive: a rule's tithi, dayRule and every other
 * field are untouched, and a rule with no `arcId` behaves exactly as before.
 * The arc definitions themselves live in `arcs.ts`.
 */
export type ArcRole = 'sthapana' | 'day' | 'visarjan';

export type ObservanceRule = {
  id: string;
  nameHi: string;
  nameEn: string;
  category: ObservanceCategory;
  visibility: ObservanceVisibility;
  /**
   * The क्षेत्रीय पंचांग this rule belongs to (PRD-42 §4.1).
   *
   * ABSENT ⇒ UNIVERSAL: shown to everyone, exactly as today. This field is
   * additive metadata on rules that would otherwise not ship at all — it is never
   * a retagging of something already universal. Gangaur, Chhath and Goga Navami
   * stay universal: they are kept by tens of millions, their descriptions already
   * name the region, and demoting them behind a switch would take away exactly
   * what the September 2026 report asked for.
   *
   * An ARRAY, because a shared observance is one rule and never two: Rath Yatra is
   * `['odisha','bengal']`, Vasubaras `['maharashtra','gujarat']`. One matching
   * lens is enough to show it.
   */
  lens?: readonly ObservanceLens[];
  ruleType: ObservanceRuleType;
  recurrence: ObservanceRecurrence;
  type?: 'lunar' | 'solar';
  lunarMonth?: number;
  /** Ganga Dussehra's exception: use Adhik Jyeshtha once when it repeats. */
  adhikMonthPolicy?: 'prefer-adhik';
  monthSystem?: CalendarSystem | 'both';
  paksha?: Paksha;
  tithi?: number;
  weekday?: number;
  /**
   * Nakshatra index, 0 = Ashwini … 26 = Revati — the SAME indexing
   * `PanchangData.nakshatra.index` and `nakshatraAtSunrise` use. Required by
   * `ruleType: 'nakshatra'`; ignored otherwise.
   */
  nakshatra?: number;
  /**
   * Sidereal solar month the day must fall in, 0 = Mesha … 11 = Meena. An extra
   * CONSTRAINT, never a rule type of its own: it narrows a `nakshatra` rule to
   * its one annual occurrence (Krittika in Vrischika = Karthigai Deepam) and a
   * `lunar-tithi` rule to the solar month a regional calendar names it by
   * (Amavasya in Karka = Karkidaka Vavu). Absent means unconstrained.
   */
  solarMonth?: number;
  solarLongitude?: number;
  solarIngress?: number;
  /**
   * Solar-sankranti rules only. When set, the sankranti is OBSERVED on the civil
   * day of its Punya Kaal, not the raw ingress day: if the ingress instant falls
   * after sunset, the whole Punya Kaal (holy bathing / daan) moves to the next
   * sunrise, so the festival is kept the next day. Makar Sankranti 2027 ingresses
   * at 8:59 PM IST (after sunset) → 15 Jan, not the 14th the bare ingress names.
   * The minor sankrantis do NOT carry this (no published evidence they shift), so
   * it is opt-in per rule rather than applied to every ingress.
   */
  punyaKaalAfterSunset?: boolean;
  /**
   * Nakshatra rules only. When set, the one annual occurrence is the nakshatra
   * day AT or NEAREST the full moon (Pournami) of its solar month, not merely the
   * first nakshatra-at-sunrise day in that month. Thai Pusam is Pushya tied to the
   * Thai (Makara) Pournami — the bare "first Pushya in Makara" rule put it on 15
   * Jan 2025 (Pushya's earlier cycle) instead of the published 11 Feb.
   */
  pournamiNakshatra?: boolean;
  relativeRule?: ObservanceRelativeRule;
  /**
   * Day-selection convention (vyapini). Absent means `udaya` — every rule that
   * does not say otherwise is fixed by the tithi at sunrise.
   */
  dayRule?: ObservanceDayRule;
  /**
   * Festival-arc membership (PRD-28) — optional and additive. `arcId` names an
   * `ArcDefinition` in `arcs.ts`; `arcRole` says what this day IS in the arc;
   * `arcOrdinal` is its 1-based position among the arc's rule-bound days when
   * the arc's calendar span is at its customary length (the live ordinal is
   * always recomputed from resolved dates — see `resolveArcOccurrence`).
   * All three are present together or absent together (`arcs.test.ts`).
   */
  arcId?: string;
  arcRole?: ArcRole;
  arcOrdinal?: number;
  marker: FestivalMarker;
  deityHi: string;
  deityEn: string;
  shortDescriptionHi: string;
  shortDescriptionEn: string;
  linkSectionId?: string;
  articleId?: string;
  detailRoute?: string;
  sourceUrl: string;
  kathaId?: string;
  /**
   * Published puja-vidhi hook (PRD-19) — id into VIDHI_BY_ID
   * (mobile/src/data/vidhi). Same mechanism as kathaId: the day panel's
   * ObservanceCard grows a "॥ पूजा विधि" action pill when this resolves.
   */
  vidhiId?: string;
  /**
   * Structured fasting-info hook (PRD-09 Phase 4) — id into the
   * `upvasContent/` registry (mobile/src/panchang/upvasContent). Same
   * mechanism as kathaId/vidhiId; many rules may share one entry (all
   * Ekadashis → 'ekadashi-upvas'). Resolves through `getUpvasInfo`, which
   * exposes VERIFIED entries only — a draft entry is indistinguishable from
   * no entry at every call site.
   */
  upvasId?: string;
  /**
   * Sourced bhog/naivedya/vrat-food hook (PRD-23) — id into the
   * `bhogContent` registry. The accessor exposes VERIFIED entries only, so a
   * draft profile is indistinguishable from no guidance at every surface.
   */
  bhogId?: string;
  searchTerms?: string[];
};

export type ResolvedObservance = {
  date: Date;
  rule: ObservanceRule;
};

export type KathaKind = 'vrat-katha' | 'festival-legend' | 'mahatmya';

export type KathaContentStatus =
  | 'source-link-only'
  | 'needs-original-content'
  | 'original-content-ready'
  | 'licensed-content-ready';

export type KathaLanguageAvailability = 'metadata-only' | 'hindi' | 'english' | 'bilingual';

export type KathaCatalogEntry = {
  id: string;
  nameHi: string;
  nameEn: string;
  kind: KathaKind;
  contentStatus: KathaContentStatus;
  languageAvailability: KathaLanguageAvailability;
  summaryHi: string;
  summaryEn: string;
  sourceUrl: string;
  sourceAttribution: string;
  relatedRuleIds: string[];
};

export type KathaContentSection = {
  id: string;
  titleHi: string;
  titleEn: string;
  bodyHi: string[];
  bodyEn: string[];
};

export type KathaContentEntry = {
  id: string;
  titleHi: string;
  titleEn: string;
  contentStatus: KathaContentStatus;
  languageAvailability: KathaLanguageAvailability;
  sourceUrls?: string[];
  sourceNoteHi: string;
  sourceNoteEn: string;
  sections: KathaContentSection[];
};

export type FestivalRule = ObservanceRule;
export type ResolvedFestival = ResolvedObservance;

// ─── Structured upvas/fasting content (PRD-09 Phase 4) ──────────────────────

/** The fast's kind, rendered as the panel's headline chip. */
export type UpvasFastType = 'nirjala' | 'phalahar' | 'one-meal' | 'night-vigil';

export type UpvasWindowKind =
  | 'sunrise-to-next-sunrise'
  | 'sunrise-to-moonrise'
  | 'sunrise-to-parana'
  | 'day-and-night-vigil';

/**
 * How the parana (fast-breaking) rule renders. The verified TEXT is canonical
 * and always renders; a derived date/time line is added beneath it only for
 * the two machine-checkable kinds (see `upvasParana.ts`), and only when the
 * derivation is honest — never an invented time.
 */
export type UpvasParanaKind =
  | 'next-day-sunrise-tithi-bound' // computable: parana-day sunrise → boundTithi end
  | 'same-day-after-moonrise' // computable: the occurrence day's moonrise
  | 'text-only'; // the rule renders in words only, ever

export type UpvasParanaRule = {
  kind: UpvasParanaKind;
  /** 1–15 within the paksha; required iff kind === 'next-day-sunrise-tithi-bound'. */
  boundTithi?: number;
  /** The rule in words — ALWAYS present and always rendered. */
  textHi: string;
  textEn: string;
};

/**
 * Verification state (PRD-09/P4 §8). Entries enter the repo as 'draft' with a
 * dated `verificationNote`; `getUpvasInfo` exposes 'verified' only. Flipping to
 * 'verified' is a reviewed content change — two concordant published sources
 * per entry — never authorized by automation passing.
 */
export type UpvasContentStatus = 'draft' | 'verified';

export type UpvasInfoEntry = {
  id: string;
  fastType: UpvasFastType;
  /** One line beside the chip, e.g. "जल भी वर्जित" / "Even water is abstained". */
  fastTypeNoteHi: string;
  fastTypeNoteEn: string;
  window: {
    kind: UpvasWindowKind;
    /** Authored, verified — always what renders. */
    textHi: string;
    textEn: string;
  };
  parana?: UpvasParanaRule;
  /** Variants note: nirjala vs phalahar options, traditional exemptions. */
  strictnessHi: string;
  strictnessEn: string;
  whoObservesHi?: string;
  whoObservesEn?: string;
  status: UpvasContentStatus;
  /** Review metadata — never rendered. ≥2 reference URLs per entry. */
  source: { referenceUrls: string[]; verificationNote: string };
};

// ─── Bhog / naivedya / vrat-food guidance (PRD-23) ────────────────────────

export type BhogContentStatus = 'draft' | 'verified';

export type BhogGuidanceItem = {
  id: string;
  textHi: string;
  textEn: string;
};

export type BhogShoppingItem = {
  id: string;
  itemHi: string;
  itemEn: string;
  qty?: string;
  optional?: boolean;
};

/**
 * One independently reviewed food/offering profile. Eating rules and deity
 * offerings are deliberately separate fields: food allowed during a fast is
 * not automatically suitable naivedya, and an abhisheka ingredient is not
 * automatically food.
 */
export type BhogContentEntry = {
  id: string;
  titleHi: string;
  titleEn: string;
  /** ObservanceRule ids carrying this profile through `bhogId`. */
  observanceIds: string[];
  /** Published vidhis whose preparation screen reuses this guidance. */
  vidhiIds: string[];
  offerings: BhogGuidanceItem[];
  permittedDuringFast?: BhogGuidanceItem[];
  abstainedDuringFast?: BhogGuidanceItem[];
  doNotOffer?: BhogGuidanceItem[];
  paranaMealHi?: string;
  paranaMealEn?: string;
  traditionNoteHi: string;
  traditionNoteEn: string;
  /** Additive groceries; do not duplicate the vidhi's base samagri. */
  shoppingItems: BhogShoppingItem[];
  status: BhogContentStatus;
  /** Review-only provenance; never rendered. */
  source: {
    referenceUrls: string[];
    verificationNote: string;
    variantNote?: string;
  };
};
