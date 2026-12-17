import type { OccasionId } from '@/panchang/eventMuhurat';
import type { DashaLord, Graha } from '@/panchang/kundali';
import type { NavigatorScreenParams } from '@react-navigation/native';
import type { ContentCategory, Deity } from '@/data/texts';
import type { PurposeId } from '@/data/purposes';
import type { EntityType as AskEntityType } from '@/ask/types';
import type { StoryDeityId } from '@/data/kidsStories';

export type TabParamList = {
  // Nested-navigator params so cross-tab jumps (e.g. Pitru Smaran's गीता पाठ
  // links into the Gita reader) are type-checked.
  HomeTab: NavigatorScreenParams<HomeStackParamList> | undefined;
  DailyBhaktiTab: { sourceId?: string; chapter?: number; verseIndex?: number } | undefined;
  // Nested-navigator params so cross-tab jumps like
  // navigate('PanchangTab', { screen: 'ObservanceList', params: {...}, initial: false })
  // are type-checked instead of hidden behind `useNavigation<any>()`.
  PanchangTab: NavigatorScreenParams<PanchangStackParamList> | undefined;
  VratTab: NavigatorScreenParams<PanchangStackParamList> | undefined;
  // Dedicated audio library + media player.
  AudioTab: undefined;
  // Hidden from the bar; Home's settings button opens this existing stack.
  // Nested params typed so the Panchang day chip can deep-link to a Pitru Smaran
  // detail (PRD-17) without an untyped navigator cast.
  MoreTab: NavigatorScreenParams<MoreStackParamList> | undefined;
};

export type WishlistReturnTab = Exclude<keyof TabParamList, 'HomeTab'>;

/**
 * Guided household flows (PRD-19). `dateMs` is the festival or personal-tithi
 * occurrence the vidhi was opened for — the samagri checklist persists per date.
 *
 * These three routes are registered on the Home, Panchang and More stacks.
 * This shared type is the single source of truth for their params. The
 * duplication is deliberate: a vidhi journey has doors on three stacks (Home's
 * DISCOVER card, search rows and routine items; Panchang's Vrat & Parv tile,
 * day pill and observance detail; More's Pitru Smaran doors), and a cross-tab
 * `navigate` would leave back
 * popping to whichever tab root hosted the screen instead of the surface the
 * user actually came from. Registering the flow in all three stacks lets every door
 * push in place, so back always retraces the journey.
 */
export type VidhiStackParamList = {
  VidhiCatalog: undefined;
  VidhiDetail: { vidhiId: string; dateMs?: number };
  VidhiConduct: { vidhiId: string; dateMs?: number; initialStep?: number };
};

export type StoryScriptureReader = 'GitaReader' | 'BhagavatamReader' | 'ValmikiRamayanReader' | 'SundarkandReader'
  | 'RamcharitmanasReader' | 'GarudPuranReader' | 'StutiReader' | 'ChalisaReader' | 'VishnuSahasranamaReader';

export type GitaReaderParams = { chapter: number; initialIndex?: number; openedBeforeHydration?: boolean };

/**
 * मेरा घर journey (PRD-24 Phase 2). Doors on More (VastuDisha's मेरे घर card)
 * and Panchang (the griha-pravesh muhurat result, Ask actions) — registered on
 * both stacks so every door pushes in place and Back retraces the journey
 * (the PRD-19 multi-stack pattern; this shared type is the single source of
 * truth for the params).
 */
export type GharVastuStackParamList = {
  GharVastuRoster: undefined;
  GharVastuSetup: { homeId?: string; role?: 'living' | 'considering' } | undefined;
  GharVastu: { homeId: string };
  GharVastuCompare: { homeIds: readonly string[] };
};

/**
 * Bhajan text shelf (design.md §34.1). Doors on two tabs — the Bhajan tab's
 * shelf door, and Home's search / deity / routine / resume paths — so both
 * stacks host it (RULEBOOK §6.0.1). Ids are string catalog ids, never
 * positions: they are persisted in bookmarks and progress.
 */
export type BhajanStackParamList = {
  BhajanList: undefined;
  BhajanReader: { bhajanId: string; initialIndex?: number };
};

/** Sanatan customs and the contextual Vrat/Panchang journey keep Back local. */
export type PrathaStackParamList = {
  Pratha: { masa?: number; isAdhik?: boolean } | undefined;
  PrathaReader: { prathaId: string };
};

export type HomeStackParamList = VidhiStackParamList & DaanStackParamList & BhajanStackParamList & PrathaStackParamList & {
  SanatanParichay: undefined;
  SanatanReader: { topicId: string; initialPage?: number };
  GrahaReference: {focusGraha?:Graha}|undefined;
  Home: undefined;
  KathaLibrary: undefined;
  StoryCitation: { [R in StoryScriptureReader]: { screen: R; params: NonNullable<HomeStackParamList[R]> } }[StoryScriptureReader];
  SaptashatiCore: undefined;
  DarshanQuick: undefined;
  DarshanList: undefined;
  DarshanPlayer: { templeId: string };
  Suvichar: { exploreDraft?: { name:string; deity:'ram-darbar' } } | undefined;
  KidsStoryLibrary: undefined;
  KidsStoryDeity: { deityId: StoryDeityId };
  KidsStoryReader: { storyId: string; pageId?: string };
  RamayanComic: undefined;
  ComicChapters: { comicId: string };
  ComicReader: { comicId: string; episodeId?: string; panelId?: string };
  /**
   * जिज्ञासा (PRD-41). `seed` is ask-from-context: the surface the user came
   * from names an entity so "iska bhog kya hai" resolves against it.
   * `initialQuery` pre-fills the box (a briefing card's "ask more" door).
   */
  Search: { seed?: { type: AskEntityType; id: string }; initialQuery?: string } | undefined;
  Rashifal: { rashiIndex?: number } | undefined;
  ReadingLibrary: { features?: boolean } | undefined;
  Wishlist: { returnTab?: WishlistReturnTab } | undefined;
  CategoryList: { categoryId: ContentCategory; practice?: boolean };
  DeityList: { deityId: Deity };
  DeityIndex: undefined;
  DeityDetail: { deityId: Deity };
  BrowseByPurpose: undefined;
  PurposeList: { purposeId: PurposeId };
  ChalisaReader: { initialIndex?: number; chalisaId?: string } | undefined;
  AshtakamReader: { initialIndex?: number; ashtakamId?: string } | undefined;
  SuktamReader: { initialIndex?: number; suktamId?: string } | undefined;
  KavachamReader: { initialIndex?: number; kavachamId?: string } | undefined;
  StutiReader: { initialIndex?: number; stutiId?: string } | undefined;
  GitaChapters: undefined;
  GitaReader: GitaReaderParams;
  BhagavatSaptahDays: undefined;
  BhagavatSaptahReader: GitaReaderParams;
  BhagavatamChapters: undefined;
  BhagavatamReader: GitaReaderParams;
  KathaVachanChapters: undefined;
  GarudPuranChapters: undefined;
  KathaVachanReader: { chapter: number; initialIndex?: number };
  GarudPuranReader: { chapter: number; initialIndex?: number };
  // गीता सार (design.md §77): a chapter is a theme, the reader pages its verses.
  GitaSaarChapters: undefined;
  GitaSaarReader: { chapter: number; initialIndex?: number };
  SundarkandChapters: undefined;
  SundarkandReader: { chapter: number; initialIndex?: number; openedBeforeHydration?: boolean };
  ShivaStrotamChapters: undefined;
  ShivaStrotamReader: { chapter: number; initialIndex?: number };
  DurgaStotramChapters: undefined;
  DurgaStotramReader: { chapter: number; initialIndex?: number };
  SaraswatiStotramChapters: undefined;
  SaraswatiStotramReader: { chapter: number; initialIndex?: number };
  GaneshStotramChapters: undefined;
  GaneshStotramReader: { chapter: number; initialIndex?: number };
  VishnuSahasranamaChapters: undefined;
  VishnuSahasranamaReader: { chapter: number; initialIndex?: number };
  HanumanAshtakChapters: undefined;
  HanumanAshtakReader: { chapter: number; initialIndex?: number };
  KrishnaStotramChapters: undefined;
  KrishnaStotramReader: { chapter: number; initialIndex?: number };
  BajrangBaanChapters: undefined;
  BajrangBaanReader: { chapter: number; initialIndex?: number };
  RamStutiChapters: undefined;
  RamStutiReader: { chapter: number; initialIndex?: number };
  RamcharitmanasChapters: undefined;
  RamcharitmanasReader: GitaReaderParams;
  ValmikiRamayanChapters: undefined;
  ValmikiRamayanReader: { chapter: number; initialIndex?: number; openedBeforeHydration?: boolean };
  AartiReader: { aartiIndex: number; initialIndex?: number };
  SanskarReader: { sanskarId: string; initialIndex?: number };
  JapamCounter: { mantraId: string; autoPlay?: boolean };
  VratKathaReader: { kathaId: string };
  // No params → Pilgrimage listing (By Category / By State). `group` or
  // `stateEn` → drilled-in map + flat single-subsection list (PRD-08).
  TheerthMap: { group?: string; stateEn?: string } | undefined;
  TheerthDetail: { templeId: string };
  // Daily Routine (नित्य साधना) — PRD-07
  RoutineToday: undefined;
  RoutineList: undefined;
  RoutineCreate: undefined;
  RoutineDetail: { routineId: string };
  RoutineAddItems: { routineId: string };
  // Sadhana Programs (संकल्प) — PRD-11. Reached via the create-routine fork.
  SadhanaPrograms: undefined;
  SadhanaProgramDetail: { programId: string };
  /** आज का विधान — the जिज्ञासा briefing of standing questions (PRD-41 Phase 2). */
  TodayVidhan: undefined;
};

/**
 * दान-पुण्य (PRD-26). Registered on the More, Panchang AND Home stacks (the
 * PRD-19 multi-stack pattern): the More hub row, the Observance-Detail daan
 * door and the Home launcher tile all push in place, so Back retraces the
 * journey. IA contract (§2.7, RELAXED in the v3 redesign): educate is the
 * DEFAULT, not a gate — the daan home carries a standing दान करें door and a
 * quiet दान-द्वार link, and DaanDirectory is reachable from a journey's
 * terminal step, the journey's skip, or that direct link. The app still never
 * transacts; the hand-off is always the org's own site behind the interstitial.
 */
export type DaanStackParamList = {
  DaanPunya: undefined;
  /** `occasionId` omitted ⇒ the daily (vaar-driven) journey — covers all 365 days. */
  DaanJourney: { occasionId?: string } | undefined;
  DaanLedger: undefined;
  DaanEntry: { occasionId?: string } | undefined;
  /** `causes` pre-filters the द्वार to an occasion's प्रयोजन (PRD-26 §5.1). */
  DaanDirectory: { causes?: string[] } | undefined;
  DaanDirectoryDetail: { orgId: string };
  DaanKatha: { kathaId: string };
  /** The five-step Learn guide; `step` opens that step (the home's reads open 1, 2 and 5). */
  DaanLearn: { step?: 1 | 2 | 3 | 4 | 5 } | undefined;
};

export type MoreStackParamList = VidhiStackParamList & DaanStackParamList & GharVastuStackParamList & {
  MoreHome: undefined;
  Wishlist: undefined;
  Profile: undefined;
  Backup: undefined;
  Reminders: undefined;
  JapamAlarms: undefined;
  WidgetGallery: undefined;
  // पितृ स्मरण — tithi-based family remembrance (PRD-17, same pattern as Reminders).
  PitruSmaranList: undefined;
  PitruSmaranEdit: { entryId?: string } | undefined;
  PitruSmaranDetail: { entryId: string };
  PitruPakshaOverview: undefined;
  // पितृ पक्ष परिचय (PRD-44) — the education layer beside the reminder and the vidhi.
  PitruPakshaShiksha: undefined;
  // The परिचय lessons as a paged reader on the Vrat Katha shell (Sept 2026).
  // `lessonId` opens on that lesson, so a dated day can hand off to the lesson
  // that explains it.
  PitruParichayReader: { lessonId?: string } | undefined;
  PitruKatha: { kathaId: string };
  /** वास्तु दिशा (PRD-24) — compass + room guidance; also on the Panchang stack. */
  VastuDisha: undefined;
  // कुल परम्परा (PRD-29) — janma tithis of the living + the family record.
  JanmaTithiList: undefined;
  JanmaTithiDetail: { personId: string };
  KulParampara: undefined;
  KulParamparaEdit: undefined;
  KulParamparaExport: undefined;
  /** Mounted locally so a vidhi hand-off's Back button returns to conduct. */
  GitaReader: GitaReaderParams;
};

export type PanchangHomeMode = 'calendar' | 'catalog' | 'jyotish';

// Panchang tab stack — the date-first calendar, the "Vrat & Parv" catalog
// (PRD-09), and the Jyotish tools landing (PRD-C).
/**
 * The Mahadasha guide's practice doors (design.md §51e) — beej japa, the
 * lord's paath and the Daan-Punya home — are mounted on the Panchang stack too,
 * so Back from them returns to the guide instead of Home's root (RULEBOOK
 * §6.0.1 rule 4). Declared once on Home; picked here so the params cannot drift.
 */
export type JyotishPracticeRoutes = Pick<
  HomeStackParamList,
  'JapamCounter' | 'ChalisaReader' | 'AshtakamReader' | 'KavachamReader' | 'VishnuSahasranamaChapters' | 'VishnuSahasranamaReader' | 'DaanPunya'
>;

export type PanchangStackParamList = VidhiStackParamList & DaanStackParamList & GharVastuStackParamList & JyotishPracticeRoutes & PrathaStackParamList & {
  PanchangHome:
    | {
        initialTab?: PanchangHomeMode;
        dateMs?: number;
        /** PRD-16: ring these days (epoch ms) on the month calendar for an occasion. */
        muhuratOverlay?: { occasionId: OccasionId; days: number[] };
      }
    | undefined;
  ObservanceList: { category: 'vrat' | 'festival' | 'upavas' };
  ObservanceDetail: { ruleId: string; dateMs?: number };
  KathaLibrary: undefined;
  MyVrat: undefined;
  // Daily Muhurat detail (Choghadiya / Rahu Kaal / Abhijit) — PRD-14
  MuhuratDetail: { dateMs: number };
  MuhuratFinder: undefined;
  MuhuratResults: { occasionId: OccasionId };
  MuhuratDayDetail: { occasionId: OccasionId; dateMs: number };
  AbujhDays: undefined;
  // `newPerson` opens the blank add-a-person form beside the people already
  // saved (the Jyotish landing's + जोड़ें chip); `editing` still opens the
  // ACTIVE person's details for editing.
  KundaliDetail: { personId: string } & (
    | { view: 'practice' | 'graha' | 'why'; graha: Graha }
    | { view: 'time' | 'naam' }
  );
  Kundali: { editing?: boolean; newPerson?: boolean; showGrahas?: boolean } | undefined;
  Rashifal: HomeStackParamList['Rashifal'];
  // Gochar (transits vs the saved chart) — PRD-20
  Gochar: undefined;
  // Compiled full-chart reading — PRD-20 Phase 6
  KundaliReport: { prashnaContext?: { purposeId: string; questionId: string } } | undefined;
  // नवग्रह परिचय — the generic "Know the nine grahas" reference (design.md §79).
  // `focusGraha` opens one graha expanded (the chart card's "Know this graha" link).
  GrahaReference: { focusGraha?: Graha } | undefined;
  /** Mahadasha guide (design.md §51e): the lord names the period — each lord runs once in the 120-year cycle. */
  DashaGuide: { lord: DashaLord };
  // प्रश्न — purpose-driven reading for the active person (PRD-43 Wave D).
  // `purposeId` preselects a purpose (the Ask intent deep-links here).
  Prashna: { purposeId?: string; questionId?: string } | undefined;
  GunaMilan: undefined;
  Namkaran: undefined;
  /** वास्तु दिशा (PRD-24) — the griha-pravesh result's door pushes it in place
   * here instead of hijacking the More tab (the PRD-19 multi-stack pattern). */
  VastuDisha: undefined;
  NamkaranResult: {
    basis:
      | { kind: 'birth'; date: string; time: string | null }
      | { kind: 'manual'; nakshatraIndex: number; pada: 1 | 2 | 3 | 4 };
    /** Set when this charana was opened from an unknown-time candidate list. It
     * is one of the day's possibilities, not a settled answer, so the screen
     * keeps its provenance visible and offers no exact-syllable share
     * (PRD-17 §8.3 invariant 5). Browsing a rashi cell does NOT set it — that
     * is a table lookup, not a claim about this child's birth. */
    fromUnknownTime?: boolean;
  };
  /** Rashi-level naming detail: the 9 charanas a Moon sign holds. Its own
   * route because both the entry browse door and the result's rashi
   * cross-check reach it — a browse mode would strand the second caller. */
  NamkaranRashi: {
    rashiIndex: number;
    /** Charana indices belonging to an unknown-time day, when the detail was
     * opened from such a result. Those rows mark as that day's possibilities
     * and pass `fromUnknownTime` on, so the detail cannot become a side door
     * to an exact share the range path withholds (RULEBOOK §18.3/§18.8). */
    dayCharanas?: readonly number[];
  };
};

// Audio tab stack (prototype 'tab'/'both' entry styles). The now-playing
// surface is a root overlay, not a route; the stack hosts the audio library and
// the bhajan text shelf (BhajanStackParamList).
export type AudioStackParamList = BhajanStackParamList & {
  AudioLibrary: undefined;
};

/** @deprecated Use HomeStackParamList instead */
export type RootStackParamList = HomeStackParamList;
