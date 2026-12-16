/**
 * First-launch feature tour content.
 *
 * The tour drives the user through the *actual* screens — each step
 * navigates to a real surface, then overlays a tooltip anchored to the
 * relevant region. It is a **non-interactive** walkthrough (a scrim swallows
 * touches), so steps *describe* the affordances they ring rather than expecting
 * the user to tap them. Copy is bilingual since the user has not yet picked a
 * reading language at first launch (design.md §1, §47).
 *
 * Shape of the walkthrough: the five bottom tabs → Home’s settings menu → the Home routine card &
 * categories (Japa and Theerth split out with their inside views) → what's
 * inside each section (Bhakti, a Panchang vrat drill, Bhajan, and a More
 * reminder/alarm drill) → the More Language and Reading Size rows, which the
 * post-tour setup sheet (`OnboardingSetupSheet`) then asks the user to set.
 */

import type {
  HomeStackParamList,
  MoreStackParamList,
  PanchangStackParamList,
  TabParamList,
} from '@/navigation/types';
import type { TourTargetId } from '@/components/tour/tourTargets';
import { panchangTabTarget } from '@/navigation/entryRoutes';

/**
 * Where to send the user for this step. Mirrors the nested-route shape
 * expected by `navigationRef.dispatch(CommonActions.navigate(...))`.
 */
export type TourNavTarget =
  | { name: 'HomeTab'; params?: { screen: keyof HomeStackParamList; params?: object } }
  | { name: 'MoreTab'; params?: { screen: keyof MoreStackParamList; params?: object } }
  | {
      name: 'PanchangTab';
      // `initial?: false` — deep Panchang-stack steps must be built with
      // panchangTabTarget (entryRoutes.ts) so a lazily-mounted tab doesn't take
      // the step's screen as its initial route (calendar unreachable after).
      params?: { screen: keyof PanchangStackParamList; params?: object; initial?: false };
    }
  | { name: 'DailyBhaktiTab' }
  | { name: 'VratTab' }
  | { name: 'AudioTab' };

/** Where the tooltip card sits relative to the screen. */
export type TourAnchor = 'top' | 'center' | 'bottom';

/** Direction the pointer arrow on the tooltip card points. */
export type TourPointer = 'up' | 'down' | 'none';

export type TourStep = {
  id: string;
  /** Screen to navigate to before showing this step's tooltip. */
  navigateTo: TourNavTarget;
  /**
   * On-screen element to ring with the spotlight, registered via
   * `useTourTarget`. Omitted when the step has no stable element — the tour then
   * rings the destination tab instead. See design.md §47.
   */
  targetId?: TourTargetId;
  /** Fallback card position when `targetId` can't be measured. */
  anchor: TourAnchor;
  /** Fallback pointer direction when `targetId` can't be measured. */
  pointer: TourPointer;
  titleHi: string;
  titleEn: string;
  bodyHi: string;
  bodyEn: string;
};

/**
 * Tab order in `TabNavigator` — used to ring the destination tab when a step
 * has no measurable element target. Must mirror the `Tab.Screen` order.
 */
export const TAB_ORDER: Partial<Record<TourNavTarget['name'], number>> = {
  HomeTab: 0,
  DailyBhaktiTab: 1,
  PanchangTab: 2,
  VratTab: 3,
  AudioTab: 4,
};

export const tourSteps: readonly TourStep[] = [
  // PR-B first-run: 7 opt-in core steps — one per core job; vrat-follow &
  // panchang pay off the permission asks. Trimmed from 26 (design.md §47).
  {
    id: 'tab-bhakti',
    navigateTo: { name: 'DailyBhaktiTab' },
    anchor: 'bottom',
    pointer: 'up',
    titleHi: 'भक्ति',
    titleEn: 'Daily Bhakti',
    bodyHi: 'हर दिन एक नया श्लोक — दैनिक चिंतन के लिए एक शांत क्षण।',
    bodyEn: 'A fresh verse every day — a quiet moment for daily reflection.',
  },
  {
    id: 'tab-panchang',
    navigateTo: { name: 'PanchangTab' },
    anchor: 'bottom',
    pointer: 'up',
    titleHi: 'पंचांग',
    titleEn: 'Panchang',
    bodyHi: 'आज की तिथि, नक्षत्र, मुहूर्त और व्रत-पर्व।',
    bodyEn: "Today's tithi, nakshatra, muhurat, and vrats & festivals.",
  },
  {
    id: 'tab-vrat',
    navigateTo: { name: 'VratTab' },
    anchor: 'bottom',
    pointer: 'up',
    titleHi: 'व्रत',
    titleEn: 'Vrat',
    bodyHi: 'व्रत-पर्व, कथाएँ और आपके चुने हुए व्रत — सीधे यहाँ खोलें।',
    bodyEn: 'Open vrats, festivals, kathas, and your followed vrats directly here.',
  },
  {
    id: 'vrat-follow',
    navigateTo: { name: 'PanchangTab', params: panchangTabTarget('ObservanceList', { category: 'vrat' }) },
    targetId: 'vratFollow',
    anchor: 'top',
    pointer: 'down',
    titleHi: 'व्रत का स्मरण जोड़ें',
    titleEn: 'Save a Vrat reminder',
    bodyHi: 'घंटी दबाकर स्मरण जोड़ें — व्रत "मेरे व्रत" में भी जुड़ जाएगा। पहली बार स्मरण का समय चुनें।',
    bodyEn: 'Tap the bell to add a reminder and save the vrat to My Vrat. Choose Vrat timings once; later bells reuse them.',
  },
  {
    id: 'japa',
    navigateTo: { name: 'HomeTab', params: { screen: 'Home' } },
    targetId: 'japaTile',
    anchor: 'bottom',
    pointer: 'up',
    titleHi: 'जपमाला',
    titleEn: 'JapMala',
    bodyHi: 'यह बैनर जपमाला खोलता है। वहाँ मंत्र या स्तोत्र चुनें और जप गिनें।',
    bodyEn: 'This banner opens Japmala. Choose a mantra or stotram there and count your japa.',
  },
  {
    id: 'settings',
    navigateTo: { name: 'HomeTab', params: { screen: 'Home' } },
    targetId: 'settingsButton',
    anchor: 'top',
    pointer: 'down',
    titleHi: 'सेटिंग्स',
    titleEn: 'Settings',
    bodyHi: 'होम पर ऊपर बाईं ओर के मेनू से प्रोफ़ाइल, दैनिक स्मरण, जप-अलार्म और भाषा खोलें।',
    bodyEn: 'The menu at the top left of Home opens your profile, reminders, japam alarms, and language.',
  },
  {
    id: 'routine',
    navigateTo: { name: 'HomeTab', params: { screen: 'Home' } },
    targetId: 'routineCard',
    anchor: 'top',
    pointer: 'down',
    titleHi: 'नित्य साधना',
    titleEn: 'Daily Practice',
    bodyHi: 'अपनी दैनिक साधना यहाँ देखें और पूरी करें — हर पाठ पूर्ण होते ही आज की मुहर।',
    bodyEn: "See and complete your daily practice here — finish each item to earn today's seal.",
  },
] as const;

// Compile-time sanity: every navigateTo names a tab on TabParamList.
type _TabNameCheck = TourStep['navigateTo']['name'] extends keyof TabParamList ? true : never;
const _tabNameCheck: _TabNameCheck = true;
void _tabNameCheck;
