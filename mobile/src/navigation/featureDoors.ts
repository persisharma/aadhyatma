/**
 * The one registry of feature doors (design.md §36.1, RULEBOOK §7).
 *
 * Search and the Library's "All features" list both read this file, so a tool
 * that exists in one cannot go missing from the other. A door is plain data: a
 * label, the words people type for it, and where it opens. No React, no
 * corpus, no engine — it is a few kilobytes and is only imported by the two
 * lazily-loaded screens that render it (never by Home or by the search index
 * build).
 *
 * Cross-tab targets are built with the `*TabTarget` helpers so the destination
 * stack keeps its own root (RULEBOOK §6.0).
 */
import { normalize } from '@/data/searchNormalize';
import { moreTabTarget, panchangTabTarget } from './entryRoutes';
import type { CategoryIconKey } from '@/components/CategoryIcon';
import type { FeatureIconName } from '@/components/FeatureIcon';
import type { HomeStackParamList, MoreStackParamList, PanchangStackParamList } from './types';

/** Painted icon reference; the screens turn it into the matching component. */
export type FeatureDoorIcon = CategoryIconKey | { feature: FeatureIconName };

export type FeatureDoorTarget =
  | { kind: 'home'; screen: keyof HomeStackParamList; params?: object }
  | { kind: 'panchang'; screen: keyof PanchangStackParamList; params?: object }
  | { kind: 'more'; screen: keyof MoreStackParamList; params?: object }
  | { kind: 'tab'; tab: 'DailyBhaktiTab' | 'AudioTab' }
  /** A settings sheet the host screen opens in place. */
  | { kind: 'sheet'; sheet: 'language' | 'reading-size' };

export type FeatureDoor = {
  /** Stable id — used for keys and testIDs (`feature-door-<id>`). */
  id: string;
  hi: string;
  en: string;
  icon: FeatureDoorIcon;
  /** `tool` doors form the Library "All features" grid; `setting` doors are Search-only. */
  group: 'tool' | 'setting';
  /** `false` keeps a tool out of the grid when another Library shelf already opens it. */
  grid?: false;
  target: FeatureDoorTarget;
  /** Extra words (Hindi, English, Hinglish) beyond the two labels. */
  keywords: readonly string[];
  /** Common words that should open the door only when typed on their own ("hindi"), never inside a longer query. */
  soloKeywords?: readonly string[];
};

const home = (screen: keyof HomeStackParamList, params?: object): FeatureDoorTarget => ({ kind: 'home', screen, params });
const panchang = (screen: keyof PanchangStackParamList, params?: object): FeatureDoorTarget => ({ kind: 'panchang', screen, params });
const more = (screen: keyof MoreStackParamList): FeatureDoorTarget => ({ kind: 'more', screen });

/**
 * Order matters: the `tool` doors render in this order in the Library grid.
 * The first eleven are the grid as it shipped before the registry existed.
 */
export const FEATURE_DOORS: readonly FeatureDoor[] = [
  { id: 'library', hi: 'पुस्तकालय', en: 'Library', icon: 'granth', group: 'tool', target: home('ReadingLibrary'), keywords: ['pustakalay', 'books', 'granth', 'ग्रंथ'] },
  { id: 'japmala', hi: 'जपमाला', en: 'Japmala', icon: 'japam', group: 'tool', target: home('CategoryList', { categoryId: 'japam', practice: true }), keywords: ['japa', 'japam', 'jap', 'mala', 'जप', 'माला', 'counter', 'chant'] },
  { id: 'kundali', hi: 'कुंडली', en: 'Kundali', icon: 'insight', group: 'tool', target: panchang('PanchangHome', { initialTab: 'jyotish' }), keywords: ['kundli', 'कुण्डली', 'jyotish', 'ज्योतिष', 'horoscope', 'birth chart', 'janam kundali', 'जन्म कुंडली', 'astrology'] },
  { id: 'muhurat', hi: 'मुहूर्त', en: 'Muhurat', icon: 'muhurat', group: 'tool', target: panchang('MuhuratFinder'), keywords: ['muhurta', 'mahurat', 'shubh muhurat', 'शुभ मुहूर्त', 'auspicious time'] },
  { id: 'purpose', hi: 'उद्देश्य', en: 'By purpose', icon: 'purpose', group: 'tool', target: home('BrowseByPurpose'), keywords: ['uddeshya', 'purpose'] },
  { id: 'routine', hi: 'नित्य साधना', en: 'Daily routine', icon: { feature: 'routine' }, group: 'tool', target: home('RoutineToday'), keywords: ['nitya sadhana', 'routine', 'dincharya', 'दिनचर्या', 'niyam', 'नियम'] },
  { id: 'sankalp', hi: 'संकल्प', en: 'Practice programs', icon: { feature: 'sankalp' }, group: 'tool', target: home('SadhanaPrograms'), keywords: ['sankalp', 'sankalpa', 'sadhana program', 'vow'] },
  { id: 'daan', hi: 'दान-पुण्य', en: 'Giving', icon: { feature: 'daan-punya' }, group: 'tool', target: home('DaanPunya'), keywords: ['daan', 'dan punya', 'दान', 'donation', 'charity'] },
  { id: 'daily-bhakti', hi: 'दैनिक भक्ति', en: 'Daily Bhakti', icon: { feature: 'daily-bhakti' }, group: 'tool', target: { kind: 'tab', tab: 'DailyBhaktiTab' }, keywords: ['dainik bhakti', 'bhakti', 'daily verse', 'आज का श्लोक'] },
  { id: 'pitru-smaran', hi: 'पितृ स्मरण', en: 'Family remembrance', icon: { feature: 'pitru-smaran' }, group: 'tool', target: more('PitruSmaranList'), keywords: ['pitru smaran', 'pitra', 'पितृ', 'shraddha', 'श्राद्ध', 'ancestors', 'tithi reminder'] },
  { id: 'widgets', hi: 'विजेट', en: 'Widgets', icon: { feature: 'home-widgets' }, group: 'tool', target: more('WidgetGallery'), keywords: ['widget', 'vijet', 'home screen', 'lock screen', 'होम स्क्रीन'] },
  // Tools that had no door from Search or the grid before (audit W7).
  { id: 'panchang', hi: 'पंचांग', en: 'Panchang', icon: 'vrat', group: 'tool', target: panchang('PanchangHome', { initialTab: 'calendar' }), keywords: ['panchang', 'panchangam', 'पञ्चाङ्ग', 'कैलेंडर'], soloKeywords: ['calendar', 'tithi', 'तिथि'] },
  { id: 'rashifal', hi: 'राशिफल', en: 'Rashifal', icon: 'insight', group: 'tool', target: panchang('Rashifal'), keywords: ['rashifal', 'rashi', 'राशि', 'rasifal', 'daily horoscope', 'zodiac'] },
  { id: 'guna-milan', hi: 'गुण मिलान', en: 'Guna Milan', icon: 'insight', group: 'tool', target: panchang('GunaMilan'), keywords: ['guna milan', 'gun milan', 'gunmilan', 'kundali milan', 'कुंडली मिलान', 'matching', 'match making', 'vivah milan'] },
  { id: 'namkaran', hi: 'नामकरण', en: 'Namkaran', icon: 'insight', group: 'tool', target: panchang('Namkaran'), keywords: ['namkaran', 'naamkaran', 'baby name', 'baby names', 'naming'] },
  { id: 'my-vrat', hi: 'मेरे व्रत', en: 'My vrats', icon: 'vrat', group: 'tool', target: panchang('MyVrat'), keywords: ['mere vrat', 'my vrat', 'vrat reminder', 'व्रत स्मरण', 'upvas', 'उपवास'] },
  { id: 'vastu', hi: 'वास्तु दिशा', en: 'Vastu compass', icon: 'purpose', group: 'tool', grid: false, target: more('VastuDisha'), keywords: ['vastu', 'vaastu', 'वास्तु', 'compass', 'disha', 'दिशा'] },
  { id: 'saved-verses', hi: 'संग्रह', en: 'Saved verses', icon: 'granth', group: 'tool', target: more('Wishlist'), keywords: ['sangrah', 'saved', 'bookmark', 'bookmarks', 'wishlist', 'विशलिस्ट', 'favourites', 'favorites'] },
  { id: 'bhajan', hi: 'भजन', en: 'Bhajan audio', icon: 'bhajan', group: 'tool', target: { kind: 'tab', tab: 'AudioTab' }, keywords: ['audio', 'music', 'संगीत'], soloKeywords: ['bhajan', 'songs'] },
  // Settings destinations.
  { id: 'reminders', hi: 'स्मरण', en: 'Reminders', icon: 'muhurat', group: 'setting', target: more('Reminders'), keywords: ['reminder', 'reminders', 'smaran', 'notification', 'notifications', 'सूचना', 'नोटिफिकेशन', 'रिमाइंडर', 'daily verse time'] },
  { id: 'japam-alarms', hi: 'जप अलार्म', en: 'Japam alarms', icon: 'japam', group: 'setting', target: more('JapamAlarms'), keywords: ['alarm', 'alarms', 'अलार्म', 'japa alarm', 'jap alarm', 'wake'] },
  { id: 'language', hi: 'भाषा', en: 'Language', icon: 'granth', group: 'setting', target: { kind: 'sheet', sheet: 'language' }, keywords: ['bhasha', 'language'], soloKeywords: ['hindi', 'english', 'gujarati', 'kannada', 'marathi', 'telugu', 'हिन्दी', 'हिंदी'] },
  { id: 'reading-size', hi: 'पाठ का आकार', en: 'Reading size', icon: 'granth', group: 'setting', target: { kind: 'sheet', sheet: 'reading-size' }, keywords: ['reading size', 'text size', 'font size', 'font', 'large text', 'akshar', 'अक्षर', 'बड़ा'] },
  { id: 'profile', hi: 'प्रोफ़ाइल', en: 'Profile', icon: 'deity', group: 'setting', target: more('Profile'), keywords: ['profile', 'ishta', 'इष्ट'], soloKeywords: ['location', 'city', 'शहर'] },
  { id: 'settings', hi: 'सेटिंग्स', en: 'Settings', icon: 'purpose', group: 'setting', target: more('MoreHome'), keywords: ['settings', 'setting', 'सेटिंग', 'more', 'preferences'] },
];

/** The Library "All features" grid: every `tool` door, in registry order. */
export const FEATURE_TOOL_DOORS: readonly FeatureDoor[] = FEATURE_DOORS.filter((d) => d.group === 'tool' && d.grid !== false);

/** Folded search keys per door, built on first use (a few dozen short strings). */
type DoorKeys = { keys: readonly string[]; solo: readonly string[] };
let keyCache: Map<string, DoorKeys> | null = null;
function keysFor(door: FeatureDoor): DoorKeys {
  if (!keyCache) {
    const fold = (list: readonly string[]) => list.map(normalize).filter(Boolean);
    keyCache = new Map(
      FEATURE_DOORS.map((d) => [d.id, { keys: fold([d.hi, d.en, ...d.keywords]), solo: fold(d.soloKeywords ?? []) }]),
    );
  }
  return keyCache.get(door.id) ?? { keys: [], solo: [] };
}

const MAX_DOOR_HITS = 4;

/**
 * Doors for a typed query, best first, at most four.
 *
 * A door matches when the query is the start of one of its keys ("rashi" →
 * Rashifal), sits inside one (three letters or more), or contains a whole key
 * ("open guna milan"). Solo keywords match only a query that is that word.
 * Bounded: ~25 doors × a handful of short keys per call.
 */
export function matchFeatureDoors(query: string, doors: readonly FeatureDoor[] = FEATURE_DOORS): FeatureDoor[] {
  const q = normalize(query);
  if (q.length < 2) return [];
  const padded = ` ${q} `;
  const scored: { door: FeatureDoor; score: number; order: number }[] = [];
  doors.forEach((door, order) => {
    let best = 99;
    const { keys, solo } = keysFor(door);
    for (const key of keys) {
      if (key === q) best = Math.min(best, 0);
      else if (key.startsWith(q)) best = Math.min(best, 1);
      else if (key.length >= 3 && padded.includes(` ${key} `)) best = Math.min(best, 2);
      else if (q.length >= 3 && key.includes(q)) best = Math.min(best, 3);
    }
    for (const key of solo) {
      if (key === q) best = Math.min(best, 0);
      else if (q.length >= 3 && key.startsWith(q)) best = Math.min(best, 1);
    }
    if (best < 99) scored.push({ door, score: best, order });
  });
  return scored
    .sort((a, b) => a.score - b.score || a.order - b.order)
    .slice(0, MAX_DOOR_HITS)
    .map((s) => s.door);
}

type DoorNav = {
  navigate: (name: never, params?: never) => void;
  getParent?: () => unknown;
};
type LooseNav = { navigate: (name: string, params?: object) => void };

/**
 * Open a door from a Home-stack screen. Home-stack targets push in place (Back
 * returns to the caller); other tabs go through the tab navigator with a
 * `*TabTarget`. Returns false for a `sheet` door (the host shows it) or when
 * the tab navigator is unavailable — never throws.
 */
export function openFeatureDoor(navigation: DoorNav, door: FeatureDoor, push = false): boolean {
  const t = door.target;
  if (t.kind === 'sheet') return false;
  const stack = navigation as unknown as LooseNav & { push?: (name: string, params?: object) => void };
  if (t.kind === 'home') {
    if (push && stack.push) stack.push(t.screen, t.params);
    else stack.navigate(t.screen, t.params);
    return true;
  }
  const tabs = navigation.getParent?.() as LooseNav | undefined;
  if (!tabs?.navigate) return false;
  if (t.kind === 'tab') tabs.navigate(t.tab);
  else if (t.kind === 'panchang') tabs.navigate('PanchangTab', panchangTabTarget(t.screen, t.params as never));
  else tabs.navigate('MoreTab', moreTabTarget(t.screen, t.params as never));
  return true;
}
