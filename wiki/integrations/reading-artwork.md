---
title: Reading artwork on R2
type: integration
sources: [mobile/src/data/devotionalScenes.ts, mobile/src/data/devotionalShareArt.ts, mobile/assets/garud-puran/index.ts, scripts/verify-artwork-corrections.mjs, mobile/src/data/__tests__/artworkDelivery.jest.test.ts, mobile/src/screens/DailyBhaktiScreen.tsx, mobile/src/data/backgroundAsset.ts, mobile/src/data/backgroundAssetManifest.json, mobile/src/data/readerIllustrationAsset.ts, mobile/src/data/readerIllustrationManifest.json, mobile/src/data/readerIllustrationAliases.json, mobile/src/data/artworkAsset.ts, mobile/src/data/assetManifest.ts, mobile/src/data/backgrounds.ts, mobile/src/data/kathaBackgrounds.ts, mobile/src/utils/backgroundAssetCache.ts, mobile/src/components/CachedArtwork.tsx, mobile/src/components/BackgroundArtwork.tsx, mobile/src/components/BackgroundLayer.tsx, mobile/src/components/ReadingArtwork.tsx, mobile/src/components/ReadingBanner.tsx, mobile/src/components/readingBannerFrames.json, mobile/src/components/ProseReadingCard.tsx, mobile/src/components/ProseParagraph.tsx, scripts/prepare-reading-backgrounds.mjs, scripts/prepare-reader-illustrations.mjs, scripts/upload-r2-assets.mjs, docs/content-parity/reader-illustrations-art-style.md, docs/content-parity/reader-illustration-style3-prompt.md]
last_verified_date: 2026-12-13
confidence: high
status: current
---

## Summary

Fifty-four reading assets (43 original paintings, two approved Option 2 assets and the nine Garud
Puran paintings added 16 Oct) are published to R2 under content-hashed keys. The five reviewed
14 Oct corrections (four backgrounds plus the Karni Mata banner) were bundled overrides until
16 Oct; they now replace the source files in their own slots and ship from R2 under new hashes,
so stale downloads of the old art are never reused. `scripts/verify-artwork-corrections.mjs`
checks them; `artworkDelivery.jest.test.ts` fails if any reading artwork is `require()`d again. The app bundles only the 3,102-byte neutral paper from this set. Prose, navigation and controls
render immediately; artwork resolves independently after interactions.

Reader illustrations are now a separate local asset category with their own typed descriptors,
manifest and configured R2 prefix `reader-illustrations`. They provide standalone 2:1 context
above text; backgrounds remain reading surfaces. Both use the shared deferred loader/cache.
The user accepted the detailed Style 3 set on 11 October, requested gadas in the ocean-crossing
and Rama–Hanuman scenes, then authorized integration while retaining current backgrounds.
All 43 unique 960×480 paintings cover 44 aliases. Complete canvases use `contain` in compact
2:1 frames. The gallery, selected hashes, exact variants, approval and R2 verification are under
`docs/evaluations/reading-visuals-2026-10-11/style3-full-set/`.
All 43 illustrations are published and active, including the two checked gada corrections.
Public HTTPS responses match approved SHA-256 bytes for every object. Background
source/manifest and shared cache hashes remain unchanged. Files total 4.45 MiB (61–132 KiB).
Production iOS/Android exports contain none of the new banners; the paper fallback is 3,102 B.
Initial native QA showed working fallback/text/navigation during an R2 TLS -1200 failure.
The October 11 follow-up resolved missing corporate CA trust in an isolated simulator, with
default TLS validation intact. Real native downloads verify one successful transfer per missing
hash, zero on revisit/restart and cached offline reuse. Four downloaded files match approved
bytes and retain hash/mtime/inode across restart. Earlier controlled fixtures also verify all
43 cached paintings across restart. See `r2-loading-followup/review.md`; physical-device and
frame-time performance remain unverified.
Detail density is independent of rendering style; earlier simplified comparisons are historical.

The reusable approved rendering and banner-generation prompt is saved in
[`reader-illustration-style3-prompt.md`](../../docs/content-parity/reader-illustration-style3-prompt.md).
It includes an approved reference/hash, fill-in scene brief, complete 2:1 composition,
scene-specific Hanuman gada corrections and export/approval checks. A personal ImageGen
template, `$artifact-template-vedansh-style-3-reader-banner`, retains the original approved
PNG and the same guide for reuse outside this checkout. The style can be reused in other
formats; actual kids-story layout and source gates still follow their own contracts.

## Daily Bhakti card artwork (PR #508 follow-up)

`mobile/src/data/devotionalShareArt.ts` and `mobile/assets/devotional-share/manifest.json`
describe a separate bounded source set. Nine original full deity masters retain their composition and resolution; neutral prayer retains
its existing bytes. The original nine use smaller delivery encodings as of 22 Oct. Eighteen new complete 1080×1456 portrait masters cover all 330
previously neutral verses among the 1,014 added candidates. The initial landscape-header
implementation was rejected by the user for looking pasted onto the card.

Each replacement uses the original Ganesha layout as the full-card reference, repainted for
the subject with its own brand plaque, scene-to-paper transition, gold frame and scenic
footer. `DevotionalHero`, reading bands and footer slice the same subject master.
`manifest.subjects` records shipped/generated hashes, exact prompt keys and matching body
identity; `devotionalFrameSpec` keeps the contiguous reading coordinates.
The eighteen compressed sources total 4,288,786 bytes; the complete source set is
8,953,360 bytes (8.54MiB), reduced from 22,567,642 bytes (21.52MiB), under the 9MiB delivery ceiling.
The nine original portraits use WebP q94/m6/sharp YUV at 1080×1456, each under 600KiB.
Their lossless authoring versions remain pinned by Git revision/path/hash in `authoringMaster`;
zero protected-pixel changes describes those composites, not delivery pixels.
`optimize-devotional-share.mjs` reads the pinned lossless masters to avoid generation loss.
The eighteen new masters and neutral prayer are unchanged. Compression review and
verification are recorded separately in `docs/evaluations/daily-bhakti-compression/`. All 28 paintings ship from
the separate `devotional-share` R2 category through `devotionalShareManifest.json` and the
shared persistent cache. None are bundled. The publisher includes original and new subjects;
`--verify --cdn` checks every public SHA-256. Text remains usable on paper during first fetch
or failure; captures refuse missing/undecoded masters. General prayers and unknown sources
retain the neutral prayer mapping. Reader illustration CDN manifests remain separate.
Tests pin all 1,014 mappings and all four scripts; current native evidence is in
`docs/evaluations/daily-bhakti-full-masters/README.md`. The previous
`daily-bhakti-art-508` evaluation documents the superseded rectangular treatment.

## Details

1. The four asset indexes (`backgrounds`, `chalisa`, `gita`, `shiva-strotam`) export
   `RemoteBackground` descriptors instead of static image handles. Original WebP files remain
   in the repository as publishing sources. Existing semantic verse/deity/shrine mappings remain.
2. `backgroundAsset.ts` resolves a descriptor through `backgroundAssetManifest.json` and the
   shared `assetBaseUrl()`: `https://cdn.vedansh.app/reading-backgrounds/<hash>.webp` by default.
   Missing/invalid environment overrides retain the production base, including OTA bundles.
   The Option 2 paper descriptor skips remote resolution: its identical artwork is already
   bundled as the fallback, so neutral surfaces need no duplicate disk lookup or R2 download.
3. `CachedArtwork` paints bundled paper (or the supplied existing manuscript icon in prose plates), waits for navigation focus and
   `InteractionManager`, then subscribes to the cache. It leaves the remote layer transparent
   until native `onLoad`. Decode errors evict damaged cached files; stale cache/native callbacks
   cannot replace a newer image. Decorative artwork is hidden from accessibility and touch.
   `BackgroundArtwork` is the background-only wrapper. Reader banners use the same loader
   directly with either legacy art or the distinct `reader-illustration` descriptor.
4. `backgroundAssetCache.ts` uses existing `expo-file-system/legacy` async APIs, including cache
   hits. Deduplicated disk lookups precede the network queue, so cached paintings do not wait
   behind unrelated slow downloads. Only misses enter the bounded queue and recheck disk before
   fetching. Lookup cancellation suppresses queued work and callbacks. Downloads deduplicate
   by content hash and extension, including across CDN URLs, with
   concurrency two. The transfer itself is `utils/resumableDownload.ts` (shared with
   `assetCache`): an attempt is abandoned when **no byte arrives for eight seconds**
   (`BACKGROUND_DOWNLOAD_STALL_MS`), not after eight seconds in total, and holds a slot for at
   most two minutes (`BACKGROUND_DOWNLOAD_MAX_MS`). On Android an interrupted attempt keeps its
   bytes in memory-tracked scratch and the next request sends `Range`; iOS restarts.
   Files live under Documents `reading-backgrounds/`; unique `.part` files are promoted only
   after a successful, nonempty download of the expected length. Releasing the last subscriber
   cancels queued/native work, but a download that has already completed is still promoted.
   Completed valid files have no expiry, network revalidation or automatic eviction. A fresh
   app process reads the same file asynchronously; changing the CDN host does not invalidate it.
   Changed artwork receives a new manifest hash and downloads once under its new filename.
   Explicitly deleted app artwork/storage or uninstall removes local files and permits a new fetch.
5. Readers share the `ReadingArtwork` painting/divider; verse readers keep their semantic
   background plate, while prose uses the approved Option 2 paper and adds the continuous `ProseReadingCard` folio and `kathaBackgrounds.ts`. Seven canonical
   verse layouts cover 21 reader screens, keeping their existing semantic verse/source mappings.
   Daan landing/journey, Pitru education and Vidhi preparation/first conduct step
   share this treatment. Vidhi chooses from declared deities; personal-tithi guides are neutral.
   Later conduct steps use the divider alone. `ReadingBanner` reserves a 2:1 rectangle, up to
   360pt wide and 180pt tall, centred on wider cards. Prose sections and Theerth share it.
   Following the October 11 reading-space correction, paged readers mount the illustration
   only on the first verse of each reading/chapter/theme; later cards retain the paper and
   divider without an image frame, placeholder or asset subscription. The 21 verse-reader
   screens pass their actual verse index (after chapter transition offsets), and
   KathaSectionPage gates both Vrat Katha and Pitru introduction artwork to section zero.
   Direct links to later verses/sections remain text-first. Single continuous prose and
   standalone detail/guide screens keep their one opening image. Daily Bhakti now uses its
   separate offline Design 2 frame, described below; it does not fetch a reader banner.
   **Gotcha — a banner never replaces the background.** The 10 Oct rollout had swapped the seven
   verse layouts, Daan Punya and the Daily Bhakti card from their semantic plate to the neutral
   paper; once banners were gated, later verses and the daily card showed no thematic art.
   Restored 14 Oct: verse pages use `BackgroundLayer source={bg}` (`getReaderBackground`) on
   every card. Daily Bhakti subsequently moved to its own offline frame; Daan
   Punya uses `getDaanBackground()`. Neutral paper is only the offline fallback and the surface
   for screens that never had a plate (prose folios, Pitru, Vidhi, Daan journey/Katha, Garud Puran).
   `readerArtworkPlacement.test.tsx` pins this per layout.
   Daily Bhakti’s separate offline frame now serves its screen and single-image share together.
   Approved dedicated illustrations replace the rejected focal crops for all mapped reading
   slots. The legacy crop registry remains only for unmapped art. Manifest dimensions determine geometry before fetching;
   no network dimension probe, layout callback or native decode changes the frame size.
   The Option 2 paper needs no gradient overlay. Text height is unrestricted;
   scripture, sources, read-aloud, share scopes and onward actions are unchanged.
6. `ProseParagraph` protects iOS RN 0.81 Fabric final-line drawing: it captures the natural
   height once and adds one point of minimum height, with source/font/window changes resetting
   measurement and old events ignored. It preserves the source and line spacing; Android has
   no extra measurement callback. It is used by prose paragraphs and Daan/Pitru subtitles,
   teaching and source text, plus verse meanings/commentary. Native Kannada captures demonstrate
   the resolved prose clipping.
7. `readerIllustrationAliases.json` maps 44 existing semantic slots to 43 illustration IDs
   (both Vishnu versions share one). `ReadingBanner` adopts an illustration only when its
   own published manifest contains that ID, always showing the whole canvas with `contain`.
   Background layers retain their original descriptor. Unknown/unpublished illustration
   requests return null; aliases preserve existing reader art until replacement approval.
   `prepare-reader-illustrations.mjs` requires exact full-SHA visual approvals and complete
   2:1 WebPs. It accepts the original `krishna-storybook-v1` and selected
   `krishna-storybook-detail-v2` approval styles. Default staging writes only an ignored candidate manifest; `--upload` publishes
   every object before updating the app manifest. Existing cached files remain in the same
   persistent hash store, with one shared two-download queue and no added bitmap in the bundle.

8. Offscreen share captures use `ArtworkCaptureContext` to wait for native painting of every
   background layer, including a Story frame and its inner card. Download/decode failure uses
   the painted bundled fallback. Already-painted success/failure carries across pages sharing
   the same source, avoiding a repeated offline wait. A ten-second upper bound protects against
   missing native callbacks. Ordinary readers never wait on this capture-only barrier. Required
   kids-story scene artwork retains its separate readiness/error contract.

Publish/verify from the repository root:

```sh
node scripts/prepare-reading-backgrounds.mjs --verify
node scripts/prepare-reading-backgrounds.mjs --upload
# Alternative to R2 API keys: an existing authorized Wrangler OAuth login.
node scripts/prepare-reading-backgrounds.mjs --upload --wrangler
# Separate approved illustration category:
node scripts/prepare-reader-illustrations.mjs --verify
node scripts/prepare-reader-illustrations.mjs  # stages only; leaves app manifest unchanged
# After visual approval: --upload, optionally --wrangler
```

Without `--upload`, the publisher performs a dry run. The preparation wrapper records width/height
using Expo's installed build-time image reader. `--verify` compares all source hashes and dimensions
with the committed manifest. Staging is rebuilt under ignored `scripts/.cache/reading-backgrounds`.
The existing uploader accepts R2 account/access-key/secret variables or the explicit Wrangler flag;
no credentials are committed. Publish objects before distributing a manifest that references them.

## Automatic post-merge publication

`.github/workflows/r2-upload.yml` runs a credential-free source/manifest dry run
on PRs and publishes on relevant `main` pushes (including merges), with a manual
collection/mode selector for catch-up and retries. It replaces the festival-only
branch-push publisher. `scripts/r2-collections.json` bounds ten current runtime
manifests and their source folders; `publish-r2-assets.mjs` validates all selected
sources before uploading only matching immutable keys. Existing objects skip PUT,
then every public CDN object is GET-checked for full SHA-256 and content type.
The legacy uploader and automatic path share `scripts/r2-client.mjs`.

Missing `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID` or `R2_SECRET_ACCESS_KEY` produces a clear
successful skip. Once supplied, a manual `main` run or the next relevant merge
starts publication; saving a secret alone is not a trigger. `R2_BUCKET` defaults
to `vedansh`; `cdn.vedansh.app` must serve that bucket. Configured auth/CDN failures
fail the run and retain evidence. No manifests, activation flags or releases are
written by the workflow. Unreferenced drafts and pending activation stay gated.
Live publication remains unverified until secrets are configured.
See [the setup and publication contract](../../docs/engineering/r2-auto-upload.md).

## Dependencies

- [[overview]], [[readers]], [[share]]
- Existing Expo FileSystem native module; no new native dependency or runtime change.
- `docs/evaluations/reading-visuals-2026-10-09/` — source inventory and scoped native/R2 evidence.
- `docs/evaluations/reading-visuals-2026-10-10/` — expanded coverage, image-size correction,
  fresh 45-object public hash verification and final platform bundle membership.

## Gotchas

- **The download limit is a stall limit, not a duration (11 Nov 2026).** The original eight-second
  total made every plate over ~240 KB unreachable at 30 KB/s and re-spent the reader's data on
  each visit (`scripts/perf-report.mts` models it per artwork set). Do not reintroduce a total
  shorter than `BACKGROUND_DOWNLOAD_MAX_MS`.
- **A resumed file is trusted only after it is checked.** The legacy Android downloader appends
  whatever a ranged request returns, so a server (or a Worker in front of the bucket) that
  ignores `Range` would append the whole file to the partial. `resumableDownload` requires the
  resumed response to report the original total, to be HTTP 206, and the finished file to be
  exactly that length; any failure discards the bytes. A failure that shows `Range` being
  ignored (different total, a whole 2xx body, wrong final length) also disables resuming for the
  session; an error status (5xx, 429, 404) does not — one flaky answer must not cost every later
  download its kept bytes.
  Whether `cdn.vedansh.app` honours `Range` could not be probed from the build sandbox — the code
  is correct either way, but the resume saving only exists if it does.
- **Resume state is memory-only by design.** A `.part` left by a killed process is swept before
  the first download of the next process and is never treated as progress.

- A download failure leaves the local illustration visible; revisit/refocus retries. The fallback
  is neutral and must not be labelled as a specific shrine or different deity.
- The download-once contract covers completed, valid artwork. Interrupted downloads retry;
  native decode failures evict damaged files for recovery. No successful file expires with time.
- The user selected Option 2 on October 9. Its paper and separate Vishnu/Narayana painting are
  adopted and published; other generated full-screen proposals remain evaluation images only.
- The user rejected both natural-height portraits (excess scrolling) and then the focal-crop
  proposal (clipped paintings) on October 10. The target remains compact 2:1 banners, but new
  artwork must be composed for that canvas and show complete meaningful subjects. The user
  then specified the Krishna kids-story rendering and a separate Reader illustrations category.
  All 43 detailed Style 3 paintings are accepted and integrated after the two requested gada
  corrections. Framing/anatomy repairs and exact selected hashes remain in the full-set review.
  Always publish future approved art before updating hashes/mappings. Existing background
  cache keys and storage are unchanged; new banner content uses its own hashes. Native captures 12–22 show an earlier layout;
  scoped current native framing also has genuine native R2 download/reuse verification;
  the full reader matrix and physical performance remain pending.
- Pitru overview/education roots need the theme parchment base beneath the shared texture;
  otherwise an uncovered root can render white. The Oct 10 native capture verifies the fix.
- Current native captures cover English Standard and Hindi Standard/Large Katha, compact
  section 2, and Hindi Large Daan/Pitru introduction/story with prose/teaching/source endpoints.
  Follow-up covers Gujarati Standard/Large opening and Large endpoint, Kannada Standard full
  endpoint and Large opening/prose, plus Daan Kannada Large teaching/source. The full Kannada
  Large endpoint and remaining language/family combinations still require native review.
  Native accessibility targeting establishes reachability; physical drag/swipe input remains
  inconclusive. The Pitru introduction's duplicate bottom safe-area inset has been removed.
- Explicit `width`/`height: '100%'` on native Images override the fallback's intrinsic dimensions,
  preventing a small plate from zooming into a corner of its 1024px painting.
- Hard process termination can leave `.part` files. They are never cache hits, and retries remove
  their matching temporary path before downloading; there is no general orphan/old-hash sweep.
- HTTP/hash publication proof, native cached-file decoding, native successful CDN download and
  physical-device performance are separate checks. The October QA simulator recorded
  `NSURLErrorDomain -1200`; the October 11 follow-up reproduces this outside Expo using the
  same URLSession diagnostic on Mac and iOS. Both receive the corporate inspection chain
  `cdn.vedansh.app → ca.gokwik.goskope.com → *.fra2.goskope.com`; Mac accepts it and iOS
  reports `NSOSStatusErrorDomain -67843`, root certificate not trusted. The default foreground
  session also fails, so a session-type change does not repair it. After the user selected
  simulator testing, a fresh isolated iOS 26.5 QA simulator was provisioned with the exact
  existing Mac-trusted corporate CA after full chain fingerprint comparison. Default TLS
  validation and real native app R2 downloads now succeed. No production TLS/ATS exception
  was added. A QA-only observer verified one successful transfer per missing content hash,
  zero calls on revisit/restart and cached reuse with the asset origin unavailable. Four
  native-downloaded files match approved source bytes/full hashes and retain mtime/inode
  across restart and QA-build restoration. Uncached misses show bundled fallback and cancel
  on leaving the page. Outage testing routes only QA misses to unreachable HTTPS loopback;
  it is not physical airplane mode. The observer/outage flag were removed and the original
  Release bundle restored. See
  `docs/evaluations/reading-visuals-2026-10-11/r2-loading-followup/review.md`.
  Physical-device/frame-time performance, Android/device gestures and a full visual walkthrough
  remain unverified; simulator checks are scoped to the shared pipeline and selected readers.

Oct 10 cache follow-up: 23 cache regressions and all 2,183 Jest tests pass. Native process
restart preserves 44 fixture files and painting decoding; the 00:59 local native R2 requests failed
TLS -1200 while fallback/navigation work, followed by restored cached decoding. These do not
prove native transport success or physical performance. See the October 10 `cache-follow-up.md`.

At 09:28 local on October 10, a fresh **macOS host** URLSession request with default certificate
validation returned HTTP 200 and the complete matching SHA-256 for the 94,904-byte Vishnu plate.
This historical host probe narrowed the failure to simulator/network setup. The later
October 11 native follow-up above establishes its trust-chain cause and successful in-app
transport. Diagnostic source and result: `docs/evaluations/reading-visuals-2026-10-10/host-urlsession-r2-{probe.swift,verification.json}`.

## Daily Bhakti verse scenes (13 December 2026)

Daily Bhakti resolves artwork by source, reader chapter and zero-based verse index. Flat texts omit the chapter. The selected scene follows the verse across language changes, deep links and devotional shares. Other verses retain their existing deity or prayer artwork. The 16 additional WebP masters total 4,537,098 bytes and have a separate 4.5 MiB limit. The app requests the selected hash from the devotional-share R2 prefix. Tirupati Suvichar uses a separate 4:5 painting under the suvichar prefix. The PR dry run checks both collections. Publication and public hash verification follow merge.
