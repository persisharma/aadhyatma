/**
 * Rating-prompt gate (design.md §54). Jest, not tsx: `data/ratingPrompt.ts`
 * imports `@/data/shareLinks` for the store URLs, and only Jest's
 * moduleNameMapper resolves the `@/` alias at runtime.
 */

import {
  LOW_RATING_COOLDOWN_DAYS,
  MAX_ASKS,
  MIN_ACTIVE_DAYS,
  MIN_APP_OPENS,
  RATING_PROMPT_DEFAULTS,
  REASK_COOLDOWN_DAYS,
  STORE_MIN_STARS,
  afterAsked,
  afterDismissed,
  afterDeclined,
  afterLowRating,
  afterRated,
  timeBasedRatingAskAt,
  isEligibleForRatingPrompt,
  parseRatingPromptState,
  storeListingUrl,
  storeReviewUrl,
  type RatingEligibilityInput,
  type RatingPromptState,
} from '@/data/ratingPrompt';

const NOW = Date.UTC(2026, 7, 3, 9, 0, 0);
const DAY_MS = 24 * 60 * 60 * 1000;

/** An input that passes every clause — each test spoils exactly one thing. */
function eligibleInput(overrides: Partial<RatingEligibilityInput> = {}): RatingEligibilityInput {
  return {
    state: RATING_PROMPT_DEFAULTS,
    appOpens: MIN_APP_OPENS,
    activeDays: MIN_ACTIVE_DAYS,
    now: NOW,
    blockedBySurface: false,
    ...overrides,
  };
}

describe('thresholds', () => {
  /**
   * Pinned deliberately. RULEBOOK §6.2 makes these the user protection (the OS
   * does not throttle a `Linking` hand-off), so a silent loosening should fail
   * a test rather than slip through — updating this expectation is the explicit
   * product decision the rule asks for.
   */
  it('are the values design.md §54 documents', () => {
    expect(MIN_APP_OPENS).toBe(2);
    expect(MIN_ACTIVE_DAYS).toBe(2);
    expect(REASK_COOLDOWN_DAYS).toBe(7);
    // Initial asks and post-store follow-ups have separate limits.
    expect(MAX_ASKS).toBe(3);
  });
});

describe('isEligibleForRatingPrompt', () => {
  it('allows the ask once every threshold is met', () => {
    expect(isEligibleForRatingPrompt(eligibleInput())).toBe(true);
  });

  it('usage alone never reopens a hand-off or opt-out', () => {
    for (const outcome of ['rated', 'declined'] as const) {
      const state: RatingPromptState = { ...RATING_PROMPT_DEFAULTS, outcome };
      expect(isEligibleForRatingPrompt(eligibleInput({ state }))).toBe(false);
    }
  });

  it('stops after MAX_ASKS automatic asks, whatever the usage or trigger', () => {
    const atCap: RatingPromptState = { ...RATING_PROMPT_DEFAULTS, askCount: 3 };
    expect(isEligibleForRatingPrompt(eligibleInput({ state: atCap }))).toBe(false);
    expect(isEligibleForRatingPrompt(eligibleInput({ state: atCap, trigger: 'reading-complete' }))).toBe(false);
    // One below the cap is still askable.
    const belowCap: RatingPromptState = { ...RATING_PROMPT_DEFAULTS, askCount: 2 };
    expect(isEligibleForRatingPrompt(eligibleInput({ state: belowCap, trigger: 'reading-complete' }))).toBe(true);
  });

  it('reading-complete earns the ask with no usage floor', () => {
    // Finishing a reading on the very first open (no second launch, no second day).
    expect(isEligibleForRatingPrompt(eligibleInput({ appOpens: 0, activeDays: 0, trigger: 'reading-complete' }))).toBe(true);
  });

  it('stands down while another surface owns the screen', () => {
    expect(isEligibleForRatingPrompt(eligibleInput({ blockedBySurface: true }))).toBe(false);
  });

  it('accepts either two launches or two active days independently', () => {
    expect(isEligibleForRatingPrompt(eligibleInput({ appOpens: 2, activeDays: 0 }))).toBe(true);
    expect(isEligibleForRatingPrompt(eligibleInput({ appOpens: 0, activeDays: 2 }))).toBe(true);
    expect(isEligibleForRatingPrompt(eligibleInput({ appOpens: 1, activeDays: 1 }))).toBe(false);
  });

  it.each(['verse-shared', 'prose-shared', 'content-shared', 'bookmark-saved', 'routine-complete', 'mala-complete', 'reading-complete'] as const)(
    '%s independently earns the ask on a first visit without reading', (trigger) => {
      expect(isEligibleForRatingPrompt(eligibleInput({ appOpens: 1, activeDays: 0, trigger }))).toBe(true);
      expect(isEligibleForRatingPrompt(eligibleInput({ appOpens: 1, activeDays: 0, trigger,
        state: afterRated(afterRated(RATING_PROMPT_DEFAULTS, NOW), NOW) }))).toBe(false);
      expect(isEligibleForRatingPrompt(eligibleInput({ appOpens: 1, activeDays: 0, trigger,
        state: afterDismissed(afterAsked(RATING_PROMPT_DEFAULTS, NOW, trigger), NOW) }))).toBe(true);
      expect(isEligibleForRatingPrompt(eligibleInput({ appOpens: 1, activeDays: 0, trigger,
        state: afterLowRating(RATING_PROMPT_DEFAULTS, NOW) }))).toBe(false);
      expect(isEligibleForRatingPrompt(eligibleInput({ appOpens: 1, activeDays: 0, trigger,
        blockedBySurface: true }))).toBe(false);
  });

  it('honours the cooldown, then re-asks once it lapses', () => {
    const asked: RatingPromptState = { ...RATING_PROMPT_DEFAULTS, askCount: 1, lastAskedAt: NOW };

    // Same day, and one day short of the window: still quiet.
    expect(isEligibleForRatingPrompt(eligibleInput({ state: asked }))).toBe(false);
    expect(
      isEligibleForRatingPrompt(
        eligibleInput({ state: asked, now: NOW + (REASK_COOLDOWN_DAYS - 1) * DAY_MS })
      )
    ).toBe(false);

    // Exactly at the window: askable again.
    expect(
      isEligibleForRatingPrompt(
        eligibleInput({ state: asked, now: NOW + REASK_COOLDOWN_DAYS * DAY_MS })
      )
    ).toBe(true);
  });

  it('stays away for 30 days after a 1–3★ submission, then may ask again', () => {
    const low = afterLowRating(RATING_PROMPT_DEFAULTS, NOW);
    expect(low.outcome).toBe('pending');
    expect(
      isEligibleForRatingPrompt(
        eligibleInput({ state: low, now: NOW + (LOW_RATING_COOLDOWN_DAYS - 1) * DAY_MS })
      )
    ).toBe(false);
    expect(
      isEligibleForRatingPrompt(eligibleInput({ state: low, now: NOW + LOW_RATING_COOLDOWN_DAYS * DAY_MS }))
    ).toBe(true);
  });
});

describe('state transitions', () => {
  it('afterAsked spends a slot, starts the cooldown, and credits the moment', () => {
    const once = afterAsked(RATING_PROMPT_DEFAULTS, NOW, 'routine-complete');
    expect(once).toEqual({
      ...RATING_PROMPT_DEFAULTS,
      askCount: 1,
      lastAskedAt: NOW,
      outcome: 'pending',
      asksByTrigger: { 'routine-complete': 1 },
      lowRatedAt: null,
    });
    expect(afterAsked(once, NOW, 'routine-complete').asksByTrigger).toEqual({
      'routine-complete': 2,
    });
  });

  it('credits each moment independently (share and mala count on their own)', () => {
    let state = afterAsked(RATING_PROMPT_DEFAULTS, NOW, 'verse-shared');
    state = afterAsked(state, NOW, 'mala-complete');
    state = afterAsked(state, NOW, 'verse-shared');
    expect(state.askCount).toBe(3);
    expect(state.asksByTrigger).toEqual({ 'verse-shared': 2, 'mala-complete': 1 });
  });

  it('hand-offs and declines both suppress immediate asks', () => {
    expect(afterRated(afterRated(RATING_PROMPT_DEFAULTS, NOW), NOW).outcome).toBe('rated');
    expect(afterDeclined(RATING_PROMPT_DEFAULTS, NOW).outcome).toBe('declined');
    expect(isEligibleForRatingPrompt(eligibleInput({ state: afterRated(afterRated(RATING_PROMPT_DEFAULTS, NOW), NOW) }))).toBe(
      false
    );
    expect(
      isEligibleForRatingPrompt(eligibleInput({ state: afterDeclined(RATING_PROMPT_DEFAULTS, NOW) }))
    ).toBe(false);
  });

  it('stops asking automatically once the cap is reached, even with fresh moments', () => {
    let state = RATING_PROMPT_DEFAULTS;
    // Three asks (the cap), one every cooldown window. "Maybe later" each time.
    for (let i = 0; i < 3; i += 1) {
      state = afterAsked(state, NOW + i * REASK_COOLDOWN_DAYS * DAY_MS, 'routine-complete');
    }
    expect(state.askCount).toBe(3);
    // A brand-new completed moment, long after the window, no longer earns a sheet.
    expect(
      isEligibleForRatingPrompt(
        eligibleInput({ state, now: NOW + 100 * REASK_COOLDOWN_DAYS * DAY_MS, trigger: 'reading-complete' })
      )
    ).toBe(false);

    // Time alone never earns a post-store follow-up.
    expect(
      isEligibleForRatingPrompt(
        eligibleInput({ state: afterRated(RATING_PROMPT_DEFAULTS, NOW), now: NOW + 1000 * DAY_MS })
      )
    ).toBe(false);
  });

  it('still honours a declined state, though nothing in the UI writes one', () => {
    // afterDeclined is unreachable from the sheet now, but the gate must respect
    // a state written by an earlier build (or a future Settings-side opt-out).
    const state = afterDeclined(RATING_PROMPT_DEFAULTS, NOW);
    expect(
      isEligibleForRatingPrompt(eligibleInput({ state, now: NOW + 1000 * DAY_MS }))
    ).toBe(false);
  });
});

describe('parseRatingPromptState', () => {
  it('defaults on empty, malformed, and non-object payloads', () => {
    expect(parseRatingPromptState(null)).toEqual(RATING_PROMPT_DEFAULTS);
    expect(parseRatingPromptState('')).toEqual(RATING_PROMPT_DEFAULTS);
    expect(parseRatingPromptState('{ not json')).toEqual(RATING_PROMPT_DEFAULTS);
    expect(parseRatingPromptState('null')).toEqual(RATING_PROMPT_DEFAULTS);
    expect(parseRatingPromptState('42')).toEqual(RATING_PROMPT_DEFAULTS);
  });

  it('round-trips a valid state', () => {
    const state: RatingPromptState = {
      ...RATING_PROMPT_DEFAULTS,
      askCount: 1,
      lastAskedAt: NOW,
      outcome: 'pending',
      asksByTrigger: { 'routine-complete': 1 },
      lowRatedAt: NOW,
      response: 'low',
      respondedAt: NOW,
    };
    expect(parseRatingPromptState(JSON.stringify(state))).toEqual(state);
  });

  it('reads a blob from before per-moment counts existed', () => {
    // The cold-start build persisted only three fields; they must still parse.
    const parsed = parseRatingPromptState(
      JSON.stringify({ askCount: 2, lastAskedAt: NOW, outcome: 'pending' })
    );
    expect(parsed).toEqual({ ...RATING_PROMPT_DEFAULTS, askCount: 2, lastAskedAt: NOW, outcome: 'pending', asksByTrigger: {}, lowRatedAt: null });
  });

  it('keeps only known moments with sane counts', () => {
    const parsed = parseRatingPromptState(
      JSON.stringify({
        askCount: 1,
        lastAskedAt: NOW,
        outcome: 'pending',
        asksByTrigger: { 'routine-complete': 2.7, 'cold-start': 4, share: 3, 'japa-round': -1 },
      })
    );
    // Unknown moments (incl. ones from a build that no longer ships them) are dropped.
    expect(parsed.asksByTrigger).toEqual({ 'routine-complete': 2 });
  });

  it('keeps every shipping moment, including the share and mala moments', () => {
    const parsed = parseRatingPromptState(
      JSON.stringify({
        askCount: 3,
        lastAskedAt: NOW,
        outcome: 'pending',
        asksByTrigger: { 'routine-complete': 1, 'verse-shared': 1, 'prose-shared': 1, 'mala-complete': 1, 'app-engaged': 1, 'bookmark-saved': 1, 'content-shared': 1 },
      })
    );
    expect(parsed.asksByTrigger).toEqual({
      'routine-complete': 1,
      'verse-shared': 1,
      'prose-shared': 1,
      'mala-complete': 1,
      'app-engaged': 1,
      'bookmark-saved': 1,
      'content-shared': 1,
    });
  });

  it('drops junk fields rather than trusting them', () => {
    const parsed = parseRatingPromptState(
      JSON.stringify({ askCount: -3, lastAskedAt: 'yesterday', outcome: 'maybe' })
    );
    expect(parsed).toEqual(RATING_PROMPT_DEFAULTS);
  });

  it('floors a fractional askCount and rejects a non-positive timestamp', () => {
    const parsed = parseRatingPromptState(JSON.stringify({ askCount: 1.8, lastAskedAt: 0, outcome: 'rated' }));
    expect(parsed).toMatchObject({ askCount: 1, lastAskedAt: null, outcome: 'rated', response: 'store', storeHandoffCount: 1 });
  });

  it('rejects a junk lowRatedAt', () => {
    expect(parseRatingPromptState(JSON.stringify({ lowRatedAt: 'last week' })).lowRatedAt).toBeNull();
    expect(parseRatingPromptState(JSON.stringify({ lowRatedAt: -5 })).lowRatedAt).toBeNull();
  });
});

describe('in-app stars', () => {
  it('uses the four-star threshold and a 30-day rest for low submissions', () => {
    expect(STORE_MIN_STARS).toBe(4);
    expect(LOW_RATING_COOLDOWN_DAYS).toBe(30);
  });
});

describe('store URLs', () => {
  it('sends iOS to the write-review composer and Android to the listing', () => {
    expect(storeReviewUrl('ios')).toBe(`${storeListingUrl('ios')}?action=write-review`);
    expect(storeReviewUrl('ios')).toContain('apps.apple.com');
    expect(storeReviewUrl('android')).toBe(storeListingUrl('android'));
    expect(storeReviewUrl('android')).toContain('play.google.com');
  });

  it('falls back to the Play listing for any non-iOS platform', () => {
    expect(storeReviewUrl('web')).toBe(storeListingUrl('android'));
  });
});


describe('response-specific repeat policy', () => {
  const asked = afterAsked(RATING_PROMPT_DEFAULTS, NOW, 'verse-shared');
  it('dismissal: next action can repeat immediately, usage waits the full cooldown', () => {
    const state = afterDismissed(asked, NOW);
    expect(isEligibleForRatingPrompt(eligibleInput({ state, now: NOW + 1, trigger: 'bookmark-saved' }))).toBe(true);
    expect(isEligibleForRatingPrompt(eligibleInput({ state, now: NOW + REASK_COOLDOWN_DAYS * DAY_MS - 1 }))).toBe(false);
    expect(isEligibleForRatingPrompt(eligibleInput({ state, now: NOW + REASK_COOLDOWN_DAYS * DAY_MS }))).toBe(true);
  });
  it('1–3 stars: every action waits a full 30 days', () => {
    const state = afterLowRating(asked, NOW);
    expect(isEligibleForRatingPrompt(eligibleInput({ state, now: NOW + 30 * DAY_MS - 1, trigger: 'verse-shared' }))).toBe(false);
    expect(isEligibleForRatingPrompt(eligibleInput({ state, now: NOW + 30 * DAY_MS, trigger: 'verse-shared' }))).toBe(true);
  });
  it.each(['bookmark-saved', 'content-shared', 'routine-complete', 'mala-complete',
    'reading-complete', 'verse-shared', 'prose-shared'] as const)(
    'after a hand-off, %s needs a full week and an available surface', trigger => {
      const state = afterRated(asked, NOW);
      const now = NOW + 7 * DAY_MS;
      expect(timeBasedRatingAskAt(state)).toBeNull();
      expect(isEligibleForRatingPrompt(eligibleInput({ state, now, trigger: 'app-engaged' }))).toBe(false);
      expect(isEligibleForRatingPrompt(eligibleInput({ state, now, trigger, blockedBySurface: true }))).toBe(false);
      expect(isEligibleForRatingPrompt(eligibleInput({ state, now: now - 1, trigger }))).toBe(false);
      expect(isEligibleForRatingPrompt(eligibleInput({ state, now, trigger }))).toBe(true);
    });

  it('allows only two post-store displays, even across repeat hand-offs, manual opens and reloads', () => {
    const trigger = 'routine-complete';
    const reload = (state: RatingPromptState) => parseRatingPromptState(JSON.stringify(state));
    const first = afterRated({ ...asked, askCount: 3 }, NOW);
    const week = 7 * DAY_MS;
    expect(isEligibleForRatingPrompt(eligibleInput({ state: first, trigger, now: NOW + week }))).toBe(true);
    const second = reload(afterRated(afterAsked(first, NOW + week, trigger), NOW + week + 1));
    expect(isEligibleForRatingPrompt(eligibleInput({ state: second, trigger, now: NOW + 2 * week }))).toBe(false);
    const at = NOW + 2 * week + 1;
    expect(isEligibleForRatingPrompt(eligibleInput({ state: second, trigger, now: at }))).toBe(true);
    const exhausted = reload(afterAsked(second, at, trigger));
    for (const state of [exhausted, reload(afterRated(exhausted, at)), afterDismissed(exhausted, at)]) {
      expect(isEligibleForRatingPrompt(eligibleInput({ state, trigger, now: NOW + 100 * DAY_MS }))).toBe(false);
    }
  });

  it('counts an interrupted follow-up across a restart and honours a later dismissal', () => {
    const trigger = 'reading-complete';
    const week = 7 * DAY_MS;
    const followup = afterAsked(afterRated(asked, NOW), NOW + week, trigger);
    for (const saved of [followup, afterDismissed(followup, NOW + week + 1000)]) {
      const state = parseRatingPromptState(JSON.stringify(saved));
      expect(state.postStoreAskCount).toBe(1);
      expect(state.response).toBe(saved.response);
      const due = (saved.respondedAt ?? saved.lastAskedAt!) + week;
      expect(isEligibleForRatingPrompt(eligibleInput({ state, trigger, now: due - 1 }))).toBe(false);
      expect(isEligibleForRatingPrompt(eligibleInput({ state, trigger, now: due }))).toBe(true);
    }
  });

  it('keeps a low response after a past redirect across restart and requires a new action after 30 days', () => {
    const at = NOW + 7 * DAY_MS;
    const followup = afterAsked(afterRated(asked, NOW), at, 'reading-complete');
    const state = parseRatingPromptState(JSON.stringify(afterLowRating(followup, at)));
    expect(state.response).toBe('low');
    expect(timeBasedRatingAskAt(state)).toBeNull();
    const now = at + 30 * DAY_MS;
    expect(isEligibleForRatingPrompt(eligibleInput({ state, now }))).toBe(false);
    expect(isEligibleForRatingPrompt(eligibleInput({ state, now: now - 1, trigger: 'mala-complete' }))).toBe(false);
    expect(isEligibleForRatingPrompt(eligibleInput({ state, now, trigger: 'mala-complete' }))).toBe(true);
  });

  it('migrates legacy one/two-handoff records without resurrecting opt-outs', () => {
    for (const value of [{ outcome: 'rated' }, { outcome: 'pending', storeHandoffCount: 1 }, { outcome: 'rated', storeHandoffCount: 2 }]) {
      const state = parseRatingPromptState(JSON.stringify({ ...value, lastAskedAt: NOW }));
      expect(state.outcome).toBe('rated');
      expect(isEligibleForRatingPrompt(eligibleInput({ state, trigger: 'verse-shared' }))).toBe(false);
    }
    const state = parseRatingPromptState(JSON.stringify({ outcome: 'declined', storeHandoffCount: 1 }));
    expect(state.outcome).toBe('declined');
    expect(isEligibleForRatingPrompt(eligibleInput({ state, trigger: 'bookmark-saved' }))).toBe(false);
  });
});
