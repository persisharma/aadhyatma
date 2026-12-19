---
title: Rating and social follow prompts
type: subsystem
sources: [mobile/src/data/ratingPrompt.ts, mobile/src/data/engagementPrompts.ts, mobile/src/contexts/RatingPromptContext.tsx, mobile/src/components/RatingPromptSheet.tsx, mobile/src/social/useInstagramFeed.ts, mobile/src/screens/SocialGalleryScreen.tsx, scripts/instagram/feed-worker.mjs, .github/workflows/ota-push.yml, design.md, RULEBOOK.md]
last_verified_date: 2026-12-19
confidence: high
status: current
---

## Summary

Rating and social following share `RatingPromptProvider`, the `ratingAsk` action bridge and one modal. Android allows three initial automatic asks. Two launches, two active days or a completed action can earn the first ask. Before a successful Play redirect, dismissals can repeat after seven days or the next completed action.

Opening Play cannot confirm a public review. Android allows two further automatic asks per review campaign. Each requires a completed reading, routine, mala, share or new bookmark at least seven days after the latest rating display or response. Further redirects never reset `postStoreAskCount`. A submitted low score pauses both prompts for 30 days. Legacy redirects qualify under the same rules and declines remain suppressed.

A due rating takes priority over social. Otherwise a new action can earn the first social prompt after a redirect. Social dismissal allows another ask after two days or the next completed action. Only explicit Already following confirmations count for Instagram and Facebook. Confirming all configured pages ends social prompts for that campaign.

## Working rules

- Keep the same delay, launch-selection ownership, brand/Explore/share visibility and foreground guards; recheck on timer completion.
- Persist only in the existing rating record, serialize writes and await hydration. Stop pending timers/listeners on unmount. A failed URL must not advance review state.
- Android starts with five stars. Only Submit records the score and whether the user left the default untouched. For 1–3 stars, require a [fixed reason](../../backend/docs/metrics/events.md#android-rating-feedback), queue feedback and close in the app. For 4–5 stars, open the Play listing. Deploy the backend taxonomy before the mobile update.
- Use the six authored languages and script fonts. Modal content scrolls for compact/enlarged system text; never truncate labels or disable scaling.
- `engagementPrompts.ts` is the owner configuration. Instagram and the owner-supplied Facebook page share link are configured. Missing/invalid targets stay hidden. HTTPS app/browser fallback requires no native scheme queries.
- To re-ask social, change `socialCampaignId` and deliver the updated bundle. To restart review eligibility, change `reviewCampaignId`; social confirmations survive. Change both to restart both stages. Each stored campaign migrates once, without clearing any unrelated app data. These are bundle controls, not an instant remote dashboard.
- Manual More rating remains rating. No automatic posting/following, native dependency, release or version change is introduced.

## Home gallery

The Home card opens Colours of devotion. The [gallery rollout guide](../../docs/proposals/home-instagram-card.md) covers the query route, publisher limits and production OTA check. The Worker keeps credentials server-side. Page zero falls back to the latest item only on HTTP 404. A missing archive during rollout and a deliberate disable are different responses. A transient failure can retain the last verified first page until its deadline. Home retries a failed cold fetch once after 30 seconds. The Reels and Posts filters load through intervening pages even when the visible grid cannot scroll.

## Verification

Pure campaign/gate tests, provider/action integration and four-language M/L component coverage live beside the source. `social-follow-smoke.yaml` walks a real store handoff → new save → social dismissal → next save → confirmations → cold restart. YAML parsing and mocked layout tests do not establish installed iOS/Android appearance, actual page handoff or ANR safety; retain pending native/device evidence in the PR.
