# Sankalp reminder cancellation on Android

On the active **Hanuman Chalisa — 41 Days** detail screen, switch Daily reminder on, then off while Android is still creating the notification channel. When channel creation finishes, the switch and stored preference both say Off.

| Observed at that point | main `9fe1812` | With the fix |
| --- | ---: | ---: |
| Hanuman reminders queued for Dec 8–16 | 9 | 0 |
| Previously queued, unrelated routine reminders | 1 | 1 |

The mounted React Native detail screen, Sadhana provider, scheduler component, planner, channel helper and family scheduling queue ran together. The test held the Expo channel call until the switch had saved Off, then released it. The notification bridge recorded the identifiers the app asked it to schedule. The independent re-enable and second disable assertions passed after the fix.

The reproduction fixes the clock at 06:00 local time on December 8, with the existing reminder time set to 07:00 and OS permission already granted. These are component-flow results. The test controls native timing and notification storage. Physical delivery and native layout still need device verification.

## Before the fix

Each of eight runs produced the same identifier diff. This excerpt is from Hindi, Standard.

```text
    - Expected  - 0
    + Received  + 9

      Array [
        "routine-reminder:morning:2026-12-08",
    +   "sadhana-reminder:hanuman-41:2026-12-08",
    +   "sadhana-reminder:hanuman-41:2026-12-09",
    +   "sadhana-reminder:hanuman-41:2026-12-10",
    +   "sadhana-reminder:hanuman-41:2026-12-11",
    +   "sadhana-reminder:hanuman-41:2026-12-12",
    +   "sadhana-reminder:hanuman-41:2026-12-13",
    +   "sadhana-reminder:hanuman-41:2026-12-14",
    +   "sadhana-reminder:hanuman-41:2026-12-15",
    +   "sadhana-reminder:hanuman-41:2026-12-16",
      ]
```

## After the fix

```text
PASS src/screens/__tests__/SankalpReminderCancellation.test.tsx
  ✓ keeps a reminder off after delayed Android channel setup (hi, M) (507 ms)
  ✓ keeps a reminder off after delayed Android channel setup (hi, L) (12 ms)
  ✓ keeps a reminder off after delayed Android channel setup (en, M) (8 ms)
  ✓ keeps a reminder off after delayed Android channel setup (en, L) (7 ms)
  ✓ keeps a reminder off after delayed Android channel setup (gu, M) (11 ms)
  ✓ keeps a reminder off after delayed Android channel setup (gu, L) (11 ms)
  ✓ keeps a reminder off after delayed Android channel setup (kn, M) (9 ms)
  ✓ keeps a reminder off after delayed Android channel setup (kn, L) (8 ms)

Test Suites: 1 passed, 1 total
Tests:       8 passed, 8 total
```

Run from `mobile/` with `npx jest --runInBand --runTestsByPath src/screens/__tests__/SankalpReminderCancellation.test.tsx`. M and L are the app's Standard and Large reading presets.
