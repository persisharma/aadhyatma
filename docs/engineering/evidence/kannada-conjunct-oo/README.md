# Kannada ೋ after a conjunct on iOS

Evidence for RULEBOOK §11.20. Device: iPhone 17 Pro simulator, iOS 26.5, release app shell 1.5.7 (76) running this branch's JavaScript bundle. **Before** is the shell's own bundle; **after** is the bundle exported from this branch.

| File | What it shows |
|---|---|
| [sanatan-scope-before-after.webp](sanatan-scope-before-after.webp) | Sanatan Parichay scope line in Kannada, Standard, zoomed 1.5×. Top: before — `ಚಿತ್ರೋಂ` drawn as `ಚಿ` + `ೂ`, a gap, `ೕಂ`, and a mark stranded at the left edge. Bottom: after. |
| [sanatan-hub-kn-after.webp](sanatan-hub-kn-after.webp) | The whole hub in Kannada after the fix (the listing does not scale with reading size, so Standard and Large are the same picture). |
| [reader-large-label.webp](reader-large-label.webp) | A reader section label at Large with the cluster `ಬ್ದೋ` and a plain `ಕೋ`, after the fix. |
| [customs-header-textkit-before-after.webp](customs-header-textkit-before-after.webp) | The customs header `ಐಸಾ ಕ್ಯೋಂ?` laid out by TextKit with React Native's text attributes in Noto Serif Kannada SemiBold: old spelling then new, at 22 pt and 27 pt. Rendered with `textkit-render.swift`, not in the app — the customs screens are on another branch. |
| [sanatan-hub-gu-hi-en.webp](sanatan-hub-gu-hi-en.webp) | The same hub in Gujarati, Hindi and English on the fixed bundle. |

## Measured

TextKit glyph positions compared with CoreText (`CTLine`) for every string the app ships, at 17 pt:

| Text | Before | After |
|---|---|---|
| Kannada derived from the Devanagari corpus, 148,085 strings, Medium | 31,324 mis-drawn | 0 |
| The same, SemiBold | 31,324 | 0 |
| Hand-written Kannada | 34 of 2,299 segments | 0 of 2,334, both weights |
| Gujarati derived | 1 (`ર્જો`, a different defect) | 1 — not addressed here |
| Telugu derived, Devanagari | 0 | 0 |

Enlarged system text: `sanatan-hub-kn-enlarged-system-text.webp` is the Sanatan hub in Kannada, reading size Large, with the simulator's content size set to `accessibility-large` (`xcrun simctl ui <udid> content_size accessibility-large`) on the fixed bundle; the scope line is enlarged below the capture and `ಚಿತ್ರೋಂ` is intact.

SwiftUI `Text` (home-screen widgets) does not have the defect: 404 strings that break in TextKit render to identical bitmaps in the old and the new spelling, in both weights (`ImageRenderer` drawn into a bitmap context inside the simulator).

HarfBuzz, which Android uses, gives identical glyph ids, advances and offsets for the old and the new spelling in 2,592 of 2,592 conjunct clusters, in both weights (`hb-shape --no-glyph-names --no-clusters`).

## Run the scan

The tools need UIKit, so they run inside a booted simulator:

```sh
xcrun -sdk iphonesimulator swiftc -O -target arm64-apple-ios17.0-simulator textkit-scan.swift -o textkit-scan
xcrun simctl spawn <UDID> "$PWD/textkit-scan" <font.ttf> 17 <strings.txt>
```

`strings.txt` holds one string per line. The tool prints `BROKEN <run> <code points>` for each run TextKit places differently from CoreText, then a `SUMMARY` line. Give the font by its path exactly as spelled on disk: a path that differs only in letter case makes font registration fail and the tool stops with a trap.

`textkit-render.swift` builds the same way and draws one string to a PNG, once per attribute combination:

```sh
xcrun simctl spawn <UDID> "$PWD/textkit-render" <font.ttf> 22 36 out.png "0C90 0CB8 0CBE 0020 0C95 0CCD 0CAF 0CCB 0C82 003F"
```
