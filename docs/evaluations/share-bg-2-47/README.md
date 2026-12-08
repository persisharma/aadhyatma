# Read the Gita verse someone shared

A recipient of the Vedansh Gita 2.47 card can read the complete Sanskrit and meaning here before choosing a store. Open **index.html** in a browser. All assets are local. Use the reading-language selector or expand the Latin-script reading. The two store buttons are ordinary HTTPS links.

| Current desktop destination | Pilot on desktop | Pilot on mobile |
| --- | --- | --- |
| ![The generic Vedansh download chooser with a Ram Raksha quotation](before-desktop.webp) | ![The original 2.47 illustration beside the complete verse, meaning and stores](after-desktop.webp) | ![The mobile reader places the verse and meaning before stores and the full illustration](after-mobile.webp) |

## Where the context is lost

The existing [caption builder](../../../mobile/src/data/shareLinks.ts) produces the same download URL for different verses. Its existing Gita 2.47 fixture passed all eight tests. On 8 December 2026, the [desktop destination](https://vedansh.app/get/) offered store choices and displayed a quotation from Shri Ram Raksha Stotra. The captured page selected the App Store for an iPhone user agent and Google Play for an Android user agent. Its store destinations were intercepted before navigation completed.

The before capture uses the live response HTML (Git blob hash 85c76dd2d55be3d31ece8d2bb26001290f5f25fa), six site image assets from the website branch and local fallback fonts. Tracking and external font requests were blocked. The after captures are from the running pilot at 1280 × 900 and 390 × 844; the phone image includes the full scrollable page.

The [retired redirect repository](https://github.com/persisharma/get-vedansh) identifies the website source. The [website branch](https://github.com/persisharma/aadhyatma/tree/d71d08f3932f61351c08a38ac857cfa8f0f653e6/website) contains the generic redirect and separate deployment workflow. The source tree on the main base has no website directory. The [share PRD](../../roadmap/prds/05-share-verse-card.md) defers richer web reading beyond its initial minimal redirect. Related PRs #68, #546, #657, #689 and #760 cover referrals, card generation, native handoff or meaning cleanup. This pilot explores only the recipient's browser. VedaBase offers a comparable [verse-specific reference](https://vedabase.io/en/library/bg/2/47/). The text here comes from Vedansh.

## Exact source and artwork

- The stable record is **bg-2-47**, chapter 2, verse 47 in [chapter-02.json](../../../mobile/src/data/gita/chapter-02.json). The complete Sanskrit lines, Latin transliteration and authored English/Hindi meanings come from that record. The English page keeps the original Sanskrit visible and offers the app's Latin text on demand.
- Gujarati and Kannada use Vedansh's [script converter](../../../mobile/src/utils/transliterate.ts) for the verse and the Hindi meaning, matching the app fallback for this record. The meaning label identifies Hindi in the selected script. The localized controls are hand-authored. The original art is in Hindi in every view.
- The full illustration is a 720 × 900 WebP derivative of Vedansh-Gita-Karma-Card-02.png, the original Hindi सरल भावार्थ card from the Gita Karma series (source SHA-256 90e6162eac976d8a0f1091cb0d20e8d2a92caa28b2a35fdbecd7d1eb14731a93). The card's paraphrase accompanies the canonical selectable text. The wordmark derives from the repository's approved English branding asset. Both images have local alternatives and intrinsic dimensions.

## Verify

Use Node 22.18+ for the data snapshot and Python with Playwright, Pillow and Chromium for browser verification. CHROMIUM can point to a specific browser binary.

```sh
node docs/evaluations/share-bg-2-47/sync-verse.mjs
git diff --exit-code -- docs/evaluations/share-bg-2-47/verse.js
python docs/evaluations/share-bg-2-47/test_reader.py
node scripts/verify-agent-instructions.mjs
```

The browser test runs four languages at 1280, 390 and 320 CSS pixels, each with 100%, 135% and 200% root text. It checks source content, image decode, horizontal overflow, tap sizes, browser Back after both store choices, language reload, Latin disclosure, unsupported language fallback, the JavaScript-off English page and unexpected requests. Store destinations are intercepted. Add --evidence to regenerate the two after captures.

The checkout also supports opening the page directly from disk. The standalone review download embeds both images, the styles and scripts. A Chromium file-URL smoke test loaded it offline and switched through all four languages.

## Draft boundary

There is no route from an installed app to this pilot. A production share route, owner approval, authorized hosting, real iOS/Android WhatsApp in-app-browser passes, and screen reader/locale editorial review remain pending. Browser text-size checks do not exercise the native app's reading-size preference. No scheduled notification, telemetry, user data, app startup work or native dependency is introduced. There is no attribution, install estimate or post-install deep-link flow.
