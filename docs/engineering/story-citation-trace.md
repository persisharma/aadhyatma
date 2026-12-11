# Scripture Resume after opening a story citation

The React Native test renderer mounted the story, pressed its source link, read the canonical reference from the reader counter, and pressed the reader header’s Back button. The table records the latest stored verse for the visited scripture after Back.

| Story | Verse displayed | Resume before tap | Resume after Back on main | Resume after Back with fix |
| --- | --- | --- | --- | --- |
| Bhagavat Saptah, day 7 | 10.81.5 | 10.81.9 | 10.81.5 | 10.81.9 |
| Katha Vachan | 4.8.55 | 10.81.9 | 4.8.55 | 10.81.9 |
| Gita Saar | 8.3.32 | 10.81.9 | 8.3.32 | 10.81.9 |
| Katha Vachan | 6.35 | 10.14 | 6.35 | 10.14 |

Main was `b7fdbef00237e8733b6d427e0312e775adbbd20a`. Each fixture returned to its original story. On main, all four changed the serialized reading-progress map. With the fix, the entire map matched byte for byte, including the Gita 6.42 chapter checkpoint and the newer 10.14 Resume entry.

The fixed run exercised Hindi, English, Gujarati and Kannada at Standard and Large, with a 320 dp test viewport and 1.3 system font scale. To print this trace from `mobile/`, run `TRACE_STORY_CITATIONS=1 npx jest --runInBand storyCitationJourney`. Native visual and physical-device checks are pending.
