# Regional meanings in reading order

Size is the number of passages in an active library entry. Work from the lowest
positive count upwards, breaking ties by stable ID. This ordering is for editorial
work only. Keep the library order, routes, bookmarks, reader positions and
recitation lines as they are.

## Draft coverage

| Reading group | Titles | Passages | New meanings | New instruction blocks |
| --- | ---: | ---: | ---: | ---: |
| One to four passages | 15 | 50 | 200 | 12 |
| Five passages | 15 | 75 | 300 | 8 |
| Six passages | 4 | 24 | 84 | 4 |
| Seven passages | 6 | 42 | 154 | 0 |
| Eight passages | 19 | 152 | 592 | 0 |
| Hanuman Chalisa | 1 | 43 | 86 | 0 |

Hanuman Chalisa, Kunj Bihari Aarti, Jai Ganesh Deva and Saraswati Aarti
already had Gujarati and Kannada meanings. These four readings gained Marathi
and Telugu. The other 56 readings gained all four languages. Across 60 titles,
386 passages now have 1,544 regional meanings, including 128 existing ones.
All six sets of practice instructions have four translations each.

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
  dynamic grammar in six-language `pick` calls. Unlisted labels, longer texts,
  commentary and other content can still use existing fallbacks.
- From `mobile`, run `node --import tsx scripts/regional-reading-order.mts 9`
  to verify the current groups and print the nine-passage group. Omit the number
  for all later groups. Extend the edition resolver and the checked upper bound
  in `scripts/regionalEditions.ts` together when completing a group.
- Run `node --import tsx --test src/data/__tests__/searchIndex.test.ts` to check
  every regional meaning against its indexed title, chapter and verse offset.
  Saraswati Stotram has three chapters whose verse offsets each start at zero.
- Compare each edited source record with main after excluding only newly added
  regional fields. Verify search, text and image shares, speech and method steps.
  Check compact iOS and Android screens, both reading sizes, larger system text,
  language changes, saved progress, offline reopening and Back on real builds.
