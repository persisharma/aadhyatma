# Daily Bhakti verse scenes and Tirupati artwork

Design addendum for sections 23, 39.9 and 82, 13 December 2026.

## Selection and presentation

The same verse should show the same scene on Daily Bhakti, on return from its source, and in a devotional share. Source, chapter and zero-based verse index identify the passage independently of the reader language. Keep the original source portrait or neutral paper when there is no match. Do not guess from a translated word or the stanza used by other reader backgrounds.

The source label sits above the first divider. Preserve the full feather on chariot, Vishvarupa and Sudama cards. The verse, framed meaning and footer grow from the same painting, with the existing live Vedansh wordmark. The 16 new paintings are remote. They have a separate 4.5 MiB total budget. A single card downloads its own master once and reuses the cache for every slice.

The 4:5 Tirupati Balaji Bhakti Patra in Suvichar uses the namam, chakra and shankha, flanked by Hanuman and Garuda. The two other options keep their Balaji portraits. Saved frame IDs, weekday eligibility, sender and footer positions remain unchanged. In Daily Bhakti the symbols accompany three Vishnu invocations. This is an illustration choice and adds no new source or attribution.

## Spot checks

Use these zero-based reader positions when testing a build with the new objects available.

| Source | Chapter | Index | Expected painting |
| --- | --- | --- | --- |
| Sundarkand | 2 | 3 | Ocean crossing |
| Sundarkand | 7 | 0 | Sita and Hanuman |
| Sundarkand | 11 | 23 | Hanuman with both brothers |
| Sundarkand | 14 | 13 | Rama and Lakshmana with simple wooden bows |
| Valmiki Ramayan | 2 | 1631 | Rama, Sita and Lakshmana walking |
| Rama Raksha Stotra | Flat | 30 | Ram Darbar |
| Bhagavad Gita | 11 | 7 / 8 / 49 | Chariot / cosmic form / chariot |
| Srimad Bhagavatam | 1 / 2 / 3 | 0 | Yashoda / Govardhan / Sudama |
| Srimad Bhagavatam | 6 | 2 | Gajendra offering the lotus |
| Vishnu Sahasranama | 2 | 7 | Tirupati namam |
| Achyutashtakam and Krishna Stuti | Flat | 2 | Tirupati namam |
| Ram Stuti | 1 | 7 | Gauri |
| Shiva Strotam | 4 | 3 | Shiva and Parvati |

Check a cold miss on paper, failed fetch with capture blocked, cached offline reopen, switching chapters at the same index, script changes and the final shared PNG. On Suvichar, switch among all three Tirupati frames and reopen a saved Bhakti Patra with a sender. Native checks and public object verification are pending.

## Label fit after #838

The Telugu meaning label అర్థం needs space below the baseline. Both the meaning and commentary headings sit in the normal text flow, starting at the original painted gap. Keep their minimum band height and let the frame grow at larger font scales. The English, Kannada and Telugu commentary labels have longer advances than the corresponding meaning labels. Preserve all words in the fixed ornament gap.

For browser review, use the production components and fonts with the local painting adapter described in the Daily Bhakti flute branding evaluation. Select the rows of getVersePool() that match devotionalScenes by source, chapter and inclusive verse index. Check each prepared share in all six languages at 540 dp. For each new scene, also test the passage with the longest Hindi meaning in all six languages at 288 and 358 dp with both M and L reader type. Let fonts, images and layout settle before measuring. Check text bounds, label-to-paragraph clearance, lower marks and footer position. Compare screenshots of the label region with and without clipping enabled to detect lost glyphs.

On a device, repeat with Ram Stuti 1.8 (both labels), Ramcharitmanas chapter 1 index 9 (Vishnu frame) and the Gajendra passage (Telugu). Inspect the actual PNG and reader at enlarged system text. Browser measurements do not establish native glyph rendering.
