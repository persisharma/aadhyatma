# Śrīmad Bhāgavatam Sanskrit edition

The offline edition contains 335 chapters in 12 skandhas and 14,104 numbered
Sanskrit verses or prose passages. Romanization is generated mechanically from
Devanāgarī. The six earlier readings retain their original meanings and
commentary. The full reader presents the Sanskrit text in the supported
reading scripts. The source payload contains no modern translation, commentary
or website artwork.

## Text sources and attribution

- The primary Sanskrit witness is [Sanskrit Sahitya](https://www.sanskritsahitya.org/srimadbhagavatam/).
- Some chapters use [Sanskrit Wikisource contributors](https://sa.wikisource.org/wiki/श्रीमद्भागवतपुराणम्)
  through [Vaidhika Dharma](https://www.vaidhikadharma.org/puranas/bhagavata/).
  The relevant JSON lists its chapter URL and [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)
  attribution. Changes include extracting the Sanskrit from the page, keeping
  speaker cues with their passages, presenting the number separately, and
  adding mechanically generated Romanization.
- [Vedabase 9.5.28](https://vedabase.io/en/library/sb/9/5/28/) supplies the Sanskrit
  closing verse missing from the primary chapter.
- [GRETIL](https://gretil.sub.uni-goettingen.de/gretil/corpustei/transformations/html/sa_bhAgavatapurANa.htm)
  is a comparison witness. Its transcription is used for cross-checking.

The import compared chapter coverage and numbered passages against GRETIL. The
chapter tables agree on 12 skandhas and 335 adhyayas. Recensions and digital
editions can number speaker cues, prose and multiple stanzas differently. For
example, GRETIL 3.31 ends after verse 21 and files more of the passage under
3.32, whereas the primary edition has 48 verses in 3.31. The importer splits
1.18.40 and 10.83.26 out of combined source rows and corrects the printed 28
between 17 and 19 in 10.32. For 4.21 it follows the [Vedabase numbering](https://vedabase.io/en/library/sb/4/21/45/)
of the recited verses, attaching Maitreya's speaker cue to verse 45.

Rebuild from saved chapter HTML with `mobile/scripts/build-bhagavatam.py`.
The generator checks the chapter grid and sequential references before writing
the offline payloads. Each output records the source page hash and acquisition date.
These records are authoring inputs. `mobile/readerContentTransformer.js` strips
the source blocks and Katha Vachan story URLs before Metro compiles the app.
The offline credit for the 44 Wikisource chapters retains the contributor name,
CC BY-SA 4.0 designation and adaptation note. Review licence compliance before
release. The reader uses only canonical verse numbers for in-app navigation.

From mobile, run `node scripts/check-reader-bundle.cjs <export-directory>` on
the iOS and Android exports. The check looks for the reader and credit in
compiled output, then rejects the editorial URLs, including duplicates from
sibling collections. Functional app endpoints remain outside this check.

Remaining editorial review is a verse-by-verse assessment of the witness
variants. Native reader, share and accessibility checks on iOS and Android
are required before release.

## Chapter index

The Hindi and English topics are short editorial navigation labels. The subject
order was checked against the twelve [canto indexes](https://vedabase.io/en/library/sb/)
and the local edition’s chapter counts. The labels do not change verse text,
reader titles, search keys, credits, or the six selections. Other reading scripts
use the same transliteration path as Katha Vachan.

All twelve skandhas have distinct offline thumbnails. Chapter rows currently use
existing paintings of principal figures, places and scripture. Repeated paintings
and general manuscript images remain an artwork gap under RULEBOOK §3. Replace
these with reviewed chapter scenes as they become available. Keep the miniatures
offline and the source links in editorial records only.
