# A new Instagram post or reel on Home

## Reels and posts • gallery revision

The v2 Home entry uses the shared Daily Suvichar card and opens **भक्ति के रंग**. The entire row, including its inset arrow, is one button. Keep the Instagram and Facebook controls and the optional follow question inside the gallery. A screen reader gets the complete preview topic and View all action. The [standard](../engineering/evidence/home-social-card/compact-hi.png) and [enlarged](../engineering/evidence/home-social-card/compact-hi-large.png) comparisons use React Native Web with the public reel cover, simulated data providers and approximate icons. Native verification is pending.

The profile and All, Reels and Posts filters sit above a three-column grid. The fixed footer above the existing tab bar reads **रोज़ नई कथाओं के लिए हमसे जुड़ें** and offers both social controls. On return the voluntary question temporarily occupies the footer. Once both platforms are confirmed the invitation disappears. Narrow or enlarged layouts reduce the column count and let oversized footer text scroll independently. The Home preview opens the Home stack gallery, where Back returns to Home. Viewing a post clears no entry. Opening the gallery clears only its New indicator. Public items older than 48 hours remain browsable while freshly verified. Follow controls open each configured profile. After an explicit confirmation they become plain profile links. A return within ten minutes of a successful handoff can show an optional inline question. A response is self-reported. See [metrics](../../backend/docs/metrics/events.md#home-social-banner).

### Restore first, refresh in the background

Home and the listing share the first validated page, up to 18 public items. The key is scoped to the configured feed URL, separately from the development fixture and the existing seen and dismissal IDs. Revalidate saved fields, permalinks and timestamps before display. Show the saved item after local hydration, then refresh on focus, on return from background and about every five minutes. Keep the preview, grid, filter and loaded rows during a refresh. A new verified generation replaces the page without mixing older rows into it. Images use the platform cache when available. A missing cover still leaves a usable tile. An Instagram video itself requires connectivity.

A network reply must be verified within two hours to be admitted. Offline replay of an already admitted gallery lasts up to 48 hours from the original verification. A latest-only fallback also expires 48 hours after its publication. A direct v1 client response retains its shorter verification limit. Timers and repeated reads do not renew these deadlines. An outage, timeout, invalid payload, older generation or empty gallery does not erase a good page. A temporary 404 with the same latest item cannot replace a fuller cached page. A first-page 204, access denial or explicit v1 clear removes saved media. Offline devices see switch changes on the next successful check or lose the card at expiry. The previous app's unscoped snapshot is ignored.

For a restart with a simulated refresh failure, set both EXPO_PUBLIC_E2E_INSTAGRAM_FEED and EXPO_PUBLIC_E2E_INSTAGRAM_OFFLINE to 1 in development. Run home-instagram-smoke.yaml with INSTAGRAM_FEED_FIXTURE and INSTAGRAM_OFFLINE set to 1. The first successful page seeds the fixture cache. Subsequent checks exercise saved content and retry.

### Publication and checks

1. Deploy the event allowlist before the app. The existing worker cron uses `INSTAGRAM_GALLERY=1`. The authenticated manual publish job uses the same mode. No credential is needed on the phone.
2. The publisher validates the connected account and reads up to three pages of 100 records within the existing request budget. It omits trial reels without public evidence. If Meta has further pages the gallery provides a full profile link. Verify the actual account count before claiming complete coverage.
3. The Worker serves `?gallery=0` through `?gallery=16` in groups of 18, newest first. It validates every public field and matches each page to the current verified generation. Older releases keep the 1 KiB latest-only JSON. Check the master switch, holdout dates, two-hour expiry, empty and failed syncs on both response forms. A successful manual clear revokes all existing gallery pages by replacing the latest generation.
4. Verify real thumbnails and both profile handoffs, Back, filters, accessibility, retry, restart and the optional follow question on iOS and Android. Check the selected design in all six languages at both sizes. Native and live checks remain pending.

### Rolling out the gallery

The Worker route must end in `instagram-latest.json*` because [Cloudflare matches the query string](https://developers.cloudflare.com/workers/configuration/routing/routes/). The handler accepts only the exact feed pathname. Verify the first gallery page with the following command after deploying the Worker and completing a successful sync. A working bare URL alone does not prove that the gallery is reachable.

```sh
node scripts/instagram/check-feed.mjs https://vedansh.app/mobile/social/instagram-latest.json gallery
```

Only an HTTP 404 on the first gallery page triggers a second check of the bare feed URL within the same timeout. A valid, fresh latest item opens with both social controls. Hide the filters while only this fallback is available. Offer retry and an explicit Instagram profile link for older posts. Retry reads the gallery route again. Once the full response arrives, keep the selected filter and show its controls again. The two-hour verification and 48-hour item limits still apply to this single item. A new gallery response replaces it automatically. Never retry the bare URL for a hidden feed, another page, a server failure, an expired or malformed response, or a network failure.

## Legacy client behaviour


Show the latest publicly shared post or reel from [@vedansh.app](https://www.instagram.com/vedansh.app/) as a compact Home card. Show it only while the item is recent and the reader has yet to open or dismiss it.

## Home placement and appearance

The current [Home screen](../../mobile/src/screens/HomeScreen.tsx#L438) renders the Today strip, the setup nudge when applicable, deity-day links and recommendations. Place the card directly after the setup nudge, or directly after the Today strip when the nudge is absent. Use the Home card palette, a small square preview, and the existing localized fonts and tap affordances. The card is one row at ordinary text sizes and grows at larger settings.

> 40dp cover · **Today's story** · Dismiss ×\
> **लक्ष्मण 14 साल क्यों नहीं सोए?**\
> **Watch on Instagram ↗** · **Watch on Facebook ↗**\
> **Follow on Instagram ↗** · **Follow on Facebook ↗**

The same item is posted on both platforms, so the heading names neither, and it shows no age beside "today's" (17 Dec 2026). Use **Today's post** for a photo or carousel. The second line is the item's topic: the publisher reads the caption and keeps its hook, the first question in the caption's own script, else its first statement that is not a date, skipping the search keyword before `|` and any line about the app. It is at most 80 characters and is shown as written, in the caption's language. If the snapshot would pass its 1,024-byte limit, the title is cut at a word, then dropped, before the cover is. A caption that yields nothing leaves the heading alone on the card.

**Watch on Facebook** opens the Vedansh page's Reels tab for a reel (`FACEBOOK_REELS_URL` in [Home watch links](../../mobile/src/social/homeWatchLinks.ts)) and the page for a post. The Facebook copy is a separate upload, so there is no matching link to open; the newest reel is first on that tab. A successful hand-off from either watch link hides the item. For **Watch on Instagram**, open the specific HTTPS permalink using the app's existing approach to [Instagram links](../../mobile/src/data/shareLinks.ts#L17). The OS can open the Instagram app or browser. The thumbnail is optional. If the cover is missing or fails to load, show the Instagram icon within the same tile. Give the link and dismiss control separate accessible names and targets.

Each Follow link uses the corresponding configured profile from [engagement prompts](../../mobile/src/data/engagementPrompts.ts). The reader follows the page inside Instagram or Facebook. Vedansh uses the existing **Already following** confirmation in the social prompt to remember each platform independently on the device. Opening a profile leaves both the media card and the confirmation state as they are. These links add zero Meta API requests.

## Switch the entire Home banner on or off

In the Cloudflare dashboard, open **Storage & Databases → KV → `vedansh-instagram-feed`** and edit the **single key** `home-social-banner-enabled`. Save the value as plain text. The switch applies to the post or reel, its dismiss control and both Follow links. Settings and the separate rating and social prompt keep their own behavior.

| Value | Result |
| --- | --- |
| `false`, missing or any value other than the exact string `true` | The Worker returns HTTP 204 even if a snapshot exists. New scheduled and manual syncs skip Meta. |
| `true` | The Worker can serve the last eligible snapshot. If it has expired, the card waits for a fresh sync. Previously opened and dismissed IDs stay hidden. |

Once provisioned, changing the key needs no deploy, workflow run, snapshot clear or app update. The Worker returns `Cache-Control: no-store` and re-reads the key at most 30 seconds after its last check, so one Worker instance costs three KV key reads per half minute instead of three per request. A sync already in progress may finish, but it cannot change the switch. Toggling it preserves the Meta cooldown.

Allow up to about a minute and a half for Cloudflare KV propagation and the Worker's 30-second reuse, then the next successful refresh. See [restore and refresh](#restore-first-refresh-in-the-background) for the local replay window.

## When the card appears

| State | Expected Home behavior |
| --- | --- |
| A newer, publicly shared post or reel is eligible | Show one card on the next successful Home refresh after the sync publishes it. |
| Several eligible items arrive between refreshes | Show the most recently published eligible item. |
| The reader opens the gallery | Keep the entry visible and remove only New. A legacy dismissal still hides that item on the device. |
| The newest item is over 48 hours old | Remove New. A verified gallery can still show the item. The single-item fallback expires. |
| Trial reel, draft, Story, or item without a valid public permalink | Skip it. A trial reel becomes eligible only when shared with everyone. |
| The current item is removed, disabled or absent from a successful snapshot | Hide it at the next refresh. A failed Meta sync publishes an empty item. |
| Offline, malformed reply or no updates | Keep an eligible saved page. Without one, leave Home unchanged. Retry on the next scheduled check or Home entry. |

## Sync and Cloudflare delivery

1. Connect the verified `@vedansh.app` account once with Meta's Instagram Login and the basic media-read permission. The [account setup notes](../../marketing/instagram/account-setup.md#12-is-it-a-professional-account---yes-creator) record a Creator account. Obtain and maintain the token outside the mobile app. Verify the account ID and read a real post and reel before enabling the feature.
2. Check for new media every 30 minutes from the feed Worker's own cron trigger. GitHub's scheduler ran a half-hourly job only every 6 to 20 hours (14 to 17 Dec 2026), longer than the app's two-hour freshness limit, so GitHub Actions is kept only for a manual sync or clear. Choose the newest publicly shared item by publish time. Validate canonical Instagram post and reel URLs. Check how the live API treats trial reels and their publish times after being shared with everyone. Use operator confirmation for reels with unverified public status until the account check establishes a reliable rule.
3. Publish a small versioned snapshot to a Cloudflare KV namespace for a dedicated read-only JSON route served by a Cloudflare Worker. A snapshot has a last-verified time and at most one item with its media ID, kind, permalink and timing. Include a vetted thumbnail URL when available and within the value limit. Keep the account token and configuration private and give the sync job access only to the feed store. Support clearing the card from the snapshot.
4. Refresh the snapshot in the app after Home renders and when the app returns to the foreground, with one in-flight request. Apply the separate live and saved verification windows above. Remember tapped and dismissed IDs locally for the display window to avoid reviving an item if the latest post is removed. App users open the link using their existing Instagram or browser session.

Cloudflare serves the public feed from the existing `vedansh.app` zone. The scheduled job updates it without a new app backend service, and the mobile feature can keep the card hidden while production credentials and route configuration are pending.

## Configure the live feed

1. In Meta for Developers, connect the public Creator account to Instagram Login with `instagram_business_basic`. Confirm that `/me?fields=user_id,username` returns the expected account and that its media collection returns the needed fields. Put the access token in the GitHub `instagram-feed` environment secret `INSTAGRAM_ACCESS_TOKEN`. The token lasts 60 days, so the publisher renews it weekly (see [Token renewal](#token-renewal)) and the secret only seeds the first run. The app does not receive the token.
2. The feed runs on Cloudflare, in the same account as the website and CDN. [wrangler.toml](../../scripts/instagram/wrangler.toml) binds [the Worker](../../scripts/instagram/feed-worker.mjs) to the KV namespace `vedansh-instagram-feed` and routes `vedansh.app/mobile/social/instagram-latest.json*` to it. The Worker rejects other pathnames before reading KV. After changing the Worker, deploy from `scripts/instagram/` with `npx wrangler@4 deploy` and re-run the probe below. The Worker reads `home-social-banner-enabled` before the calendar and `instagram-latest-v1`. The Worker serializes only validated public fields. Expect 204 when disabled or the snapshot is absent or invalid, 200 for a valid snapshot (including an empty item), and 503 on a KV read failure.
3. Create the GitHub `instagram-feed` environment and restrict it to `main`. The publisher writes KV through the Cloudflare REST API with `CLOUDFLARE_API_TOKEN`, which needs **Workers KV Storage: Edit** on the account. An environment secret of that name overrides the repository secret, so a token limited to KV can replace a broader one without a code change. Set the values below. The scheduled workflow targets roughly 30-minute intervals.

| GitHub setting | Value |
| --- | --- |
| Environment secret `INSTAGRAM_ACCESS_TOKEN` | Instagram Login token for `@vedansh.app`. Seeds the first run; replace it only if renewal has lapsed. |
| Environment secret `INSTAGRAM_TOKEN_KEY` | 32 random bytes in base64 (`openssl rand -base64 32`). Encrypts the renewed token in KV. Without it the publisher uses `INSTAGRAM_ACCESS_TOKEN` unchanged and the token expires after 60 days. |
| Secret `CLOUDFLARE_API_TOKEN` | Cloudflare API token with Workers KV Storage: Edit |
| Repository variable `CLOUDFLARE_ACCOUNT_ID` | Cloudflare account that owns the namespace |
| Environment variable `INSTAGRAM_KV_NAMESPACE_ID` | ID of the `vedansh-instagram-feed` namespace, as in wrangler.toml |
| Environment variable `INSTAGRAM_ACCOUNT_ID` | Account ID returned by Instagram Login for `@vedansh.app` |
| Environment variable `INSTAGRAM_API_VERSION` | Tested Graph API version, in `vNN.0` form |
| Environment variable `INSTAGRAM_REEL_VISIBILITY` | `verified-account-media` since the 14 Dec 2026 acceptance check below. `confirmed-only`, the code default, shows a reel only after an owner confirmation. |
| Environment variable `INSTAGRAM_PUBLIC_REELS` | Optional JSON map from numeric media ID to the confirmed first-public time in UTC ISO format. Use it for owner-confirmed reels, including promotions outside the creation window. Remove entries after they expire. |
| Repository variable `INSTAGRAM_FEED_PUBLISH_ENABLED` | One-time setup for the publisher job on `main`. Set to `true` after staging verification and leave it enabled when switching the banner off. |

### Verify the route before publishing an app update

The probe needs no credentials. From the repository root with Node 22.18 or later:

```sh
node scripts/instagram/check-feed.mjs https://vedansh.app/mobile/social/instagram-latest.json hidden
```

Use `hidden` while the switch is off, `empty` once the switch is `true` and a `clear` run has staged an empty snapshot, and `visible` after a `sync` run with an eligible public item. A 204 alone cannot distinguish a missing snapshot from a working switch, so walk hidden → empty → hidden once before the first sync. To roll back, set the switch to `false` and confirm `hidden`.

### Cloudflare usage limits

On the Workers Free plan the account gets 100,000 Worker requests and 100,000 KV key reads a day. Each Home feed check is one Worker request. If either limit is reached the route fails, and the app hides the card as soon as the request fails. Move the account to Workers Paid if Home traffic approaches the request limit.

The sync uses the same 48-hour cutoff as Home. A recent owner-confirmed reel can be looked up by ID if it was created outside the account-media window. Meta's timestamp is the media creation time. In `verified-account-media` mode a reel is public only when Meta reports `is_shared_to_feed` as `true`; an owner confirmation still overrides it. On 14 Dec 2026 the account's 22 most recent items were compared with the public Reels tab: all 10 reels on the tab reported `true`, and all 8 reels absent from it, including a logged trial, reported `false`. A trial promoted to everyone reported `true` and keeps its creation time, so it shows only for what is left of its 48 hours. Repeat this comparison if a trial reel ever appears on Home, and fall back to `confirmed-only` meanwhile. Photos and carousels continue to sync automatically in both modes.

After verifying the fixture and the live JSON response, set `EXPO_PUBLIC_INSTAGRAM_FEED_URL` to that exact HTTPS route in the intended app build or update environment. A missing URL leaves the mobile card disabled. Use the [Cloudflare KV switch](#switch-the-entire-home-banner-on-or-off) for day-to-day control. The workflow's optional `clear` mode empties the snapshot without changing the switch.

### Where the sync runs

The Worker in [feed-worker.mjs](../../scripts/instagram/feed-worker.mjs) runs the publisher on the cron trigger `*/30 * * * *` set in [wrangler.toml](../../scripts/instagram/wrangler.toml), reading and writing its KV binding directly. Account ID, API version and reel mode are `[vars]` in wrangler.toml; an owner confirmation (`INSTAGRAM_PUBLIC_REELS`) goes there too and needs a deploy. The two secrets are Worker secrets:

```sh
cd scripts/instagram
npx wrangler@4 secret put INSTAGRAM_ACCESS_TOKEN
npx wrangler@4 secret put INSTAGRAM_TOKEN_KEY
npx wrangler@4 deploy
```

Keep `INSTAGRAM_TOKEN_KEY` and `INSTAGRAM_ACCESS_TOKEN` identical in the Worker and in the GitHub `instagram-feed` environment, so a manual GitHub run can read the token the Worker renewed. The Workers runtime rejects `redirect: 'error'`, so the Worker fetches with `redirect: 'manual'`; a redirect still fails the sync. A failed sync fails the cron invocation, visible under the Worker's Logs in the Cloudflare dashboard. The GitHub settings in the table above apply only to manual runs of the [Instagram Home Feed](../../.github/workflows/instagram-feed.yml) workflow.

### Token renewal

Meta's long-lived Instagram token expires after 60 days, and renewing it returns a different token (checked on 14 Dec 2026; the earlier token keeps working until its own expiry). GitHub Actions cannot rewrite its own secrets, so the publisher keeps the newest token in the feed's KV namespace under `instagram-token-v1`, encrypted with AES-256-GCM using `INSTAGRAM_TOKEN_KEY`. The Worker never reads that key, and the KV dashboard shows only ciphertext.

- Each sync uses the stored token. When it is seven days old the publisher renews it first, one extra Meta request a week inside the same cooldown guard.
- A failed renewal keeps the current token and retries on the next run. Renewal has about seven weeks of retries before a token expires.
- Replacing `INSTAGRAM_ACCESS_TOKEN` in GitHub takes over from the stored token on the next run. Do this only if the sync starts failing with an Instagram authorization error.
- Changing or losing `INSTAGRAM_TOKEN_KEY` makes the stored token unreadable; the publisher then starts again from `INSTAGRAM_ACCESS_TOKEN`.
- Meta accepts the token for renewal only as a query parameter. The publisher never logs that URL.

### Meta request budget

Home reads Cloudflare. A routine 30-minute sync makes two Meta requests, one to confirm the account and one to read its media. Pagination and owner-confirmed lookups share a maximum of five Meta requests per run. The job reserves a 25-minute interval in KV before calling Meta, including when manually rerun. If Meta returns rate-limit errors or usage at 80% or higher, the job pauses Meta calls for at least one hour and respects a longer Meta retry hint. The cooldown persists across runs. On a Meta read failure or newly detected rate limit, publish an empty item. Keep the failure visible to operators. A repeat run inside an existing reservation skips the API and leaves KV unchanged. A successful read can repopulate the card on the next eligible run. If KV cannot accept the clear, the prior snapshot can remain until its two-hour verification deadline. The Worker reads the switch, the optional experiment calendar and the public snapshot. [Meta rate-limit headers](https://developers.facebook.com/docs/graph-api/overview/rate-limiting)

## Measure the banner

The [report and comparison guide](../../backend/docs/metrics/events.md#home-social-banner) describes anonymous button exposure, taps, successful and failed link handoffs, and dismissals. Deploy the updated event allowlist first. Keep the native layout and links unchanged. Run the report against a read-only metrics database. It never counts a tap as a follow.

The optional experiment calendar suppresses delivery on randomly selected control days while the publisher keeps the snapshot current. The single backend switch remains authoritative. Generate a plan only for a future approved run and use the same reporting time zone as Insights. Without a plan and aggregate new follow counts, follower estimates stay pending.

## Before enabling the card

- Verify a normal photo, carousel and reel from the connected account. Check trial-only and shared-with-everyone behavior, content removal, an absent thumbnail and sync failure. Verify the actual Cloudflare route, freshness and empty-state behavior before enabling the app.
- Cover the Home entry on iOS and Android, the post and both social profile app/browser handoffs, cold restart, foreground refresh, dismiss, offline restart, feed expiry and missing metadata. Verify supported languages, Standard and Large reading sizes, compact widths, enlarged system text, and screen-reader labels.
- Test URL validation, age boundaries, state persistence, repeated syncs, competing requests and startup impact. Update the matching design and integration documentation with the implementation.

### Verification commands

- Publisher, Worker and probe contract: `node --test scripts/instagram/*.test.mjs` from the repository root with current Node 22 or later.
- Mobile interaction, lifecycle and persistence: `npx jest --config jest.config.js --runInBand src/components/__tests__/HomeInstagramUpdate.test.tsx` from `mobile/`.
- Native fixture: from `mobile/`, start the isolated development Metro process with `EXPO_PUBLIC_E2E_INSTAGRAM_FEED=1`. Run `maestro test -e INSTAGRAM_FEED_FIXTURE=1 -e METRO_PORT=8084 .maestro/home-instagram-smoke.yaml` against the device attached to that process. The fixture uses its own storage keys and is available only in a development bundle. Use a real test post for the external app/browser handoff, cover download, and visual checks.

Sources: [Meta Instagram Login](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-instagram-login), [Meta media reference](https://developers.facebook.com/documentation/instagram-platform/reference/instagram-media), [Meta trial reels](https://about.fb.com/news/2024/12/trial-reels-try-content-non-followers-first-see-what-perfoms-best/), [Cloudflare Workers KV](https://developers.cloudflare.com/kv/), [GitHub Actions scheduling](https://docs.github.com/en/actions/how-tos/troubleshoot-workflows).
