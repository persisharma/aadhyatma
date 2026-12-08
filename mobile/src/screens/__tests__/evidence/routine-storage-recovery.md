# Daily routine storage recovery

The React Native test renderer mounts RoutineTodayScreen with RoutineStorageBoundary, RoutineProvider and RoutineReminderScheduler. AsyncStorage and Expo notifications use controlled in-memory bridges. The local clock is Monday, 7 December 2026 at 06:00 in Asia/Kolkata. One daily practice has a 10:00 reminder. On entry the bridge holds Tuesday's routine reminder and one unrelated daily verse.

| Bytes returned by storage | Main at 9fe18120 | Patched screen and notification queue |
| --- | --- | --- |
| Malformed marks, intact celebration | Retry alert, offering control absent, Monday and Wednesday slots absent | No alert, unchecked offering control, Monday and Wednesday slots present |
| Malformed celebration, intact marks | Retry alert, checked offering control, Monday suppressed, Wednesday present | No alert, checked offering control, Monday suppressed, Wednesday present |
| Storage rejects a marks read | Retry, existing slots retained | Retry still blocks Today. On a successful retry, saved completion determines the new window. |
| Invalid saved routines list | Retry, writes blocked | Retry, writes blocked, localized format diagnosis and Settings reporting instructions |

For both malformed daily records, the unrelated daily verse survives and hydration issues zero storage writes. With a damaged celebration record and an already-complete set, mounting the app's celebration overlay also leaves the bytes alone. A later completion can record a new signature.

From `mobile`, run `TZ=Asia/Kolkata npx jest --runInBand --runTestsByPath src/screens/__tests__/RoutineStorageRecovery.test.tsx`. To reproduce the two baseline rows, run the four “recovers Today and its reminder window” cases with this test file against 9fe18120. The table records component and bridge observations. Native layout, notification delivery, VoiceOver and TalkBack require separate device checks.
