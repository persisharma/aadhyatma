# Ramcharitmanas editorial record

Review date 14 December 2026. Keep this file, the audit and the source blocks out of the product. No manuscript fetch, source service, generator or Python dependency is needed at build or reading time.

## Coverage

One page carries one recitation unit and its Hindi explanation. Some coupled verses share an explanation. Lettered endings share a numbered group. Counts describe this pagination, not a claim that there are 6,161 dohas. The numbered groups include sorathas. The invocations precede the numbered sequence and both Sanskrit verses after Uttar 130 are included.

| Kand | Parts | Reading pages | Last numbered group | Compared transcription lines |
|---|---:|---:|---:|---:|
| Bal | 37 | 1,951 | 361 | 3,720 |
| Ayodhya | 33 | 1,647 | 326 | 3,231 |
| Aranya | 5 | 355 | 46 | 665 |
| Kishkindha | 3 | 193 | 30 | 367 |
| Sundar | 6 | 343 | 60 | 676 |
| Lanka | 12 | 800 | 121 | 1,393 |
| Uttar | 13 | 872 | 130 | 1,329 |
| Total | 109 | 6,161 | 1,074 | 11,381 |

## Witnesses and method

- The base transcription for the text and Hindi explanations is the [seven JSON files](https://github.com/qtpjugul/ramcharitmanasData/tree/06205c45024127227b0615e3eac7354cfc5b8119). Preserve file order rather than sorting by the inconsistent numeric IDs. Reading breaks and appended aarti are not part of the continuous poem.
- Checked reading order and Hindi bhavarth against the [illustrated Gita Press Hindi edition](https://archive.org/details/shri-ramcharitmanas-gita-press-hindi) using its full searchable OCR. The text has OCR errors. Use the printed pages to adjudicate wording, not OCR substitution. The audit checks every page against a moving window. It then looks for its explanation near that passage.
- Reverse checked against the [IIT Kanpur transcription preserved by WirelessAlien](https://github.com/WirelessAlien/Ramcharitmanas/tree/a8734282b3f95648032a53447f08ad77acb2ecd4/main/data/verses). This is a secondary copy, incomplete at some openings and endings. Every line of at least 15 normalized letters was checked in the corresponding group and its neighbours. It cannot by itself establish a complete text. Also consulted [the seven-section comparison dataset](https://github.com/vocalty/akhand-ramayan/tree/main/kands) for discrepancy detection. Do not substitute its paraphrases for the sourced commentary.
- To repeat, install RapidFuzz in an editorial Python environment and run `python scripts/audit-ramcharitmanas.py /tmp/manas-witnesses --fetch`. Omit the flag to use cached witnesses. The audit pins the SHA-256 of the scan text. It folds spacing, numbering and common spelling differences only for matching. A 70% forward or 75% reverse floor locates passages, it does not certify spelling. No alignment failure remains. The lowest forward score was 83.6%. The raw digital transcription and OCR must not replace the reviewed app files on regeneration.
- Reviewed the 12 low lexical matches for Hindi meaning against the surrounding OCR. Bal has four existing shorter explanations (Ganesh, guru, sacred ash and the light dispelling ignorance) and the split explanation of manifest and unmanifest Brahman near OCR 2478. Ayodhya 34 and Aranya 85, 91, 214 and 316 (page IDs within the kand) use concise editorial explanations. Kishkindha 124 and 174 explain Angad's request and Sampati's flight. Corrected Aranya 299 on comparison with OCR 33119. Only the steadfast mind remains unmoved.
- All pages have Hindi meanings. The 18 preserved opening pages and 343 matched Sundar readings retain existing English meanings. The loader follows the sourced-meaning fallback in §11.6 for 5,800 remaining pages. The UI labels that fallback as Hindi. Regional reading scripts follow the existing conversion policy. Latin recitation lines are derived from the Devanagari with separate Sanskrit and Awadhi conventions. Existing aligned readings were reused where available. Pronunciation review is pending.

## Material corrections

- Kept the two Bal passages about Kaushik after 273 in the printed sequence. Kept the first 18 legacy pages and moved the former excerpt's closing verse to Bal 8. The old label called this a doha. The surrounding text identifies it as a chaupai. Old page 19 maps to part 2, zero-based offset 44. The five opening sorathas have their own numbering.
- Restored Ayodhya 34 between the king's appeal and his collapse. Split all twelve stanzas of Atri's prayer in Aranya. Restored missing portions in groups 11, 18, 27, 31, 40 and 41, including Jatayu's report. Repaired unrelated or displaced explanations and removed duplicate passages. Editorial Hindi explanations in the repaired rows follow the nearby printed explanation.
- Removed duplicated readings in Kishkindha and Sundar. Kept standalone Sundarkand's own 16-section pagination and IDs intact. The Manas reading starts at the fifth kand's invocation and ends at 60. Its page count differs because of grouping and the standalone reading's extra opening material.
- Restored missing half-lines in Uttar 60 and 71. Kept the lettered dohas and the two closing shlokas. Removed embedded Latin transcription debris, fixed misplaced combining marks, moved verse numbers to labels and normalized punctuation.

## Release gates

Before publication confirm redistribution clearance for the Hindi commentary and independently proofread orthography, variants and pronunciation against the printed edition. Automated matching is not word-by-word editorial certification. Run the Manas Maestro journey on both platforms, inspect compact and enlarged text, test saved bookmarks and Back, verify share output, narration and offline restart. Retain draft status while these checks are pending.
