# Vedansh 1.6.0 — Submission Package

**Version:** 1.6.0  ·  **iOS build:** 78  ·  **Android versionCode:** 26
**Release style:** phased release, **manual** release (not automatic) — set in `mobile/store.config.json`.

Everything needed to submit 1.6.0 to the App Store and Google Play is staged and within store limits. Uploading/publishing is owner-performed.

---

## Screenshot count rules (per store)
| Store | Slot | Allowed | We provide |
|---|---|---|---|
| App Store | iPhone 6.9" | up to **10** / locale | **10** ✓ |
| App Store | iPad 13" | up to **10** / locale | **10** ✓ |
| Google Play | phone | **2–8** / locale | **10 generated → upload 8** (see `android-play-8/`) |

⚠️ **Google Play phone caps at 8.** Use the curated 8-set in `submission/android-play-8/<lang>/` (named `01..08` in upload order). The full 10 live in `android-phone/<lang>/`.

**Recommended Play 8 (order):** Home → Panchang → Jyotish → Gita Saar → Library → Bhāgavatam → Vrat → Bhajan.
**Dropped for Play:** Daily Bhakti (overlaps Home) and Anant Jap (niche). Swap any time — just re-copy from `android-phone/`.

---

## 1. Listing text — `docs/releases/1.6.0/listing/`

- **Fully localized (all fields, incl. native long description):** en-GB, hi, gu, kn, te, mr

### Apple (`listing/apple/<locale>/`) — authoritative source is `mobile/store.config.json`
| Field | en-GB | hi | gu/kn/te/mr | Limit |
|---|---|---|---|---|
| title | 30 | 29 | 29 | 30 |
| subtitle | 22 | 23 | ✓ | 30 |
| keywords | 97 | 87 | 87 (roman) | 100 |
| promotionalText | 152 | 120 | 113–123 | 170 |
| description | 3078 | 2806 | 2691–2969 (native) | 4000 |
| whatsNew | 884 | 322 | 309–350 | 4000 |

### Google Play (`listing/google-play/<locale>/`) — locales: en-GB, hi-IN, gu-IN, kn-IN, te-IN, mr-IN
| Field | en-GB | hi-IN | gu/kn/te/mr | Limit |
|---|---|---|---|---|
| title | 30 | 29 | 29 | 30 |
| shortDescription | 71 | 62 | 64–71 | 80 |
| fullDescription | 3078 | 2806 | 2691–2969 (native) | 4000 |
| releaseNotes | 468 | 322 | 309–350 | 500 |

**Note on the long description for gu/kn/te/mr:** now written natively in Gujarati, Kannada, Telugu and Marathi (mirroring the en-GB section structure). These are AI-authored translations — a native-speaker eyeball before publish is advisable, but they are store-submittable as-is. All other fields were already localized.

- Apple en-GB mirrors `store.config.json` verbatim (so `eas metadata:push` and these files agree).
- Release notes (en + hi) come from the in-app **What's New** (`mobile/src/data/tour/whatsNew.ts`) — store notes match what users see in-app.
- **Review every Indic file in TextEdit** (terminal garbles Devanagari/Indic): `open docs/releases/1.6.0/listing/`.

---

## 2. Screenshots — `.context/appstore-1.6.0/submission/`

| Folder | Dimensions | Store slot |
|---|---|---|
| `ios-iphone-6.9/<lang>/` (10) | 1320×2868 | App Store — iPhone 6.9" |
| `ios-ipad-13/<lang>/` (10) | 2064×2752 | App Store — iPad 13" |
| `android-phone/<lang>/` (10) | 1480×2868 (1.94:1) | Play — phone (full set) |
| `android-play-8/<lang>/` (8) | 1480×2868 | **Play — phone (upload these)** |

Languages: `en hi gu kn mr te`. Review grid: `submission/showcase.html`.

**Style:** 01–07 & 10 are full-bleed (edge-to-edge, wordmark + headline in a top cream band, no bottom label). 08 (Jyotish) & 09 (Bhajan) use the **old listing images** (kept per request; they carry the old logo).

**Locale ↔ screenshot mapping:** `en-GB`→`en/`, `hi`→`hi/`, `gu`→`gu/`, `kn`→`kn/`, `te`→`te/`, `mr`→`mr/`.

---

## 3. Upload steps (owner-performed)

### App Store Connect
1. Create the **1.6.0** version; attach build **78**.
2. Per locale: paste fields from `listing/apple/<locale>/`.
3. Upload up to 10 iPhone 6.9" + 10 iPad 13" screenshots from `submission/ios-*/<lang>/`.
4. Keep **phased** + **manual** release (already in `store.config.json`). Or `eas metadata:push`.

### Google Play Console
1. New release on the track; attach versionCode **26**.
2. Per locale: paste fields from `listing/google-play/<locale>/`; release notes → "What's new".
3. Upload the **8** phone screenshots from `submission/android-play-8/<lang>/` (Play rejects >8).
4. Check the Play store listing also has a current **feature graphic (1024×500)** and icon (512×512) — not part of this package.

---

## 4. Confirm before submitting
- [ ] **Play 8-set** — agree with the chosen 8 + order, or swap from `android-phone/`.
- [ ] **Indic copy** reviewed in TextEdit (hi full description + all release notes/short fields for hi/gu/kn/te/mr).
- [ ] **gu/kn/te/mr long description** — native translations written; optional native-speaker proofread before publish.
- [ ] Screenshots reviewed in `showcase.html` across all 6 languages + both platforms.
- [ ] Jyotish/Bhajan use the **old listing images** on purpose (old logo visible).
- [ ] Description features (Suvichar, Kids, Theerth, Guna Milan, Vastu) still in the app source ✓ — dropped only from screenshots, so no metadata mismatch.
