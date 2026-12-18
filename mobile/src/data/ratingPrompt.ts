/**
 * App-rating prompt — persisted state, eligibility gate, and store review URLs.
 *
 * iOS asks through StoreKit after completed actions. Android uses the themed
 * sheet and opens the store on an explicit tap.
 *
 * All logic here is pure so it can be unit-tested without RN
 * (`__tests__/ratingPrompt.jest.test.ts`); the React wiring lives in
 * `contexts/RatingPromptContext`.
 */

import { APP_STORE_URL, PLAY_STORE_URL } from '@/data/shareLinks';
import { ENGAGEMENT_PROMPTS, newSocialPromptState, parseSocialPromptState, type SocialPromptState } from '@/data/engagementPrompts';

export const RATING_PROMPT_STORAGE_KEY = '@vedansh/rating-prompt';

/** Legacy "rated" means a store URL opened. Only "declined" is an opt-out. */
export type RatingPromptOutcome = 'pending' | 'rated' | 'declined';

/**
 * Usage (two cold starts OR two active days), or a completed action — a
 * share/save/practice, or finishing a reading ('reading-complete') — can
 * independently earn the ask. Actions do not require a usage floor.
 * All routes retain outcome, cooldown, foreground and shared-surface guards.
 * Existing trigger IDs stay stable so stored per-moment counts survive upgrades.
 */
export type RatingAskTrigger = 'app-engaged' | 'bookmark-saved' | 'content-shared' | 'routine-complete' | 'verse-shared' | 'prose-shared' | 'mala-complete' | 'reading-complete';

export const RATING_ASK_TRIGGERS: readonly RatingAskTrigger[] = [
  'app-engaged',
  'bookmark-saved',
  'content-shared',
  'routine-complete',
  'verse-shared',
  'prose-shared',
  'mala-complete',
  'reading-complete',
];

export type RatingPromptState = {
  campaignId: string;
  social: SocialPromptState;
  /** How many times the sheet has auto-opened (manual opens from More don't count). */
  askCount: number;
  /** Epoch ms of the last auto-open, or null if never shown. */
  lastAskedAt: number | null;
  outcome: RatingPromptOutcome;
  /**
   * Auto-opens broken down by the moment that caused them. Purely for learning
   * which moment earns the rating (the app has no analytics backend), so it is
   * additive and optional: an older blob without it parses as `{}`.
   */
  asksByTrigger: Partial<Record<RatingAskTrigger, number>>;
  /**
   * Epoch ms of the last 1–3★ submission, or null. The card stays away for
   * `LOW_RATING_COOLDOWN_DAYS` so what they disliked can be fixed first.
   */
  lowRatedAt: number | null;
  /** Last explicit response; none also covers killing the app while the ask is open. */
  response: 'none' | 'dismissed' | 'low' | 'store';
  respondedAt: number | null;
  storeHandoffCount: number;
  /** Automatic Android displays since the first store hand-off in this campaign. */
  postStoreAskCount: number;
  /** Legacy follow-up timestamp retained for storage compatibility; no longer used. */
  followupActionAt: number | null;
};

export const RATING_PROMPT_DEFAULTS: RatingPromptState = {
  campaignId: ENGAGEMENT_PROMPTS.reviewCampaignId,
  social: newSocialPromptState(),
  askCount: 0,
  lastAskedAt: null,
  outcome: 'pending',
  asksByTrigger: {},
  lowRatedAt: null,
  response: 'none',
  respondedAt: null,
  storeHandoffCount: 0,
  postStoreAskCount: 0,
  followupActionAt: null,
};

/** Either usage threshold earns an automatic ask after launch selection settles. */
export const MIN_APP_OPENS = 2;
/** Distinct days with logged reading/japa activity. */
export const MIN_ACTIVE_DAYS = 2;
/** Close: time-only repeat after a week; a completed action can qualify earlier. */
export const REASK_COOLDOWN_DAYS = 7;
/** Initial automatic asks, also the lifetime ceiling for iOS StoreKit attempts. */
export const MAX_ASKS: number | null = 3;
/** Further redirects never replenish this separate Android allowance. */
export const MAX_POST_STORE_ASKS = 2;
/** Submit opens Google Play only for these scores. */
export const STORE_MIN_STARS = 4;
/** Quiet period after a submitted low rating. */
export const LOW_RATING_COOLDOWN_DAYS = 30;

const DAY_MS = 24 * 60 * 60 * 1000;

function newRatingPromptState(): RatingPromptState {
  return { ...RATING_PROMPT_DEFAULTS, campaignId: ENGAGEMENT_PROMPTS.reviewCampaignId, social: newSocialPromptState() };
}

export function parseRatingPromptState(raw: string | null): RatingPromptState {
  if (!raw) return newRatingPromptState();
  try {
    const parsed = JSON.parse(raw) as Partial<RatingPromptState>;
    if (!parsed || typeof parsed !== 'object') return newRatingPromptState();
    // Missing ID is the pre-campaign record: preserve it on initial rollout.
    if ((parsed.campaignId ?? 'initial') !== ENGAGEMENT_PROMPTS.reviewCampaignId) {
      return { ...newRatingPromptState(), social: parseSocialPromptState(parsed.social) };
    }
    const positiveTime = (value: unknown): number | null =>
      typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null;
    const lastAskedAt = positiveTime(parsed.lastAskedAt);
    const lowRatedAt = positiveTime(parsed.lowRatedAt);
    const counter = (value: unknown) =>
      typeof value === 'number' && Number.isSafeInteger(value) && value > 0 ? value : 0;
    const count = counter(parsed.storeHandoffCount) || (parsed.outcome === 'rated' ? 1 : 0);
    // A later dismissal, interrupted ask or low score must survive a cold start.
    const response = lowRatedAt !== null ? 'low'
      : parsed.response === 'none' || parsed.response === 'dismissed' || parsed.response === 'low'
        ? parsed.response : count > 0 ? 'store' : 'none';
    return {
      campaignId: ENGAGEMENT_PROMPTS.reviewCampaignId,
      social: parseSocialPromptState(parsed.social),
      askCount:
        typeof parsed.askCount === 'number' && Number.isFinite(parsed.askCount) && parsed.askCount >= 0
          ? Math.floor(parsed.askCount)
          : RATING_PROMPT_DEFAULTS.askCount,
      lastAskedAt,
      outcome: parsed.outcome === 'declined' ? 'declined'
        : count > 0 && response !== 'low' ? 'rated' : 'pending',
      response,
      respondedAt: positiveTime(parsed.respondedAt) ?? (response === 'store' ? lastAskedAt : lowRatedAt),
      storeHandoffCount: count,
      postStoreAskCount: count > 0 ? counter(parsed.postStoreAskCount) : 0,
      followupActionAt: positiveTime(parsed.followupActionAt),
      asksByTrigger: parseAsksByTrigger(parsed.asksByTrigger),
      lowRatedAt,
    };
  } catch {
    return newRatingPromptState();
  }
}

function parseAsksByTrigger(raw: unknown): Partial<Record<RatingAskTrigger, number>> {
  if (!raw || typeof raw !== 'object') return {};
  const out: Partial<Record<RatingAskTrigger, number>> = {};
  for (const trigger of RATING_ASK_TRIGGERS) {
    const value = (raw as Record<string, unknown>)[trigger];
    if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
      out[trigger] = Math.floor(value);
    }
  }
  return out;
}

export type RatingEligibilityInput = {
  state: RatingPromptState;
  /** Cold-start count (reused from notification meta — see the context). */
  appOpens: number;
  /** `UserActivity.lifetimeTotals().activeDays`. */
  activeDays: number;
  /** Shares and completed actions can earn the ask before the usage thresholds. */
  trigger?: RatingAskTrigger;
  /** `Date.now()` at the call site — passed in so tests stay deterministic. */
  now: number;
  /**
   * True while any other first-run/post-update surface wants the screen
   * (feature tour, onboarding setup sheet, What's New, reminder opt-in).
   * Modal pile-up is the fastest way to make a rating ask feel like a nag.
   */
  blockedBySurface: boolean;
};

/** Dismissal and low-star pauses have time-based deadlines; store hand-offs do not. */
export function timeBasedRatingAskAt(state: RatingPromptState): number | null {
  if (state.outcome !== 'pending' || state.storeHandoffCount > 0) return null;
  const at = state.response === 'low' ? state.lowRatedAt ?? state.respondedAt
    : state.respondedAt ?? state.lastAskedAt;
  if (at === null) return null;
  return at + (state.response === 'low' ? LOW_RATING_COOLDOWN_DAYS : REASK_COOLDOWN_DAYS) * DAY_MS;
}

export function inLowRatingCooldown(state: RatingPromptState, now: number): boolean {
  if (state.response !== 'low' && state.lowRatedAt === null) return false;
  const at = state.lowRatedAt ?? state.respondedAt ?? state.lastAskedAt ?? now;
  return now < at + LOW_RATING_COOLDOWN_DAYS * DAY_MS;
}

/** A due follow-up waits for an action. No timer or app open can trigger it. */
export function postStoreRatingDue(state: RatingPromptState, now: number): boolean {
  if (!state.storeHandoffCount || state.outcome === 'declined' ||
      state.postStoreAskCount >= MAX_POST_STORE_ASKS) return false;
  const last = Math.max(state.lastAskedAt ?? 0, state.respondedAt ?? 0);
  return now >= last + REASK_COOLDOWN_DAYS * DAY_MS &&
    !inLowRatingCooldown(state, now);
}

export function isEligibleForRatingPrompt(input: RatingEligibilityInput): boolean {
  const { state, appOpens, activeDays, trigger, now, blockedBySurface } = input;
  if (blockedBySurface || state.outcome === 'declined') return false;
  const completedAction = trigger !== undefined && trigger !== 'app-engaged';
  if (state.storeHandoffCount > 0) return completedAction && postStoreRatingDue(state, now);
  if (state.outcome !== 'pending' || (MAX_ASKS !== null && state.askCount >= MAX_ASKS)) return false;
  const responseAt = state.respondedAt ?? state.lastAskedAt;
  if (state.response === 'low' || state.lowRatedAt !== null) {
    return !inLowRatingCooldown(state, now);
  }
  if (responseAt !== null) {
    // Dismissed or killed while open: seven days OR the next completed action.
    return completedAction || now - responseAt >= REASK_COOLDOWN_DAYS * DAY_MS;
  }
  return appOpens >= MIN_APP_OPENS || activeDays >= MIN_ACTIVE_DAYS || completedAction;
}

/**
 * State after the sheet auto-opens: consumes one ask slot, starts the cooldown,
 * and credits the moment that opened it.
 */
export function afterAsked(
  state: RatingPromptState,
  now: number,
  trigger: RatingAskTrigger
): RatingPromptState {
  return {
    ...state,
    askCount: state.askCount + 1,
    postStoreAskCount: state.postStoreAskCount + (state.storeHandoffCount > 0 ? 1 : 0),
    lastAskedAt: now,
    response: 'none',
    respondedAt: null,
    followupActionAt: null,
    lowRatedAt: null,
    asksByTrigger: {
      ...state.asksByTrigger,
      [trigger]: (state.asksByTrigger[trigger] ?? 0) + 1,
    },
  };
}

/** Close/Maybe later: seven days or a new completed action, whichever comes first. */
export function afterDismissed(state: RatingPromptState, now: number): RatingPromptState {
  return { ...state, response: 'dismissed', respondedAt: now, lowRatedAt: null, followupActionAt: null };
}

/** Record a store dispatch without resetting the follow-up count. */
export function afterRated(state: RatingPromptState, now: number, _stars = 5): RatingPromptState {
  const storeHandoffCount = state.storeHandoffCount + 1;
  return { ...state, outcome: 'rated',
    response: 'store', respondedAt: now, lowRatedAt: null, followupActionAt: null, storeHandoffCount };
}

/** Submitted 1–3★ feedback starts a 30-day pause. */
export function afterLowRating(state: RatingPromptState, now: number): RatingPromptState {
  return { ...state, outcome: 'pending', lowRatedAt: now, response: 'low', respondedAt: now, followupActionAt: null };
}

/**
 * State after a permanent opt-out — terminal.
 *
 * NOT reachable from the sheet: the card has no opt-out (product decision Aug
 * 2026, kept when the stars arrived), so nothing in the current UI calls this.
 * It is kept because the gate must still honour an `outcome: 'declined'` written
 * by an earlier build, and because a Settings-side opt-out (the mitigation
 * RULEBOOK §6.2 describes) would use exactly this transition.
 */
export function afterDeclined(state: RatingPromptState, now: number): RatingPromptState {
  return { ...state, outcome: 'declined', lastAskedAt: now };
}

/**
 * Store listing URL for a platform. Anything that isn't 'ios' (web, unknown)
 * gets the Play listing, which renders fine in a browser.
 */
export function storeListingUrl(platform: string): string {
  return platform === 'ios' ? APP_STORE_URL : PLAY_STORE_URL;
}

/**
 * Deep link that opens the review composer where the platform supports one:
 * `?action=write-review` opens the App Store's write-a-review sheet on iOS.
 * Play has no equivalent listing parameter, so Android lands on the listing,
 * whose "Rate this app" stars are the first thing on the page.
 */
export function storeReviewUrl(platform: string): string {
  return platform === 'ios' ? `${APP_STORE_URL}?action=write-review` : PLAY_STORE_URL;
}
