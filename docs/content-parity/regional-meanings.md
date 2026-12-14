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
| Hanuman Chalisa | 1 | 43 | 86 | 0 |

Hanuman Chalisa already had Gujarati and Kannada meanings. This draft adds
Marathi and Telugu. The other groups have new prose in all four languages.
The total is 672 regional meanings across 168 passages, including the 86 existing
ones. The five sets of practice instructions have four translations each.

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
- From `mobile`, run `node --import tsx scripts/regional-reading-order.mts 6`
  to verify the current groups and print the six-passage group. Omit the number
  for all later groups. Extend the edition resolver and the checked upper bound
  together when completing a group.
- Compare each edited source record with main after excluding only newly added
  regional fields. Verify search, text and image shares, speech and method steps.
  Check compact iOS and Android screens, both reading sizes, larger system text,
  language changes, saved progress, offline reopening and Back on real builds.
