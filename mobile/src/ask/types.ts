/**
 * जिज्ञासा · Ask Vedansh (PRD-41) — shared types.
 *
 * Everything in `src/ask/` is a deterministic grammar over the engines the app
 * already ships: no model, no network, no telemetry. This file is imported by
 * the UI hook (`useAsk.ts`) and is therefore the ONLY module in this directory
 * that may sit on the launch import graph — keep it types-only.
 */
import type { CalendarSystem } from '@/panchang/types';
import type { ScanLocation } from '@/panchang/panchangDayStore';
import type { Lang } from '@/data/gita/language';
import type {
  HomeStackParamList,
  MoreStackParamList,
  PanchangStackParamList,
} from '@/navigation/types';

/** `mr` is the authored Marathi; absent ⇒ Marathi reads the Devanagari `hi`. */
export type Localized = { hi: string; en: string; mr?: string };

/**
 * Structurally identical to `panchang/kundali.ts`'s `KundaliInput`, declared
 * here on purpose: the launch-graph walker counts `import type` lines, so
 * even a type-only import of `kundali.ts` from this (launch-path) file would
 * put astronomy-engine on Home's first frame.
 */
export type AskBirthInput = {
  date: Date;
  latitude: number;
  longitude: number;
  elevation?: number;
  timezone: 'Asia/Kolkata';
};

/**
 * The closed entity vocabularies the resolver can tag. Every one is derived
 * from a registry that already ships (see `lexicon.ts`), never hand-listed.
 */
export type EntityType =
  | 'deity'
  | 'observance'
  | 'occasion'
  | 'disha'
  | 'room'
  | 'mantra'
  | 'vidhi'
  /** A प्रश्न purpose (PRD-43) — derived from `PRASHNA_PURPOSES`. */
  | 'purpose';

export type LexEntry = {
  type: EntityType;
  id: string;
  /** Display label for traces / did-you-mean chips (Devanagari). */
  label: string;
  /** Folded surface form this entry matches on. */
  key: string;
  /**
   * A recurring observance FAMILY (ekadashi, pradosh, purnima…) rather than a
   * named instance. Resolves to "the next one of any name" — PRD-41 §13.3.
   */
  isClass?: boolean;
  /** Member rule ids for a class entry. */
  members?: readonly string[];
};

export type AskFamily =
  | 'panchang'
  | 'observance'
  | 'muhurat'
  | 'bhog'
  | 'vidhi'
  | 'katha'
  | 'japam'
  | 'vastu'
  | 'sadhana'
  | 'jyotish';

export type AskTarget =
  | { tab: 'home'; screen: keyof HomeStackParamList; params?: object }
  | { tab: 'panchang'; screen: keyof PanchangStackParamList; params?: object }
  | { tab: 'more'; screen: keyof MoreStackParamList; params?: object };

export type AskAction = { label: Localized; target: AskTarget };

export type AskLine = { label: Localized; value: Localized; tone?: 'neutral' | 'avoid' };

export type AskAnswer = {
  intentId: string;
  family: AskFamily;
  /** Small eyebrow above the headline — "नैवेद्य · श्री गणेश". */
  tag: Localized;
  headline: Localized;
  sub?: Localized;
  lines: AskLine[];
  /** Engine-call trail for tests/debugging — never rendered in release builds. */
  working: string[];
  /** Plain-language basis of the answer, shown collapsed under "गणना देखें". */
  basis?: Localized[];
  /** User-relevant contextual basis only; never verification badges, dates, publisher details or PRD identifiers (§11.16). */
  provenance?: Localized;
  /** Family-variance / tradition note carried verbatim from the registry. */
  note?: Localized;
  actions: AskAction[];
  confidence: 'exact' | 'likely';
};

export type SadhanaSummary = {
  programId: string;
  titleHi: string;
  titleEn: string;
  dayIndex: number;
  total: number;
  doneToday: boolean;
};

/**
 * The LIVING home only (PRD-24 Phase 2 §C5/US-15, privacy US-18): supplied by
 * the UI from the roster store — intents stay AsyncStorage-free so the tsx
 * corpus run and determinism survive (the `sadhana` precedent above). Zones
 * are `VastuZone` strings; kept structural so this file stays types-only.
 */
export type VastuHomeSummary = {
  homeId: string;
  label: string;
  facing: string | null;
  rooms: readonly { roomId: string; ordinal: number; zone: string | null }[];
};

export type AskContext = {
  now: Date;
  location: ScanLocation;
  calendarSystem: CalendarSystem;
  lang: Lang;
  /** Active enrolments, supplied by the UI from SadhanaContext (Phase 2/3). */
  sadhana?: readonly SadhanaSummary[];
  /** The saved LIVING home, if any — `vastu.myhome` answers from it (US-15). */
  vastuHome?: VastuHomeSummary | null;
  /**
   * The ACTIVE person's birth INPUT, if any — `prashna.purpose` computes the
   * chart from it inside the lazily-loaded intent (PRD-43). Deliberately not
   * the chart: carrying `KundaliChart` would put `useKundali` → `kundali.ts`
   * → astronomy-engine on Home's launch path through `useAsk` (the launch
   * graph budget test caught exactly that). With no input the intent
   * abstains and the stance guard's decline stands.
   */
  kundali?: { input: AskBirthInput; name: string | null } | null;
  /**
   * Ask-from-context (Phase 3): the surface the question was asked from can
   * seed an entity so "iska bhog kya hai" resolves against it.
   */
  seed?: { type: EntityType; id: string };
};

export type ResolvedSlots = Partial<Record<EntityType, LexEntry>> & {
  /** 0 = today, 1 = tomorrow (कल), 2 = परसों. */
  dayOffset?: number;
};

export type AskIntent = {
  id: string;
  family: AskFamily;
  /** Trigger lexemes, in any of hi / en / Hinglish; folded at registry build. */
  triggers: readonly string[];
  /** Entity types this intent needs. All required unless listed in `optional`. */
  slots: readonly EntityType[];
  optional?: readonly EntityType[];
  /**
   * Negative lexemes: if any is present the intent is INELIGIBLE. Lets a
   * broad trigger ("kaise kare") yield to a sibling that owns the word
   * ("puja kaise kare" is a vidhi, not a fast).
   */
  blockers?: readonly string[];
  /** Example questions, in Devanagari, for chips and the rotating placeholder. */
  examples: readonly Localized[];
  resolve: (ctx: AskContext, slots: ResolvedSlots, question?: string) => AskAnswer | null;
};

export type ScoredIntent = { intentId: string; score: number; trigger: string };

export type AskTrace = {
  key: string;
  entities: ResolvedSlots;
  scored: ScoredIntent[];
};

export type AskSuggestion = { question: Localized };

export type AskResolution =
  | { kind: 'answer'; answer: AskAnswer; trace: AskTrace }
  /** The stance guard fired: predictive / personal-advice framing. */
  | { kind: 'declined'; trace: AskTrace }
  /** Nothing eligible. `suggestions` are did-you-mean chips. */
  | { kind: 'none'; trace: AskTrace; suggestions: AskSuggestion[] };
