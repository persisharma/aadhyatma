# A new Instagram post or reel on Home

Show the latest publicly shared post or reel from [@vedansh.app](https://www.instagram.com/vedansh.app/) as a compact Home card. Show it only while the item is recent and the reader has yet to open or dismiss it.

## Home placement and appearance

The current [Home screen](../../mobile/src/screens/HomeScreen.tsx#L438) renders the Today strip, the setup nudge when applicable, deity-day links and recommendations. Place the card directly after the setup nudge, or directly after the Today strip when the nudge is absent. Use the Home card palette, a small square preview, and the existing localized fonts and tap affordances. The card is one row at ordinary text sizes and grows at larger settings.

> **New on Instagram** · Dismiss ×\
> 40dp cover · **Watch reel ↗** · 2h ago\
> **Follow on Instagram ↗** · **Follow on Facebook ↗**

Use **View post** for a photo or carousel. Open the specific HTTPS permalink using the app's existing approach to [Instagram links](../../mobile/src/data/shareLinks.ts#L17). The OS can open the Instagram app or browser. The thumbnail is optional. If the cover is missing or fails to load, show the Instagram icon within the same tile. Give the link and dismiss control separate accessible names and targets.

Each Follow link uses the corresponding configured profile from [engagement prompts](../../mobile/src/data/engagementPrompts.ts). The reader follows the page inside Instagram or Facebook. Vedansh uses the existing **Already following** confirmation in the social prompt to remember each platform independently on the device. Opening a profile leaves both the media card and the confirmation state as they are. These links add zero Meta API requests.

## Switch the entire Home banner on or off

In the feed's CloudFront KeyValueStore, edit the **single key** `home-social-banner-enabled`. Save the value as plain text. The switch applies to the post or reel, its dismiss control and both Follow links. Settings and the separate rating and social prompt keep their own behavior.

| Value | Result |
| --- | --- |
| `false`, missing or any value other than the exact string `true` | CloudFront returns HTTP 204 even if a snapshot exists. New scheduled and manual syncs skip Meta. |
| `true` | CloudFront can serve the last eligible snapshot. If it has expired, the card waits for a fresh sync. Previously opened and dismissed IDs stay hidden. |

Once provisioned, changing the key needs no deploy, workflow run, snapshot clear or app update. The function checks the key on every feed request and returns `Cache-Control: no-store`. A sync already in progress may finish, but it cannot change the switch. Toggling it preserves the Meta cooldown.

Allow time for CloudFront propagation and the next Home refresh. A 204 clears the phone's cached snapshot. Home waits for the initial response before displaying a saved card. On failure or offline, the last successful display check expires after five minutes, including across restarts. A focused screen starts the next request eight seconds before expiry to allow for network latency. The two-hour publisher verification limit and 48-hour item limit still apply independently.

## When the card appears

| State | Expected Home behavior |
| --- | --- |
| A newer, publicly shared post or reel is eligible | Show one card on the next successful Home refresh after the sync publishes it. |
| Several eligible items arrive between refreshes | Show the most recently published eligible item. |
| The reader opens the link successfully or dismisses the card | Hide that item on the device across restarts. A failed link handoff keeps the card available. A different eligible item can appear. |
| The newest item is over 48 hours old | Hide the card. The 48-hour window uses when it became publicly available, where verified. |
| Trial reel, draft, Story, or item without a valid public permalink | Skip it. A trial reel becomes eligible only when shared with everyone. |
| The current item is removed, disabled or absent from a successful snapshot | Hide it at the next refresh. A failed sync keeps the last verified state only until its freshness deadline. |
| Offline, malformed response, or missing snapshot | Use a still-valid local snapshot only within five minutes of the last successful display check. Otherwise the card takes up no space. |

## Sync and CloudFront delivery

1. Connect the verified `@vedansh.app` account once with Meta's Instagram Login and the basic media-read permission. The [account setup notes](../../marketing/instagram/account-setup.md#12-is-it-a-professional-account---yes-creator) record a Creator account. Obtain and maintain the token outside the mobile app. Verify the account ID and read a real post and reel before enabling the feature.
2. Use a scheduled GitHub Actions job to check for new media about every 30 minutes. This is a target cadence and scheduled runs can be delayed. Choose the newest publicly shared item by publish time. Validate canonical Instagram post and reel URLs. Check how the live API treats trial reels and their publish times after being shared with everyone. Use operator confirmation for reels with unverified public status until the account check establishes a reliable rule.
3. Publish a small versioned snapshot to CloudFront KeyValueStore for a dedicated read-only JSON route served by a CloudFront Function. A snapshot has a last-verified time and at most one item with its media ID, kind, permalink and timing. Include a vetted thumbnail URL when available and within the value limit. Keep the account token and configuration private and give the sync job access only to the feed store. Support clearing the card from the snapshot.
4. Refresh the snapshot in the app after Home renders and when the app returns to the foreground, with a cache interval and one in-flight request. Set a two-hour limit on displaying the last verified snapshot after sync failures and enforce the 48-hour item expiry separately. Remember tapped and dismissed IDs locally for the display window to avoid reviving an item if the latest post is removed. App users open the link using their existing Instagram or browser session.

CloudFront serves the public feed. The scheduled job updates it without a new app backend service, and the mobile feature can keep the card hidden while production credentials and route configuration are pending.

## Provision the feed for the first time

Use [feed-stack.yaml](../../scripts/instagram/feed-stack.yaml) for a **new** feed store. If the route and publisher role already exist, verify them before considering a second stack. The template creates no API tokens and does not turn on publication. CloudFront usage can incur AWS charges.

1. Protect the [instagram-feed environment](https://github.com/persisharma/aadhyatma/settings/environments) with a selected deployment branch rule for `main` only, without tag rules. Check this before granting the publisher role. Leave the repository variable `INSTAGRAM_FEED_PUBLISH_ENABLED` unset during staging. Confirm no existing production job is publishing to the target store.
2. In AWS CloudFormation in us-east-1, upload the template as stack `vedansh-instagram`. Reuse the GitHub OIDC provider if it exists and supports the audience `sts.amazonaws.com`. Choose create only if missing. A created provider is retained on stack deletion. Choose the [GitHub OIDC subject format](https://docs.github.com/en/actions/reference/security/oidc) actually used by the repository. The role trusts only this environment and can describe the dedicated store and read or write its keys. No AWS access keys are required.
3. Choose **dedicated** for a new CloudFront domain. The default behavior handles every request at the edge and returns 404 on other paths. The required placeholder origin has no application behind it. Choose **existing** to skip creating a distribution. In that case associate the published FunctionArn only with a dedicated viewer-request behavior for `/mobile/social/instagram-latest.json`, HTTPS only, GET and HEAD, caching disabled. Never attach this function to an existing default behavior or replace an existing association. Review the change set and IAM permissions before creating the stack.
4. Save StoreArn and RoleArn to the matching GitHub environment variables below. For an existing distribution use its HTTPS domain plus the exact path instead of the FeedUrl output. Use Node 22.18+ or 24 from the repository root for the checks below.

### Verify before publishing an app update

Set `FEED_URL` locally to the public FeedUrl, with no query string. Run `node scripts/instagram/check-feed.mjs "$FEED_URL" hidden`. For a **new, unused store only**, run [Instagram Home Feed](https://github.com/persisharma/aadhyatma/actions/workflows/instagram-feed.yml) on main in `clear` mode to stage a valid empty snapshot. This overwrites the snapshot. Set `home-social-banner-enabled` to `true`, check `empty` in place of `hidden`, then set it to `false` and check `hidden` again. Allow for propagation. A 204 alone cannot distinguish a missing snapshot from a working switch.

Complete the account checks below. Leave reel mode at `confirmed-only` until verified. After staging, enable the repository variable and switch, run `sync` on main, and check `visible` with an eligible real post or confirmed public reel. Check the account and link manually. If the endpoint returns 200 with no item, check the public time and reel confirmation before troubleshooting the app. Respect the cooldown. On failure turn the switch off and verify `hidden`.

Only after verification, set [Expo production](https://expo.dev/accounts/prashant.sharma/projects/vedansh/environment-variables) `EXPO_PUBLIC_INSTAGRAM_FEED_URL` to the public HTTPS feed route. Confirm the variable name appears in the intended OTA export and verify Home on the target runtime. Account credentials never belong in Expo. To roll back, set the CloudFront switch to `false` and verify `hidden`. Disable the publisher variable as well if retiring the feed.

## Configure the live feed

1. In Meta for Developers, connect the public Creator account to Instagram Login with `instagram_business_basic`. Confirm that `/me?fields=user_id,username` returns the expected account and that its media collection returns the needed fields. Put the access token in the GitHub `instagram-feed` environment secret `INSTAGRAM_ACCESS_TOKEN`. Record its expiry and rotate the secret before expiry. The app does not receive the token.
2. Create a dedicated CloudFront KeyValueStore and associate it with [the CloudFront Function](../../scripts/instagram/cloudfront-function.js) using JavaScript runtime 2.0. Publish the function, then associate it with a viewer-request behavior for `/mobile/social/instagram-latest.json` on the intended distribution. Configure the behavior for HTTPS GET/HEAD. The function reads `home-social-banner-enabled` before `instagram-latest-v1`. Expect 204 when disabled or empty, 200 when enabled with a snapshot and 503 on store failure. With a staged snapshot, verify off → on → off at the distribution URL before rollout.
3. Configure a GitHub OIDC role trusted by the `persisharma/aadhyatma` repository's `instagram-feed` environment. Restrict that environment to `main`. Give the role `cloudfront-keyvaluestore:DescribeKeyValueStore`, `cloudfront-keyvaluestore:GetKey`, and `cloudfront-keyvaluestore:PutKey` on the dedicated store. Set the environment variables below. The scheduled workflow targets roughly 30-minute intervals.

| GitHub setting | Value |
| --- | --- |
| Environment variable `INSTAGRAM_KVS_ARN` | Dedicated CloudFront KeyValueStore ARN |
| Environment variable `INSTAGRAM_KVS_ROLE_ARN` | Role used by the workflow through OIDC |
| Environment variable `INSTAGRAM_ACCOUNT_ID` | Account ID returned by Instagram Login for `@vedansh.app` |
| Environment variable `INSTAGRAM_API_VERSION` | Tested Graph API version, in `vNN.0` form |
| Environment variable `INSTAGRAM_REEL_VISIBILITY` | `confirmed-only` by default. Change to `verified-account-media` only after the live acceptance check below. |
| Environment variable `INSTAGRAM_PUBLIC_REELS` | Optional JSON map from numeric media ID to the confirmed first-public time in UTC ISO format. Use it for owner-confirmed reels, including promotions outside the creation window. Remove entries after they expire. |
| Repository variable `INSTAGRAM_FEED_PUBLISH_ENABLED` | One-time setup for the publisher job on `main`. Set to `true` after staging verification and leave it enabled when switching the banner off. |

The sync uses the same 48-hour cutoff as Home. A recent owner-confirmed reel can be looked up by ID if it was created outside the account-media window. Meta's timestamp is the media creation time. Switch to `verified-account-media` only if a normal reel appears, an unpublished trial stays out, and a promoted trial's timing is handled correctly. If the API cannot make that distinction, keep `confirmed-only` and confirm each public reel. Photos and carousels continue to sync automatically in both modes.

After verifying the fixture and the live JSON response, set `EXPO_PUBLIC_INSTAGRAM_FEED_URL` to that exact HTTPS route in the intended app build or update environment. A missing URL leaves the mobile card disabled. Use the [CloudFront switch](#switch-the-entire-home-banner-on-or-off) for day-to-day control. The workflow's optional `clear` mode empties the snapshot without changing the switch.

### Meta request budget

Home reads CloudFront. A routine 30-minute sync makes two Meta requests, one to confirm the account and one to read its media. Pagination and owner-confirmed lookups share a maximum of five Meta requests per run. The job reserves a 25-minute interval in KeyValueStore before calling Meta, including when manually rerun. If Meta returns rate-limit errors or usage at 80% or higher, the job pauses Meta calls for at least one hour and respects a longer Meta retry hint. The cooldown persists across runs. A failed or deferred sync leaves the last verified snapshot in place, subject to the app's two-hour freshness limit. The viewer-request function reads the switch, the optional experiment calendar and the public snapshot. [Meta rate-limit headers](https://developers.facebook.com/docs/graph-api/overview/rate-limiting)

## Measure the banner

The [report and comparison guide](../../backend/docs/metrics/events.md#home-social-banner) describes anonymous button exposure, taps, successful and failed link handoffs, and dismissals. Deploy the updated event allowlist first. Keep the native layout and links unchanged. Run the report against a read-only metrics database. It never counts a tap as a follow.

The optional experiment calendar suppresses delivery on randomly selected control days while the publisher keeps the snapshot current. The single backend switch remains authoritative. Generate a plan only for a future approved run and use the same reporting time zone as Insights. Without a plan and aggregate new follow counts, follower estimates stay pending.

## Before enabling the card

- Verify a normal photo, carousel and reel from the connected account. Check trial-only and shared-with-everyone behavior, content removal, an absent thumbnail and sync failure. Verify the actual CloudFront route, freshness and empty-state behavior before enabling the app.
- Cover the Home entry on iOS and Android, the post and both social profile app/browser handoffs, cold restart, foreground refresh, dismiss, cache expiry and missing metadata. Verify supported languages, Standard and Large reading sizes, compact widths, enlarged system text, and screen-reader labels.
- Test URL validation, age boundaries, state persistence, repeated syncs, competing requests and startup impact. Update the matching design and integration documentation with the implementation.

### Verification commands

- Publisher and function contract: `node --test scripts/instagram/*.test.mjs` from the repository root with current Node 22 or later.
- Mobile interaction, lifecycle and persistence: `npx jest --config jest.config.js --runInBand src/components/__tests__/HomeInstagramUpdate.test.tsx` from `mobile/`.
- Native fixture: from `mobile/`, start the isolated development Metro process with `EXPO_PUBLIC_E2E_INSTAGRAM_FEED=1`. Run `maestro test -e INSTAGRAM_FEED_FIXTURE=1 -e METRO_PORT=8084 .maestro/home-instagram-smoke.yaml` against the device attached to that process. The fixture uses its own storage keys and is available only in a development bundle. Use a real test post for the external app/browser handoff, cover download, and visual checks.

Sources: [Meta Instagram Login](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-instagram-login), [Meta media reference](https://developers.facebook.com/documentation/instagram-platform/reference/instagram-media), [Meta trial reels](https://about.fb.com/news/2024/12/trial-reels-try-content-non-followers-first-see-what-perfoms-best/), [AWS CloudFront KeyValueStore](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/kvs-with-functions.html), [GitHub Actions scheduling](https://docs.github.com/en/actions/how-tos/troubleshoot-workflows).
