# Regional meanings in reading order

Size is the number of passages in an active library entry. Work from the lowest
positive count upwards, breaking ties by stable ID. This ordering is for editorial
work only. Keep the library order, routes, bookmarks, reader positions and
recitation lines as they are.

## Meanings in the app data

| Reading group | Titles | Passages | New meanings | New instruction blocks |
| --- | ---: | ---: | ---: | ---: |
| One to four passages | 15 | 50 | 200 | 12 |
| Five passages | 15 | 75 | 300 | 8 |
| Six passages | 4 | 24 | 84 | 4 |
| Seven passages | 6 | 42 | 154 | 0 |
| Eight passages | 19 | 152 | 592 | 0 |
| Nine passages (including one alias) | 9 | 72 | 270 | 0 |
| Ten passages | 2 | 20 | 80 | 0 |
| Twelve passages | 5 | 60 | 216 | 0 |
| Thirteen passages | 2 | 26 | 104 | 48 |
| Hanuman Chalisa | 1 | 43 | 86 | 0 |

Passages are counted once per source. Ram Aarti and Ram Stuti share the same
nine passages. Both routes are checked, so the catalog check reports 78 entries
and 573 passage positions. There are 77 distinct readings with 564 passages and
2,256 regional meanings.

Hanuman Chalisa, Kunj Bihari Aarti, Jai Ganesh Deva, Saraswati Aarti, Om Jai
Jagdish and Om Jai Shiv Omkara already had 170 Gujarati and Kannada meanings
in total. These six readings gained Marathi and Telugu. The other 71 readings
gained all four languages. All 18 instruction blocks have four translations each.

The two shortest Gita Saar themes, fear and anxiety
and success and failure, add 16 summaries in four languages. Use the theme ID
and Gita reference together, since a single verse can have different summaries.
The original Gita verse and meaning remain independent. These 64 new meanings
are additional to the 2,086 new fields in the complete readings.

## Remaining meanings in the offline edition

All 33,023 remaining sourced passages have four languages available in the
offline edition. The 61 groups are ordered by the size of the source reading. The
editor shows only the 131,727 missing fields. It leaves the 365 existing
regional meanings in the app untouched.

| Reading | Passages | Gujarati | Kannada | Marathi | Telugu |
| --- | ---: | ---: | ---: | ---: | ---: |
| Other 59 groups, including Gita and Gita Saar | 3,573 | 3,380 | 3,401 | 3,573 | 3,573 |
| Ramcharitmanas | 6,161 | 6,161 | 6,161 | 6,161 | 6,161 |
| Valmiki Ramayana | 23,289 | 23,289 | 23,289 | 23,289 | 23,289 |
| Additional meanings | 33,023 | 32,830 | 32,851 | 33,023 | 33,023 |

These counts exclude the 580 passages already covered in the app data above.
They cover the supplied meanings, including the 18 Bhagavatam selections.
Commentary and standalone narratives have a separate review set below.
Verses without a source gloss stay unchanged. Katha Vachan uses the separate chapter editions described below.

## Additional prose and captions

The app data contains 626 bilingual pairs with 2,438 regional fields.
These cover Gita chapter and theme titles, 111 festival titles, Aarti headings,
comic speakers, navigation and 226 pairs for Sanatan Parichay. The 18 selected Bhagavatam
commentaries add 72 more fields. Numbered captions require matching references
in both editions and keep the source digit style. Recitation uses a separate path.

The `regional-prose` directory alongside this guide contains 7,381 exact source
pairs with 27,184 additional machine-assisted translations. These comprise 6,211
Gujarati, 6,211 Kannada, 7,381 Marathi and 7,381 Telugu fields. They include
Gita commentary and summaries, Bhagavat Saptah narration, Gita Saar stories,
Vrat, Daan and Pitru prose, puja guides, temple histories, Panchang descriptions,
Suvichar and more. Previously authored Gujarati and Kannada stories and comics
remain in use. The two comic readers select Marathi or Telugu only when the whole
edition resolves. Check each of the 19 children's stories and both comics with
the art and balloons on a device before release.

The editor command below also exports readable JSON under `prose/`. Each record
includes the section, source ID, exact Hindi and English text, regional drafts
and any numerical discrepancies. Source IDs help locate originals. Matching uses
the complete source pair, including paragraph boundaries. The HTML editor and
verse importer only handle verse meanings. For reviewed prose, add the checked
language under that pair in `mobile/src/data/regional-prose` and remove it from
the draft inventory. Keep other editions intact. Update checksums and counts
when refreshing the compressed data. Recheck every projected reader with
`node --import tsx --test scripts/regionalProse.test.cjs`.

## Production edition

Metro runs `node --import tsx scripts/build-regional.mts` for a production export.
Use a checkout containing `mobile` and the three directories `regional-drafts`,
`regional-prose` and `regional-review` beside this document. The compiler verifies
the manifests, source glosses, language fields and review decisions, then reads
back every field through the mobile decoder. A changed verse source, a conflict,
a stale correction or an unresolved flag fails the build.

The generated module contains compressed translations and a binary lookup
directory. The key includes the content type and both source texts, including
paragraph boundaries. The compiler checks for collisions. The directory also
recognizes Valmiki's existing one-sided gloss fallback. Existing native fields
win. New prose with a different source pair misses the lookup and uses the
existing reader fallback. The edition travels with the bundle. There is no
network request, persisted copy or dependency on a new native module.

The reader opens the directory on first regional lookup, expands one language
in 32-entry pages and retains up to eight decoded pages. Test from `mobile`
with `node --import tsx --test scripts/regionalEdition.test.cjs`. Run the
production export and check the resulting bundle separately on each platform.

## Translation review

IndicTrans2 translated supplied English glosses locally. For 5,805 Hindi-only
passages and 47 Hindi-only Gita commentaries, it used an English intermediate.
Valmiki closing formulas with Sanskrit alongside English use regional wording
and the sarga number from the source passage ID.

The original data records 36 numerical flags on meanings and 164 on prose.
`regional-review/decisions.json` records each decision against the original
target's SHA-256 and the two input manifests. Each row stores the part, row
index, language, paragraph index, SHA-256, reason and replacement or null.
Indices are zero-based. A copyedit addresses a separate language issue.
An equivalent reading retains the original wording when a number was spelled
out, a whole hour omitted zero minutes, a date changed order or a chapter
used Roman numerals. The compiler applies corrections in memory.

The subsequent proofreading pass is stored in `regional-review/proofreading.json`.
Each row identifies a part, row, language and paragraph, then the SHA-256 of
the text after the decisions above, the prefix and suffix lengths to retain
(in UTF-16 code units), and the replacement between them. These 2,688 edits
cover terminology, names, citations and mistranslated explanations across
all four languages. They cannot clear any of the 200 original flags. The
compiler checks the prior wording before applying each edit and includes
both files in its cache key. The Gita 18.32 test checks that the meaning
retains the distinction between dharma and adharma. The 2.14 regression checks
impermanence in the Gita Saar heading, verse meaning and commentary. The
2.47 preview and Pitru sesame label also exercise the compiled edition.
The 9.30 test checks single-minded devotion and guards against a reversed
condition in Kannada.

The seven-day Bhagavat Saptah comparison covered 50 title pairs (two per
day and one per story) and 57 narration blocks in all four languages.
The regional editions follow the short English narration structure, using
the longer Hindi telling to resolve names, speakers and actions. The review
changed 195 titles and 228 narration translations. The 21 recitations
remain on the verse path. The production test compares the complete sequence
for each story with the read-aloud script. It also checks examples from each
day, including Gajendra’s trunk and Sudama’s flattened rice.
Run `maestro test .maestro/regional-meaning-smoke.yaml` from `mobile/` on the
installed app to verify all four 2.47 meanings with the Devanagari verse.

For Valmiki 3.11.58, the regional citation follows the actual book, sarga and
passage ID. The supplied English [4-11-58] remains intact. The Gita review
separates joined citations, restores numbered lists and distinguishes the
length of a cosmic cycle from the count of cycles. The temple review covers
distances, calendar years, observance times and counts.

## Local language review

Each gzip file holds a JSON array of rows. A row contains the reading ID, source
file, zero-based index, source fingerprint, language drafts and review warnings.
The manifest lists counts by reading and language, plus SHA-256 for each part.
A zero in a language column means those passages already have that edition.
A full checkout automatically includes this draft text in Metro development
requests. No export, download or environment variable is required. A mobile-only
development checkout uses the source-only fallback. The preview index
identifies the compressed parts for each source file and checks their hashes.
Regenerate the index after a reviewed source refresh by adding
`--refresh-index` to the editor command below. To simulate the source-only fallback
in a development build, run `VEDANSH_REGIONAL_PREVIEW=off npx expo start --dev-client --clear`.

The 18 selected Bhagavatam commentaries and 18 Gita chapter titles have separate
native translations in the app data. Both source languages and the exact paragraph
boundaries identify each entry. Changing either source invalidates the match.
Narration in Bhagavat Saptah follows the prose language, while recitations
stay on the existing verse path even in read-aloud mode.

Run from `mobile/`. Choose a new folder outside the repository. This command
verifies every source fingerprint, checks that all four meanings are accounted
for, and prepares both an offline editor and a development preview.

```sh
node --import tsx scripts/prepare-regional-preview.mts "$HOME/Vedansh-review"
VEDANSH_REGIONAL_PREVIEW="$HOME/Vedansh-review/preview" npx expo start --dev-client --clear
```

Open `Vedansh-Regional-Review.html` from that folder in a modern browser.
Select a title, passage and language. Use **Next flagged** to inspect possible issues within
that reading and language. Check every meaning before marking it reviewed. Save a progress file to resume work across sessions.
A reviewer name is required to export checked edits.

The preview uses a manifest of source and translation checksums. Only development
requests can inject an external preview into the source JSON. Valmiki uses the JSON chapters
for these requests so a prebuilt asset cannot mask the edits. Release requests retain the configured corpus delivery. The development selector
has no effect on production builds. Edits in the browser stay separate
from Metro until exported and imported.

Export just the reviewed passages from the editor. Run the validation command
on the export and inspect its totals. On a clean branch, repeat with `--write`
to apply the checked rows in one operation.

```sh
node --import tsx scripts/import-regional-meanings.mts /path/to/Vedansh-reviewed.json
node --import tsx scripts/import-regional-meanings.mts /path/to/Vedansh-reviewed.json --write
```

The importer checks source fingerprints, script, existing editions, duplicates
and the two-paragraph Garud Puran structure before writing. Preserve the signed
review export with the editorial records. Reapply after regenerating source
chapters, resolving stale fingerprints against the new source. Rebuild Valmiki
assets for the target runtime and verify them when publishing reviewed edits.
The importer does not publish, change the store runtime or generate an OTA.

## Editorial checks

The source for each draft is the passage and its Hindi and English glosses in the
same JSON record. Keep each meaning with its original ID. The verse, refrain,
romanization, original glosses and any existing regional fields stay unchanged.
Attribute devotional promises to the hymn or tradition. For example, the Tulsi
prayer asks for relief from illness. Its regional glosses express that prayer
without claiming clinical proof.

Hanuman Chalisa comparison references live in the editorial fusion file under
`mobile/.translations`. The other readings still need independent regional
source comparison and all four languages need editorial review before release.
Script and fallback tests cannot establish accuracy or fluency.

## Integration and verification

- Store prose in `meaningGu`, `meaningKn`, `meaningMr` and `meaningTe`. Use the
  matching `vidhi` fields when instructions exist. Never save a display fallback.
- Pass the complete row to `verseMeaningByLang`. When adapting data for speech,
  search, Daily Bhakti or sharing, preserve the fields with `regionalMeanings`.
  Keep recitation on `verseLinesByLang`.
- For shared static labels, match the complete Hindi and English pair. Keep
  dynamic grammar in six-language `pick` calls. Unlisted labels, unreviewed longer texts,
  commentary and other content can still use existing fallbacks.
- From `mobile`, run `node --import tsx scripts/regional-reading-order.mts 14`
  to verify the current groups and print the four 14-passage titles. Omit the number
  for all later groups. Extend the edition resolver and the checked upper bound
  in `scripts/regionalEditions.ts` together when completing a group.
- Run `node --import tsx --test src/data/__tests__/searchIndex.test.ts` to check
  every regional meaning against its indexed title, chapter and verse offset.
  Check both Ram Stuti and Ram Aarti at chapter 1, passage 6.
  Saraswati Stotram has three chapters whose verse offsets each start at zero.
- Compare each edited source record with main after excluding only newly added
  regional fields. Verify search, text and image shares, speech and method steps.
  Check compact iOS and Android screens, both reading sizes, larger system text,
  language changes, saved progress, offline reopening and Back on real builds.

## Katha Vachan and dynamic interface text

The 19 chapter files named `regional-NN.json` carry 93 stories in each of
Gujarati, Kannada, Marathi and Telugu. Each story has three prose paragraphs
and a passage note. The reader inserts the 22 quoted recitations directly
from the unchanged Hindi manuscript. The chapter reference URLs in each editorial source block are removed by
Metro. Neither those URLs nor translation models ship in the reader. Titles use exact source pairs so existing
bookmarks and search previews can resolve the same wording.

The prose drafts were produced locally using IndicTrans2. Story titles were
written separately. The [review record](katha-vachan-regional-review.md)
covers all 372 regional tellings, including titles, prose and references.
Independent native-speaker review remains open. When editing the manuscript,
update its matching regional entries and run the Katha Vachan data and reader suites.
Exercise `.maestro/regional-katha-vachan.yaml` on device for the four reading
journeys. Browser component screenshots do not establish native rendering.

The positional templates in `mobile/src/utils/dynamicLabel.ts` operate on
authored copy. Names, counts and dates are substituted in one pass, preserving
literal input. The Kundali browser harness imports the same regional tables
as the development app and runs all six languages in both reading sizes.

## Sanatan Parichay

Match the complete Hindi and English page before splitting it for display.
The 226 pairs above supply 904 translations for the 39 pages and their
supporting copy, including questions, answers, definitions, examples,
legends, takeaways and links. Search preserves page indices. The illustrated
second page retains the plate and scalable legend. The full explanation and
the correct roster also go to narration and prose shares. Reading time uses
the chosen language at 150 words per minute. Keep the two Dashavatara lists
separate. Use `node --import tsx --test scripts/regional*.test.cjs` from
`mobile/` to check the production edition and preview paths.
