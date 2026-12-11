# Plan: PR-C — Home header redesign + Rashifal banner

## Summary
Rework the HomeScreen header so the daily hook owns the prime slot: a **☰ menu** top-left opens Settings/More, a **🔍 search icon** top-right opens Search (replacing the old top-right gear), the centred ॐ wordmark stays, and the full-width search bar in the prime slot is replaced by an **"आज का राशिफल" banner** that deep-links into the Rashifal screen. Owner-approved layout (9 Dec); banner is **title-only**.

## User Story
As a daily user, I want today's Rashifal one tap from Home and Settings/Search as clear header affordances, so that the most time-relevant content isn't buried behind a search bar or a Settings gear.

## Problem → Solution
Today: gear top-right → Settings; a full-width search bar owns the prime slot; Rashifal is only reachable via the Panchang tab. → After: ☰ top-left → Settings; 🔍 top-right → Search; prime slot is a one-tap Rashifal banner; wordmark unchanged.

## Metadata
- **Complexity**: Small–Medium (1 screen + 1 icon registry + 2 docs + tests)
- **Source PRD**: `.context/ship-plan.md` → "PR-C"; prototype `.context/prototypes/home-header/index.html`
- **PRD Phase**: standalone
- **Estimated Files**: ~6 (HomeScreen.tsx, AppIcon.tsx, design.md, RULEBOOK.md, 1–2 test files)

---

## UX Design

### Before
```
┌───────────────────────────────┐
│            ॐ वेदांश ॐ      [⚙]│   ⚙ gear top-right → Settings
│          आपका आध्यात्मिक साथी   │
│ ┌───────────────────────────┐ │
│ │ 🔍 श्लोक, मंत्र और ग्रंथ खोजें │ │   full-width search bar = prime slot
│ └───────────────────────────┘ │
│  (today strip, grid, …)       │
└───────────────────────────────┘
```

### After
```
┌───────────────────────────────┐
│ [☰]      ॐ वेदांश ॐ      [🔍] │   ☰ left → Settings · 🔍 right → Search
│          आपका आध्यात्मिक साथी   │
│ ┌───────────────────────────┐ │
│ │ ☀  आज का राशिफल         › │ │   Rashifal banner = prime slot → PanchangTab/Rashifal
│ └───────────────────────────┘ │
│  (today strip, grid, …)       │
└───────────────────────────────┘
```

### Interaction Changes
| Touchpoint | Before | After | Notes |
|---|---|---|---|
| Top-left | (nothing) | ☰ → `openSettings` (MoreTab) | new control |
| Top-right | ⚙ → `openSettings` | 🔍 → `openSearch` | icon + target swap |
| Prime slot | search bar → `openSearch` | Rashifal banner → `openRashifal` | search bar removed |
| Search affordance | prime-slot bar | top-right icon | still one tap, still obvious |
| जिज्ञासा / "ask" | inside Search | inside Search (unchanged) | reachable via 🔍 |

---

## Mandatory Reading
| Priority | File | Lines | Why |
|---|---|---|---|
| P0 | `mobile/src/screens/HomeScreen.tsx` | 76–120, 320–392, 537–556 | header render + `openSearch`/`openSettings` + hero/search styles |
| P0 | `mobile/src/components/AppIcon.tsx` | 1–130 | icon registry; add `menu` glyph |
| P0 | `mobile/src/navigation/entryRoutes.ts` | 56–80 | `panchangTabTarget` / `moreTabTarget` wrappers |
| P1 | `mobile/src/screens/PanchangScreen.tsx` | 408–414 | canonical `openRashifal` target (`rootNav.navigate('Rashifal')` — Panchang-stack-local) |
| P1 | `mobile/src/navigation/PanchangStackNavigator.tsx` | 170–172 | `Rashifal` lives in PanchangStack (not root) |
| P1 | `mobile/src/utils/localize.ts` | 31–43 | `contentByLang` (gu/kn derive by transliteration) |
| P2 | `mobile/src/screens/__tests__/HomeScrollToTop.test.ts` | all | Home test harness style (render + testID) |

## External Documentation
No external research needed — uses established internal patterns (Phosphor via AppIcon, React-Navigation nested tab targets, `contentByLang`).

---

## Patterns to Mirror

### ICON_REGISTRY
```ts
// SOURCE: src/components/AppIcon.tsx:8,75,95
import { MagnifyingGlassIcon } from 'phosphor-react-native/src/icons/MagnifyingGlass';
  search: MagnifyingGlassIcon,
  settings: GearSixIcon,
// ADD: import { ListIcon } from 'phosphor-react-native/src/icons/List';  →  menu: ListIcon,
```

### NESTED_TAB_NAVIGATION (Home → Panchang-stack screen)
```ts
// SOURCE: src/screens/HomeScreen.tsx:154 (Muhurat door — the correct cross-tab shape)
rootNav.navigate('PanchangTab', panchangTabTarget('MuhuratFinder', undefined))
// Rashifal is a sibling of MuhuratFinder in PanchangStack → same shape with 'Rashifal'.
```

### HEADER_BUTTON
```tsx
// SOURCE: src/screens/HomeScreen.tsx:346-358 (existing settings anchor)
<View ref={settingsRef} collapsable={false} style={styles.settingsAnchor}>
  <Pressable testID="home-settings" accessibilityRole="button"
    accessibilityLabel={contentByLang(lang, 'सेटिंग्स', 'Settings')}
    onPress={() => activateTile(openSettings)} onPressIn={() => beginTilePress(openSettings)}
    onPressOut={finishTilePress}
    style={({ pressed }) => [styles.settingsButton, pressed && { opacity: 0.7 }]}>
    <AppIcon name="settings" size={24} color={colors.iconInk} />
  </Pressable>
</View>
```

### LOCALIZED_CONTENT_STRING
```ts
// SOURCE: src/utils/localize.ts:39 — gu/kn auto-derive from the Devanagari
contentByLang(lang, 'आज का राशिफल', 'Daily Rashifal')
```

### TILE_PRESS (first-tap recovery — MUST reuse on every Home card)
```tsx
// SOURCE: src/screens/HomeScreen.tsx:361-371
onPress={() => activateTile(action)} onPressIn={() => beginTilePress(action)} onPressOut={finishTilePress}
```

---

## Files to Change
| File | Action | Justification |
|---|---|---|
| `mobile/src/components/AppIcon.tsx` | UPDATE | add `menu: ListIcon` (Phosphor List hamburger) |
| `mobile/src/screens/HomeScreen.tsx` | UPDATE | header: add ☰ left, swap right gear→search icon, replace search bar with Rashifal banner; add `openRashifal`; new styles |
| `mobile/assets/decorations/rashifal-motif/sun.webp` (+ manifest/hash) | CREATE | painted Codex motif, transparent, bundled (mirrors `decorations/celestial-chakra`) |
| `design.md` | UPDATE | §18 — header footprint (gear→☰+search), #11 search row → Rashifal banner; §86 bundled-art manifest row for the motif |
| `RULEBOOK.md` | UPDATE | "Home header footprint" — reflect ☰/search/banner contract; bundled-art integrity row |
| `mobile/src/screens/__tests__/HomeHeader.test.tsx` | CREATE | assert three header elements render + route correctly |

## NOT Building
- Any change to the Search screen, जिज्ञासा entry, or Rashifal screen themselves.
- Any change to `getTodayRecommendationDetails` / Today cluster ordering.
- A banner subtitle (owner: **title-only**).

---

## Step-by-Step Tasks

### Task 1: Add `menu` glyph to AppIcon
- **ACTION**: Register a hamburger icon.
- **IMPLEMENT**: `import { ListIcon } from 'phosphor-react-native/src/icons/List';` and add `menu: ListIcon,` to the name→component record (near `settings:`).
- **MIRROR**: ICON_REGISTRY.
- **GOTCHA**: AppIcon imports from `phosphor-react-native/src/icons/<Name>` (deep path), not the barrel. `List` is the standard 3-bar hamburger.
- **VALIDATE**: `grep -n "menu: ListIcon" src/components/AppIcon.tsx`; typecheck.

### Task 2: Add `openRashifal` callback in HomeScreen
- **ACTION**: Add a memoized nav callback.
- **IMPLEMENT**: `const openRashifal = React.useCallback(() => rootNav.navigate('PanchangTab', panchangTabTarget('Rashifal', undefined)), [rootNav]);`
- **MIRROR**: NESTED_TAB_NAVIGATION. Import `panchangTabTarget` (already imported for other doors — verify; it's used at line 154 region).
- **GOTCHA**: Do NOT copy PanchangScreen's `rootNav.navigate('Rashifal')` verbatim — that works only *inside* the Panchang stack. From Home it must cross-tab via `panchangTabTarget`, else the navigate is a no-op/throws. (Plan-learning: entryRoutes wrappers exist for exactly this.)
- **VALIDATE**: typecheck; Task-5 test asserts the call shape.

### Task 3: Header row — ☰ left + 🔍 right
- **ACTION**: Rework the `styles.hero` row to carry a left menu button and a right search button; keep wordmark centred.
- **IMPLEMENT**:
  - Left: `Pressable testID="home-menu"` label `contentByLang(lang,'मेन्यू','Menu')` → `activateTile(openSettings)`, icon `<AppIcon name="menu" size={24} .../>`, positioned absolute `left:0`.
  - Right: keep the existing anchored `Pressable` but change `testID` to `home-search`, label to the search label, icon `name="search"`, action → `activateTile(openSearch)`. Keep `settingsRef` tour anchor — reassign it to the ☰ button (it anchors the Settings tour step), or add a `menuRef`. **Check `TourContext`/steps for `settingsRef` usage before moving it.**
- **MIRROR**: HEADER_BUTTON + TILE_PRESS.
- **GOTCHA**: `settingsRef` is a tour-spotlight anchor (grep `settingsRef`). The Settings step must now point at the ☰ button (top-left), so move the ref there. Don't orphan it.
- **VALIDATE**: render test; manual sim; tour still spotlights Settings on the ☰.

### Task 3.5: Generate + bundle the painted Rashifal motif (Codex)
- **ACTION**: Produce a small painted sun/zodiac motif via Codex; bundle it as a transparent asset with manifest integrity.
- **IMPLEMENT**: Codex (GPT image) → warm painted sun-with-rays / rashi-disc, transparent background, square (≥256px master → ship ~96px @3x), palette tied to app tokens (copper `#AD571F`, warm golds, parchment-friendly). Store at `mobile/assets/decorations/rashifal-motif/sun.webp` (webp q80). Add its bytes/dims/SHA-256 to the explore/decorations manifest + the design.md §86 / RULEBOOK bundled-art integrity list (mirrors how `explore/manifest.json` + `celestial-chakra` are pinned).
- **MIRROR**: `mobile/src/components/CelestialChakra.tsx:9` (`require('@assets/decorations/celestial-chakra/wheel.png')`) for transparent painted-icon referencing; `assetManifest.ts` for integrity pinning.
- **GOTCHA**: Home is the launch surface → motif MUST be bundled (not CDN download-once) so the banner never shows a blank mark on first launch. Keep it tiny (bundle budget 1.5MB per explore README). Owner reviews the art before it ships (artwork rules); run the art/anatomy gate (`art_gate.py`) + Codex vision check.
- **VALIDATE**: file exists, webp, transparent, <~40KB; manifest hash matches; owner OK on the rendered motif.

### Task 4: Replace search bar with Rashifal banner (prime slot)
- **ACTION**: Remove the full-width `styles.search` Pressable; add a Rashifal banner Pressable in its place.
- **IMPLEMENT**: parchment card (`backgroundColor: colors.parchmentSoft`, `borderColor: colors.divider`, `radii.lg`, `minHeight:48`) — leading `<Image source={require('@assets/decorations/rashifal-motif/sun.webp')} style={{width:34,height:34}} />` (the Task-3.5 painted motif), title `contentByLang(lang,'आज का राशिफल','Daily Rashifal')` via `pillTextStyle`/title font, trailing chevron (`<AppIcon name="chevron"/>`; verify name, else CaretRight). `testID="home-rashifal"`, `accessibilityLabel="Open Daily Rashifal"`, action → `activateTile(openRashifal)`.
- **MIRROR**: existing `styles.search` block (361–377) for the Pressable scaffold + TILE_PRESS; CelestialChakra for the `<Image>` require.
- **GOTCHA**: keep it inside the ScrollView (scrolls with content, never overlays artwork — design.md §18 #11 rule). Title-only; no subtitle. `<Image>` needs explicit width/height (RN require images).
- **VALIDATE**: render test asserts `home-rashifal` present and `home` search-bar placeholder text gone; sim tap → Rashifal.

### Task 5: Tests — `HomeHeader.test.tsx`
- **ACTION**: Pin the new header contract.
- **IMPLEMENT**: render HomeScreen (mirror `HomeScrollToTop.test.ts` setup/mocks); assert (a) `home-menu` present and fires `MoreTab` navigate, (b) `home-search` present and navigates `Search`, (c) `home-rashifal` present and navigates `PanchangTab` with `panchangTabTarget('Rashifal', undefined)`, (d) old full-width search placeholder string absent. Spy on `rootNav.navigate`/`navigation.navigate`.
- **MIRROR**: TEST_STRUCTURE from `HomeScrollToTop.test.ts`.
- **GOTCHA**: HomeScreen lazy-loads many children via `React.Suspense`; mock them as the existing Home tests do. Assert nav **shape** for Rashifal to lock the cross-tab fix from Task 2.
- **VALIDATE**: `npm run test:readers` (jest) green.

### Task 6: Doc sync (design.md §18 + RULEBOOK)
- **ACTION**: Update docs in the same PR (design-doc-sync rule).
- **IMPLEMENT**:
  - design.md: §18 line ~1007 ("leaves room for the 44pt settings gear") → describe ☰ top-left (Settings) + 🔍 top-right (Search); item **#11** (search inline row) → Rashifal banner owns the prime slot, search moved to the top-right icon; line ~1039 (Home tab reselect "Settings gear and Search row") → reword. Note §996 Settings "gear at the top right" → ☰ at top-left.
  - RULEBOOK "Home header footprint" (line ~35) → reflect ☰ (Settings) left, search-icon right, Rashifal banner prime slot; keep wordmark/crest clauses intact.
- **GOTCHA**: do not touch the wordmark pixel-identity clauses (ApprovedBrandSource test pins them).
- **VALIDATE**: re-read edited sections; ensure no stale "gear top-right"/"search bar prime slot" claims remain for Home.

---

## Testing Strategy

### Unit Tests
| Test | Input | Expected | Edge? |
|---|---|---|---|
| menu renders + routes | tap `home-menu` | `rootNav.navigate('MoreTab', moreTabTarget('MoreHome'))` | — |
| search icon routes | tap `home-search` | `navigation.navigate('Search')` | — |
| rashifal banner routes | tap `home-rashifal` | `rootNav.navigate('PanchangTab', panchangTabTarget('Rashifal', undefined))` | cross-tab shape |
| search bar removed | render | old placeholder string absent | regression guard |
| localized title | lang=gu/kn | transliterated राशिफल (no crash) | 4-lang |

### Edge Cases Checklist
- [ ] gu/kn transliteration of banner title renders (no missing-glyph)
- [ ] Large / enlarged system text — three header controls don't collide with centred wordmark (compact wordmark already triggers <350dp)
- [ ] Accessibility tap (onPress with no onPressIn) still routes (TilePress `activateTile`)
- [ ] Tour "Settings" step still spotlights the moved ☰ anchor

---

## Validation Commands
### Static Analysis
```bash
cd mobile && npm run typecheck
```
EXPECT: Zero type errors
### Unit Tests
```bash
cd mobile && npm run test:readers
```
EXPECT: All pass (incl. HomeHeader.test.tsx)
### Full Suite
```bash
cd mobile && npm test
```
EXPECT: No regressions vs baseline (5475 green)
### Manual (native sim, iOS + Android)
- [ ] ☰ → Settings/More; back → Home
- [ ] 🔍 → Search; जिज्ञासा reachable there
- [ ] Rashifal banner → Rashifal (Panchang tab); back → Home
- [ ] hi/en/gu/kn + Standard/Large

---

## Acceptance Criteria
- [ ] ☰ top-left opens Settings/More
- [ ] 🔍 top-right opens Search; search bar no longer in prime slot but search stays one-tap
- [ ] "आज का राशिफल" banner in prime slot → Rashifal in one tap (correct cross-tab nav)
- [ ] ॐ wordmark unchanged + centred
- [ ] 4 languages, Standard/Large, iOS + Android
- [ ] design.md §18 + RULEBOOK header footprint synced
- [ ] Tests green, no regressions

## Risks
| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| `rootNav.navigate('Rashifal')` copied verbatim → dead tap | Med | High | Task 2 GOTCHA + Task-5 shape assertion |
| `settingsRef` tour anchor orphaned when gear removed | Med | Med | Task 3 — move ref to ☰; grep usages first |
| Painted motif art fails owner review / art gate | Med | Med | Owner reviews rendered motif before ship; iterate via Codex; banner still functional with any mark |
| Bundled-art manifest/hash drift (design.md §86 integrity) | Med | Med | Pin bytes+dims+SHA-256 in manifest same commit; mirror celestial-chakra |
| Wordmark clearance at Large text with 2 side buttons | Low | Med | compact wordmark <350dp already; sim-verify Large |

## Notes
- Owner decisions (9 Dec, project memory `prd-c-home-header-decisions`): ☰ left→Settings, 🔍 right→Search, आज का राशिफल banner **title-only** in prime slot, painted motif via Codex (art = follow-up), जिज्ञासा kept reachable.
