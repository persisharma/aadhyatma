# Hanuman Chalisa · cold launch

Choose a path to follow the rendered Home action. Both paths begin with a saved position of 12 (page 13). Storage is still loading when Home receives the tap. The original reader module becomes available after the storage read resolves.

| | Home action | Storage before tap |
| --- | --- | --- |
| Before · main a7b92e36 and PR 826 at 78193aa5 | [Hanuman Chalisa →](#before--reader) | Index 12 |
| After · deferred reading choice | [Hanuman Chalisa →](#after--resume-sheet) | Index 12 |

## Before · reader

**Hanuman Chalisa · Page 1.** Home dispatched ChalisaReader with initialIndex 0. The reader mounted and wrote index 0. The original serialized bytes changed. If the reader mounted first, its guard preserved the bytes but the reader still opened on page 1.

[Try the same tap after the fix →](#after--resume-sheet)

## After · Resume sheet

**Resume where you left off?** Home keeps the selected book while storage is pending. With the saved position loaded, the rendered sheet offers the two actions below. The exact saved bytes still match.

[Resume →](#resume--page-13) · [Start over →](#start-over--page-1)

## Resume · page 13

The reader opens at index 12. Its counter displays page 13. In the same-day fixture the original bytes survive reader mount. Back returns to Home.

[Back to Home](#hanuman-chalisa--cold-launch)

## Start over · page 1

The explicit restart opens index 0 and records that page. The separately seeded Sundarkand chapter checkpoint survives.

[Back to Home](#hanuman-chalisa--cold-launch)

This is a clickable replay of the rendered Jest journey, with a controlled storage read and reader-module mount. It is not a native screenshot. The test uses the production Home tile, Home stack router, reader, progress provider and Resume sheet.
