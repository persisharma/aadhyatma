# Hanuman Chalisa · cold launch

Choose a path to follow the rendered Home action. Both paths begin with a saved position of 12 (page 13). Storage is still loading when Home receives the tap. The original reader module becomes available after the storage read resolves.

| Before · tap Hanuman Chalisa | After · tap Hanuman Chalisa |
| --- | --- |
| [![Before the fix, Home opens page 1 and overwrites index 12](before.svg)](#before--reader) | [![After the fix, Home offers Resume at Verse 13](after.svg)](#after--resume-sheet) |

## Before · reader

**Hanuman Chalisa · 1 / 43.** Home dispatched ChalisaReader with initialIndex 0. The reader mounted and wrote index 0. The original serialized bytes changed. If the reader mounted first, its guard preserved the bytes but the reader still opened on page 1.

[Try the same tap after the fix →](#after--resume-sheet)

## After · Resume sheet

**Resume where you left off? · Verse 13**

Home keeps the selected book while storage is pending. With the saved position loaded, the rendered sheet offers the two actions below. The exact saved bytes still match.

[Resume →](#resume--page-13) · [Start over →](#start-over--page-1)

## Resume · page 13

The reader opens at index 12. Its counter displays 13 / 43. In the same-day fixture the original bytes survive reader mount. Back returns to Home.

[Back to Home](#hanuman-chalisa--cold-launch)

## Start over · page 1

The explicit restart opens index 0 and records that page. The separately seeded Sundarkand chapter checkpoint survives.

[Back to Home](#hanuman-chalisa--cold-launch)

This is a clickable replay of the rendered Jest journey, with a controlled storage read and reader-module mount. It is not a native screenshot. The panels show the shipped tile artwork and observed UI labels. The test uses the production Home screen, tile, Home stack router, reader, progress provider and Resume sheet.

### Reproduction

The comparison ran the same production Home tile press on main at `a7b92e36` and on #826 at `78193aa5`. With storage pending at tap time, both opened 1 / 43 and wrote index 0 if the read resolved before reader mount. With storage already loaded at tap time, main also wrote index 0. On #826 the warm tap offered Resume and opened 13 / 43.

From `mobile/`, run `npx jest --runInBand --runTestsByPath src/navigation/__tests__/homeColdChalisa.test.tsx`. The test controls storage and reader availability independently. It also checks a fresh map, explicit restart, subsequent page turns, Back, and leaving Home before the read completes.
