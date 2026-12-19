# Katha Vachan regional review

The four editions are Gujarati, Kannada, Marathi and Telugu. Each has 93 titles,
279 narration paragraphs and 93 reference notes. The Hindi chapters remain the
source of the quotations, passage identifiers and verse positions.

## Four-language comparison, 19 December 2026

The second comparison covered every title, paragraph, reference note and
citation across the 19 chapters. Compared with `8befc64ce`, it changed
19 of 372 titles, 396 of 1,116 paragraphs and 113 of 372 notes. The 22 quoted
passages still come from the Hindi manuscript at their original positions.
Verse destinations and saved chapter and story coordinates are unchanged.
The comparisons below record the first pass and its earlier CI observations.
The PR checks at the current head supersede older run results.

| Additional material | What was checked in Gujarati, Kannada, Marathi and Telugu |
| --- | --- |
| Bhagavat Saptah | All 36 stories across seven days. Compared the 50 titles and 57 narration blocks per language with the short English telling and Hindi context. Corrected Uttara’s plea, Bharata’s fawn, Ajamila calling his son, Gajendra’s trunk, the shelter of Govardhan, Akrura’s vision and Sudama’s gift. Kept all 21 shlokas on the recitation path. |
| Sanatan Parichay | All 13 lessons, 39 pages and 89 paragraphs per language. Checked the questions, definitions, teaching captions and examples, including both lists of avatars. Checked the compiled text, search results, read-aloud scripts and page and lesson shares. |
| Kundali and guidance | All 360 reading and care pairs, the 18 modifiers and 517 older benefit and caution bullets. Rechecked the report, periods, transits, personal Rashifal, Prashna and the bilingual keys for all 108 decisions. One decision is a fallback outside the current 107 selections. |
| Library and Search | Checked all 177 library titles and descriptions, full and short filter names, and the 13 Saptashati chapter cards against the reader headings. In each of the six languages, the title and detail line of all 280 indexed sections matched the right item at the highest search rank. These include 160 visible library entries. All 22 deity names also matched. |
| Reading progress | Checked saved positions, the next unread passage, completed readings, starting again and reset or undo. The location uses the source’s two coordinates and its own unit names. The saved place, read marks and completed readings keep their original meanings. |
| Home and family records | Checked titles, descriptions and actions on all nine Explore more cards in all six languages. Checked birth stars, lunar birthday captions and short dates. Catalogue deities use the selected language in the family record and its export preview. Names entered by families keep their original spelling and script. |
| Other copy | Reviewed usage of the 2,975 exact label pairs and 218 message templates, including singular forms, local digits, dates, counters, names, accessibility labels and sharing. Confirmed a translation for all 1,243 direct literal calls found in components, screens, Panchang and utilities. The scan excludes dynamically constructed inputs. |

The English thirty-three deities caption appeared over an empty illustration
in iOS run 50464013794. The simulator log reported that the background
session could not create a download task. All 26 published images matched
their manifest hashes. Lesson illustrations now opt into the foreground
iOS session. The native resume and search checks inspect the zoomed
pictures for an empty frame. The Katha journey uses short scrolls to keep
the four-line quotation and the Gita link between the fixed bars.

### Source differences and limits

- The Hindi and English tenth-house text also attributes directional strength
  to Saturn there. The calculation in `grahaReading.ts` assigns it to the
  seventh house. The regional tenth-house reading omits the conflicting claim.
- In the thirty-three deities, directions, grahas and avatar lessons, the
  original text refers to controls absent from the current illustrated reader.
  The translations refer to its visible groups, legends and lists. The original
  Hindi and English text and the existing labels painted into the art are intact.
- Namkaran’s share preview mentions its five-name limit. Closing the sheet
  or changing the shortlist clears the choice to include names on that share.
  The name data, birth details, clipboard value and release gate retain their
  existing behaviour.
- This comparison covers the material in PR #860 and the related Saptah
  narration. It does not certify the entire #849 translation archive.
  Independent language and Jyotish review remain separate from these checks.

## First editorial pass

The whole collection has structural coverage. That checks script, story order,
quotation identity, verse placement and numeric locators. It cannot establish
the meaning or fluency of a translation.

| Story numbers | Review in all four languages |
| --- | --- |
| 01–93 | Narration and reference notes compared with the Hindi manuscript in all four languages |

For each story compare the narrator, speaker, action, sequence and concluding
point with the manuscript. Check names, idioms and reference descriptions in
context. Preserve the original quotation, chapter and story coordinates.
Record the story numbers only after reading all four versions.

For 39–45 the comparison included Bharata’s absence, Hanuman’s speech,
Tara’s warning from Angada, the thirsty search party and Svayamprabha,
Sampati’s relationship to Jatayu, the crow and the chudamani, and the end
of enmity after the war. Corrected changes of speaker and kinship, mistaken
names, and reversals such as hunger for thirst and fire for water.

For 46–48 the comparison covered Devavrata's two linked renunciations,
Draupadi's question about whether Yudhishthira had first lost himself, and
Vikarna's reasoning after the elders stayed silent. Rewrote all four editions
to correct changed subjects, reversed agency, wrong kinship and outcome, while
retaining the cited Adiparva and Sabhaparva coordinates.

For 49–51 the comparison covered the army versus an unarmed Krishna and
Arjuna's charioteer request, Krishna's peace mission and Satyaki's warning,
and Kunti's meeting with Karna, including the debts to Radha and Duryodhana
and the promise concerning her four other sons. Rewrote all four editions
to correct reversed agency, wrong names and outcomes such as “kill” versus
“not kill”, while retaining the cited Udyogaparva coordinates.

For 52–54 the comparison covered Yudhishthira hearing Nala's life after
believing his own loss unmatched, Damayanti recognising Bahuka through food,
their children and shared habits, and Savitri following Yama while securing
the boons that require Satyavan's return. Rewrote all four editions to correct
changed speakers, identities, kinship and outcomes while retaining the cited
Vanaparva coordinates.

For 55–57 the comparison covered Bhima meeting his elder brother Hanuman after
failing to move the tail, the half-golden mongoose's measure of the hungry
family's gift, and Yudhishthira refusing heaven rather than abandon the living
dog in his care. Rewrote all four editions to correct changed kinship, subjects,
animals and outcomes while retaining the cited Vanaparva, Ashvamedhikaparva
and Mahaprasthanikaparva coordinates.

For 58–60 the comparison covered Vasudeva carrying the sleeping child across
the Yamuna and returning empty-handed to prison, Yashoda seeing the worlds in
Kanha's mouth before maternal love returned, and the Nagapatnis seeking mercy
after Kaliya's defeat so his family could leave and Vraja could recover the
river. Rewrote all four editions to correct subjects, names, body parts and
outcomes while retaining the cited Bhagavata passage coordinates.

For 61–63 the comparison covered the hungry cowherd boys being turned away
from the yajna before the yajna-patnis brought food, Uddhava arriving in Braj
as Krishna's messenger and leaving with the wish to become a roadside vine,
and Rukmini choosing Krishna, sending her own practical rescue plan and
receiving his assurance. Rewrote all four editions to correct garbled names,
subjects, pronouns, actions and outcomes while retaining the cited Bhagavata
passage coordinates.

For 64–66 the comparison covered Parikshit using his final seven days to ask
what a dying person should hear and remember, Dhruva's desire changing after
the divine appearance and conch touch, and Prahlada asking for freedom from
desire before seeking release for the father who persecuted him. Rewrote all
four editions to correct changed subjects, the conch and cheek, speaker intent,
kinship and outcomes while retaining the cited Bhagavata passage coordinates.

For 67–69 the comparison covered Ambarisha preserving both the Ekadashi parana
and his guest's meal, Bali offering his head for Vamana's third step, and
Narada identifying the devotional absence behind Vyasa's dissatisfaction.
Rewrote all four editions to correct garbled ritual terms, names, subjects,
sequence and outcomes while retaining the cited Bhagavata passage coordinates.

For 70–72 the comparison covered Shiva accepting the poison before the nectar
appeared, Parvati choosing and sustaining her own tapas through the seasons,
and the gatekeeper child keeping his mother's instruction before receiving
the elephant face and leadership of the ganas. Rewrote all four editions to
correct garbled names, materials, relationships, actions and outcomes while
retaining the cited Bhagavata and Shiva Purana passage coordinates.

For 73–75 the comparison covered Ganesha treating service and circumambulation
of his parents as the pilgrimage, Bhagiratha repeatedly seeking help until the
Ganga reached his ancestors, and hunter Gurudruha consciously lowering his bow
after the night's unknowing worship. Rewrote all four editions to correct
changed names, subjects, body parts, actions and outcomes while retaining the
cited Shiva Purana and Valmiki Ramayana passage coordinates.

For 76–78 the comparison covered Brahma praising Yoganidra so Vishnu could
awaken against Madhu and Kaitabha, the gods' radiance and weapons forming the
Goddess who faced Mahishasura, and her answering each of his changing forms
before ending the half-emerged asura. Rewrote all four editions to correct
changed names, speakers, weapons, anatomy, sequence and outcomes while retaining
the cited Durga Saptashati passage coordinates.

For 79–81 the four editions were compared with Durga Saptashati retellings
in chapter 17. Restored the gods' request for help in a future crisis, the
Goddess present as sleep, hunger, memory, compassion and contentment in all
beings, and the prayer for beings yet to be born. Preserved the titles,
refrain and passage numbers. A second pass through 73–78 corrected agreement,
the doe's pledge, and the male buffalo in the sculptural scene.

For 82–87 the comparison covered Nachiketa choosing shreyas over preyas,
Jabala's answer and Gautama's request for samidha, Maitreyi's share in
knowledge, Uma identifying the yaksha as Brahman, Gargi asking what space
itself is woven into, and Bhrigu's inquiry from food to bliss. Restored the
speakers and the distinction between Brahman and Brahma. Checked the names
of the Upanishads and the parallel passage for Maitreyi.

For 88 and 90–93 the comparison covered Bhishma's response to Yudhishthira,
the sages rising for Shuka and the time to milk a cow, Savitri knowing
Narada's warning when she went to the forest, Dhanvantari's nectar vessel
and the extra place in Kabir's prayer. Corrected the reversal of Savitri's
knowledge in Kannada, Marathi and Telugu. Preserved the distinction between
the occasion for hearing a story and the events it describes. The kitchen
scene remains explicitly imagined. Checked the last story's three paragraphs
and reference against the manuscript. Its doha is still inserted from Hindi.

## Conditional and data-driven text

- The Daan entry and ledger now localize saved tithi stamps, civil month
  headings and the labour category without modifying saved data or CSV.
- All nine graha reference descriptions and keyword lines have regional text.
  In the explorer, report and Mahadasha guide, regional narrative text is
  matched against the bilingual reading and its existing placement facts.
  The age, review and calculation rules are unchanged.
- Translated all 18 applicable narrative clauses in each language. Seven
  grahas have lordship, six have combustion and five have retrograde clauses.
  Rahu and Ketu have none.
- Personal readings have 360 of 360 distinct lead and care pairs translated in
  all four languages. Saturn now covers all twelve houses at all four strengths.
  The focused test checks the house and advice with and without modifiers, plus
  consent in partnerships and asking for help with isolation.
- Rahu and Ketu each have one distinct reading and advice per house, matching
  the source across all four strength buckets. Tests check all 24 positions,
  house names, absence of extra modifiers and Kannada spelling.
- The explorer and compiled graha cards now translate all 16 types of counted
  reasons. Both source strings must match the original card before applying the
  translation. In the explorer, the expanded explanation also localizes the
  placement and lordship lines. Checked all 16 types across 144 synthetic chart
  configurations with the production reading builder. The browser checks now
  open the Saturn explanation as well as the Sun, Moon, Mars, Mercury, Jupiter, Venus, Rahu and Ketu.
- All twelve Sun houses cover all four strengths. The test checks each
  core reading and advice, and that lordship is the only modifier added.
- All twelve Moon houses cover all four strengths. Tests check the distinct
  readings and advice, lordship, combustion and the absence of a retrograde
  clause. The browser fixture checks the seventh house and the advice about
  temporary distance in a relationship.
- All twelve Mars houses cover all four strengths. Tests check the graha,
  house, distinct readings and advice before and after lordship, combustion
  and retrograde clauses. The eleventh house browser example checks that
  disagreement with a friend need not become a matter of ego.
- Checked all twelve Venus houses and four strengths with and without
  lordship, combustion and retrograde clauses. The browser example checks
  the fifth house and the advice to practise even a natural talent.
- Checked all twelve Jupiter houses at each strength with all applicable
  clauses. The browser example checks the ninth house and continuing
  practice when answers are hard to find.
- Mercury now covers all twelve houses at all four strengths. Its third
  house browser example checks following through on an idea. The table
  requires every graha, house and strength at compile time. The 360 pairs
  per language are 336 strength-specific pairs and 24 lunar node pairs.
  Previously saved or otherwise different source text still takes its
  existing rendering path.
- Compared all 12 short and long house topics to BHAVA_PLAIN in Hindi and
  English. Added both the bare and numbered forms for the explorer, place
  summary and ruled houses. Translated the empty-house heading, both notes
  and each generated line with the lord and its actual seat. Changed saved
  wording keeps its original rendering path.
- Covered all seven basis node types in the shared report chips. Preserved
  the direction of friendship, yoga identifier, optional transit fields,
  ordered aspects and date boundaries in Indian time. Checked both sides
  of midnight. Added browser checks for the third topic and open sheet.
- Compared the Mahadasha guide's 27 lesson words and 27 explanations, 12
  fixed passages, nine graha introductions and nine period themes in all
  four languages. Checked every offering, service item, cause, attached
  note and practice caution against the paired sources. The guide now
  looks up paired lists and splits the translated significators into chips.
  The test builds all nine lords' guides and checks the actual emitted pairs.
- The house browser run passed the third topic and sheet text checks.
  Large screenshots showed the list during the sheet transition. Disable
  animations for the screenshot to capture the settled sheet as well.
- Compared current and upcoming guide text against the Hindi and English
  composer. Reused the calculated ages, previous and current lords, rounded
  spans and Indian dates. Covered step summaries, house and sign detail,
  all five questions and answers, including both node weekday traditions,
  practice instructions, dates for subperiods and guide accessibility text.
  Left the mantra and its pronunciation untouched. Exercised all seven sign
  strength forms for the guide and matching full lines on graha cards.
- Compared the three chart help sections, report introduction, planet
  names, retrograde note, karakas, friendships, tones and practice panels.
  The regional mantra row retains the original words with a localized
  repetition count. Translated spoken labels for the explorer, card list
  and practice actions. The browser now checks the exact regional Done
  labels and opens the chart help. Inspected all four large-text 390 px
  third-house screenshots from 4ea437d after the transition settled.
- The separate legacy GRAHA_BHAVA_READINGS table contains 517 benefit
  and care bullets across 108 graha and house combinations. Compared and
  translated the 174 bullets for all twelve houses of Sun (58), Moon (59)
  and Mars (57) against both sources. Only load this table on the older
  reading path. Check the stored wording in both languages before using it.
  Tests cover individual report bullets, the first caution used in the guide,
  regional script, Kannada shaping and changed saved text. Inspected the
  chart help sheets at 390 px in all four languages on 8fa3ee4.
- Compared the remaining 343 benefit and caution bullets against the Hindi
  and English readings for Mercury (58), Jupiter (60), Venus (54), Saturn
  (56), Rahu (58) and Ketu (57). All 517 positions in each language have
  now had a direct comparison. No placements remain in either reading table.
  Expanded renderer tests to check the exact spoken Done label in all six
  languages at both sizes, the older card and all five guide steps in the
  four regional languages, including the unchanged mantra.
- The compiled report has its own dynamic paragraphs in addition to the
  graha cards. Compared the chart summary, snapshot, Lagna and Moon
  paragraphs, 12 sign qualities, 27 birth stars and their qualities, 12
  house topics and all six life areas for each of the three age bands.
  Translated the dated Saturn observations for an adult or adolescent,
  including both dhaiya conditions, and the position-only child reading.
  The Gochar screen shares the six paired transit readings. Confirmed the
  266-character English first-phase source was falling through the previous
  lookup length limit. Lookup now uses the longest actual source pair.
  The regional display and accessibility projection leaves the original
  chart, bilingual report and warned export unchanged.
- Compared the remaining Vimshottari paragraphs against both sources. This
  covers all nine lords, the three relationship types for general and child
  readings, the same-lord case, each parent's observation, current flags,
  dates, ages, balance at birth and the closing caution. Matched the Dasha
  tab's separate placement and sub-period reading, dates, durations and
  accessibility labels. Kept both progress bars and guide actions.
- Compared the five Lagna lord house classes, conjunctions, separations,
  retrograde exceptions, dignity readings and five named yogas with the
  combination engine. Included both child cautions, mutual exchanges and
  the alternative Dhana placements. Only present the report's own selected
  combinations in order and retain their degree and minute values.
- Compared the six Rashifal areas and all 18 readings and small steps.
  Matched the sign-only and personal lead, summary, Moon and Lagna evidence,
  period notes, running lord, and three public guidance rows in all four
  languages. Kept the public share path free of birth-derived fields. Added
  component checks for opening every area and its evidence in each language.
- Checked the Gochar transit table, upcoming sign changes and three
  weekly outlook tones. Added regional spoken labels and the nine Tara
  names without changing transit times, positions or the selected tone.
- Compared the nine Prashna purpose names and questions and all 61
  distinct general and selected question, action and caution pairs. Checked
  the 13 guidance themes, four tones, 12 house connections, parent
  variants, protected subjects and timing caveats against both sources.
  Localized the purpose picker, age gates, accessibility labels, as-of
  dates, practice notes and conditional summaries. The focused harness
  exercised 40 theme and tone combinations on synthetic charts. It keeps
  the bilingual guidance and the warned sharing model intact.
- The protected Android export on de83f77 flagged a duplicated yoga
  interpretation in the global labels. Removed the duplicate source
  strings and keyed the four editions by the original five yoga IDs.
  The regional yoga and guidance data now use the same JSON path as
  other protected content. Checked both with disposable keys locally.
  The protected Android Hermes export passed on 15948f6 (73 parts,
  159 marked thumbnails, 438 research URLs and patterns excluded).
  The data test then identified missing translation provenance. Recorded
  the exact bilingual source files and selection rules at that revision
  as translation inputs. They are not independent textual authorities.
  The Jyotish source verification flags stay false.
- Compared the expanded Prashna evidence with prashna.ts, including
  count and polarity, house lords, occupants, significators, dignity,
  retrograde, periods, relevance, current and dated transits. Matched the
  six adult phase topics and all 13 question choices, five tones, 108
  decision text pairs, natal and period support, competing evidence,
  aspects, obstructions, next-period changes and the limitation text.
  Checked ordered basis labels, spoken titles and dates. The synthetic
  phase matrix hit all five tones and both next-period transitions.
  Separate component tests cover opening and closing the evidence.
- Compared the eight Guna Milan explanations, classification names,
  bands, warning and cancellation cases, unknown-time wording and
  share privacy notice. Matched all 27 birth stars and 12 signs to the
  same names used for the report. The finding label now uses the koota
  name instead of the lower-case internal ID. Checked 11,664 synthetic
  longitude pairs for the four score bands, both Bhakoot outcomes, Nadi,
  and privacy of the score-only share model. Added four-language screen
  tests for the saved form, finding, expanded Tara row and share preview.
- Compared the loading, retry and privacy messages for chart, report,
  transit, question and Moon-sign guidance. Checked both forms of the
  share title and caption for each sign, plus both saved-person limits.
  Kept the stable English person and date controls and the civil date key.
  The displayed month, weekday and chip text use regional spellings.
  The chip check caught a missing anusvara in Kannada November. Rechecked
  all 48 regional months and 28 weekday labels. Preserved the separate
  Latin directory names. Refined the ninth-house Telugu Mars advice
  against the English distinction between conviction and imposition.
- Compared the Hindi and English meanings of all 17 development names
  across the 27 Namkaran shards. Added the four readings inside the
  seven nonempty shards, preserving the original spellings, copy value,
  Latin pronunciation and Sanskrit roots. Rebuilt the count index with
  identical output. Checked the 108 cells including all four dual sounds
  in Shravana, the 17 meanings, nine-cell sign groups, the two privacy
  messages and the share allow-list with and without names. Only literal
  sounds change script. The convention and corpus remain unverified
  development fixtures, with the release gate unchanged.
- The eb71c88 enlarged Android check stopped at setup. Both Maestro's
  hierarchy and step 008 screenshot show a Pixel Launcher failure dialog
  over the loaded language sheet. The new swipe is still unverified.
- Compared the three short Sade Sati phases with Gochar, the no-phase
  subtitle and the three Jyotish lessons. Revised the four sets of cards,
  especially the distinction between the birth Moon and a birth star and
  how the eight scores are calculated. Checked the chart's create and edit
  prompts, date and clock controls, Moon-sign selection, named and anonymous
  readings and previous and next day labels against the source. Latin sign
  names and the stable English navigation and calendar selectors remain.
- Compared all 27 yoga and 11 karana names. The date header now composes
  the weekday, lunar month, leap marker, fortnight and tithi separately.
  The civil calendar uses the same regional months as the birth picker.
  Exercised 30,240 synthetic header combinations across six languages,
  including ordinary and leap months, and preserved the Hindi and English
  output. These combinations test formatting, not the astronomical solver.
- Compared the Sanatan index, its 13 names and titles, empty, retry, saved,
  resume, count and duration states. Search accepts the displayed name and
  title while retaining exact lesson-page matches. Tested the four native
  Swastika queries, an empty result and Maitreyi on page three. The iOS
  eb71c88 log showed the search tap at y=98 under the fixed header and
  step 098 showed page one. The flow now locates the field below the
  language switch and verifies the query before selecting the lesson.
  The Android launch helper checks for scrolled Home before scrolling back.
  On iOS only a still-visible language step can receive a second attempt.
  YAML and recorded hierarchy checks passed. In the 46b3eb1 Android
  enlarged run, two complete language and size passes reached the legend.
  The third Settings visit scrolled to the bottom (step 221) without
  finding Language. Start from settings-back as in the regional search
  flow, then find the same Language control. Device reruns remain pending.
- Compared the three Panchang day notes in all four languages with the
  Hindi and English sources. Kept the original moonrise, afternoon span
  and dawn cutoff, including the cases where no note can be shown.
  The Sankashti card uses the original 12 month names and the leap-month
  form of Ganapati, each with and without the Tuesday Angarki qualifier.
  Compared all 26 title pairs, the five timing exceptions, 23 distinct
  occasion labels and the four night watches. Checked the pre-sunrise
  title, the four sets of 12 dates that cross midnight, and both the
  long and short month names. No observance rules or calculations changed.
- Compared all 22 regional and tradition names, their 22 examples, the
  five group names, saved and empty states and the category and library
  counts. The list search accepts the displayed title, deity or region
  alongside its existing Hindi and English terms. The active and available
  counts still come from the selected calendar set.
- Compared the seven Pitru relations, month, fortnight and lunar day
  labels. The picker, date confirmation and saved caption use the same
  names. Exercised all 360 rules per language, including both endings of
  the fortnight. Personal names, date solving and stored values are unchanged.
- Compared the 13 Muhurat occasions, three groups, eight directions, 12
  exclusion reasons, two grades, seven Choghadiya names, seven Hora rulers
  and nine Tara names. Checked the regional weekdays, stars, signs, full
  months and shortened dates across the detail, follow and share paths.
  Local tests exercised 336 Panchang shares and 4,368 Muhurat texts and
  captions. Checked the remaining headings for practice, vows and Katha,
  the two Gita chapter links, the advance reminder's off state and Home
  category labels.
- The component run on 4673f94 expected a Hindi sentence in Gujarati and
  Kannada scripts for the Sanatan count, and older November abbreviations
  in two share tests. Compared the exact rendered strings with the source.
  The revised tests cover all six languages, including the full dated
  message, city, worship time and note. Inspected the four Large Saturn
  sheets and reading guides at 390 px in browser run 49818064230.
- In native run 49818064278, both iOS size jobs tapped the current
  English value instead of the radio option (step 232). Android enlarged
  swiped in the fixed controls in Kannada (step 424), and Android search
  scrolled past North to the last legend entries (step 088). Checked the
  logs, screenshots and hierarchies. Target the radio by field and name,
  swipe within the page and recover the first legend row before checking
  both ends. Kept both Pitru ledger checks and the launch reveal guard.
- On 98d46f6 all five Android Sanatan cases and standard iOS passed.
  The six-language hub, Pitru picker and both dated share suites passed.
  The remaining component failure also occurs on main at 7b63c1d. The
  library now opens chapter lists immediately while still deferring
  whole readers. Main's retry test expects the list to stay closed until
  both reads finish. The same assertion fails on main in run 49825685556
  and in the PR integration run 49861622321. Editing those lines on this
  older branch conflicted with main on 14ee55a. Restored the original
  assertions and retained the separate check for three reads before the
  chapter tap. The base test and the current library contract still need
  reconciliation.
- Compared 41 reader and guided drawing labels, three share labels and
  three default headings in Gujarati, Kannada, Marathi and Telugu. Reviewed
  all 39 page headings. One uses the existing Ganesha title and one is
  a language-independent sum. Added the other 37 pairs and matched the
  displayed headings to their original pages. Preserved both original
  search languages and the numeric and Roman-script aliases.
- The first pass covered the remaining Katha and Kundali rows. Later runs
  exposed offscreen taps in enlarged text. The language selector now allows
  wider options as system text grows. The native journeys scroll the target
  into the reader or sheet viewport before tapping it. A full Katha run
  checks the saved position and requires 16 captures across the four languages
  and two sizes.

## Other review

- Run the regional Katha Maestro journey on a native device. Check wrapping,
  citation targets, bookmark and share text, and read-aloud voice selection.
- Native editorial sign-off is separate from the comparisons recorded here.
