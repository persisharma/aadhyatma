# Bhajan text library — acquisition manifest

Research snapshot: **2026-11-15** · owner request: add a text-only bhajan shelf (with
meaning) inside the Bhajan tab, plus famous Rajasthani and other local/regional bhajans.
Scope (owner, 2026-11-16): **devotional only** — local bhajans, not secular folk songs.

## Scope

This manifest lists the bhajans to acquire for the भजन संग्रह shelf (design.md §34.1,
RULEBOOK §34). A third-party bhajan listing (vedpath.org, shared as screenshots on
2026-11-05) was used **only to define the parity set**. It is **not** an approved
source for base text, romanization, meanings or grouping copy. Every text below must
still clear RULEBOOK §11.1–§11.6 (two independent published sources, verbatim lines,
complete text, faithful meanings) before it gets a JSON file and a library entry.

Nothing ships from this list until its row reaches **READY**. The shelf's door in the
Bhajan tab stays hidden while no verified bhajan is registered.

Status legend:

- **TODO** — public-domain candidate (traditional, or a saint-poet who died centuries
  ago). Capture two independent sources, collate line by line, then write meanings.
- **HOLD-©** — likely a film or modern composition that is still in copyright. Do not
  transcribe unless the maintainer records distribution rights.
- **HOLD-ID** — authorship/identity unknown. Establish the poet or confirm it is a
  traditional/folk text before transcription.
- **DUP** — already shipped elsewhere in the app; RULEBOOK §11.11 forbids a copy.
- **AARTI** — an aarti, so it belongs in the Aarti category, not on the bhajan shelf.

Blocked on 2026-11-15: this build environment's network policy rejects every lyrics
host tried (kavitakosh.org, bhaktibharat.com, bhajansandhya.com, hi.wikisource.org,
hindi.webdunia.com). No source was opened, so no row is past TODO. Allow those hosts
under the environment's network settings, then work the TODO rows.

Suggested authorities (none consulted yet): Kavita Kosh (saint-poet padas and the
regional लोकगीत sections), Gita Press editions (Tulsidas *Gitavali*, Meera/Surdas
padavalis), Hindi Wikisource, BhaktiBharat, Bhajan Sandhya.

## From the parity list

| Proposed id | Title | Group / deity | Attribution | Status / note |
|---|---|---|---|---|
| `baratiya-le-ke-aaye-bam-bhola` | बरतिया ले के आये गयो रे बम बम भोला | `shiva` | unknown | **HOLD-ID** |
| `bolo-shiv-shiv-shambhu` | बोलो शिव शिव शम्भू, बम बम बम | `shiva` | Pradeep (Saregama official credit) | **HOLD-©** — modern lyrics |
| `chandrama-lalat-sohe` | चन्द्रमा ललाट सोहे | `shiva` | unknown | **HOLD-ID** |
| `jai-bhola-bhandari` | जय भोला भंडारी शिव हर | `shiva` | traditional (Bhajan Sangrah credit) | **READY (single-source exception)** — second source, editorial and device verification pending |
| `jai-bhole-bam-bam-bhole` | जय भोले बम बम भोले | `shiva` | unknown | **HOLD-ID** |
| `jai-shankar-bhole` | जय शंकर भोले जय शिव शंकर | `shiva` | unknown | **HOLD-ID** |
| `om-namah-shivay-har-har-bole` | ॐ नमः शिवाय, हर हर बोले नमः शिवाय | `shiva` | likely a modern cassette-era bhajan | **HOLD-©** |
| `shiv-shankar-rakhwala` | शिव शंकर रखवाला, मेरा शम्भू भोला भाला | `shiva` | Hari Om Sharan (credited lyricist) | **HOLD-©** — modern lyrics |
| `aana-ambe-maa` | आना अम्बे माँ | `durga` | unknown | **HOLD-ID** |
| `ambe-ke-bhavan-mein` | अम्बे के भवन में आओ रे | `durga` | unknown | **HOLD-ID** |
| — | अम्बे तू है जगदम्बे काली | `durga` | — | **DUP** — shipped as aarti `ambe-tu-hai-jagdambe-kali` |
| `durge-durge-jai-jai-maa` | दुर्गे दुर्गे जय जय माँ | `durga` | unknown | **HOLD-ID** |
| `he-bhavani-bhagwati-maa` | हे भवानी भगवती माँ तुझ नमो तुझ नमो | `durga` | unknown | **HOLD-ID** |
| `jai-durge-durgati-pariharini` | जय दुर्गे दुर्गति परिहारिणी | `durga` | Sanskrit stuti | **READY** — draft integration; editorial/roman and device verification pending — confirm it is not already inside `durga-stotram` |
| `nav-durga-ki-jot` | नव दुर्गा की जोत जगाओ रे | `durga` | unknown | **HOLD-ID** |
| `ganesh-pratham-smaranam` | गणेश प्रथम स्मरणम् | `ganesha` | unknown | **HOLD-ID** |
| `ganesh-sharanam` | गणेश शरणम्, शरणम् गणेश | `ganesha` | traditional nama-kirtan | **READY** — draft integration; editorial/roman and device verification pending |
| `jai-ganesh-pyare` | जय गणेश जय गणेश जय गणेश प्यारे | `ganesha` | unknown | **HOLD-ID** |
| `jai-jai-ganpati-jayati-ganesh` | जय जय गणपति जयति गणेश | `ganesha` | unknown | **HOLD-ID** |
| — | श्री गणेश अथर्वशीर्ष | `ganesha` | — | **DUP** — shipped in `ganesh-stotram/chapter-02.json` |
| `payo-ji-maine-ram-ratan-dhan` | पायो जी मैंने राम रतन धन पायो | `rama` | Meerabai | **READY** — draft integration; editorial/roman and device verification pending |
| `raghupati-raghav-rajaram` | रघुपति राघव राजाराम | `rama` | traditional Ram-dhun (often credited to Lakshmanacharya; unconfirmed) | **READY** — draft integration; editorial/roman and device verification pending — owner decision 2026-11-19: ship the **original Ram-dhun**, not the Gandhi/Paluskar version. Identity anchor to verify: the Ram-only verses (e.g. `सुंदर विग्रह मेघश्याम, गंगा तुलसी शालिग्राम`). Exclude the later lines `ईश्वर अल्लाह तेरो नाम, सबको सन्मति दे भगवान`. Attribution: credit Lakshmanacharya only if both sources name him; otherwise `पारम्परिक / Traditional`. Record the excluded variant in `source.notes`. |
| `thumak-chalat-ramchandra` | ठुमक चलत रामचन्द्र | `rama` | Tulsidas, *Gitavali* | **READY** — draft integration; editorial/roman and device verification pending |
| — | इतनी शक्ति हमें देना दाता | other | film *Ankush* (1986) | **HOLD-©** — exclude |
| `chhup-chhup-aaye-shyam` | छुप छुप आये श्याम ले के ग्वाल बाल | `krishna` | unknown | **HOLD-ID** |
| — | दर्शन दो घनश्याम नाथ मेरी अखियाँ प्यासी | `krishna` | film *Narsi Bhagat* (1957) | **HOLD-©** — exclude |
| `gokul-mein-bajat-badhai` | गोकुल में बजत बधाई | `krishna` | traditional / Braj | **READY** — draft integration; editorial/device review pending — establish the poet |
| `hari-sundar-nand-mukund` | हरि सुन्दर नन्द मुकुन्द | `krishna` | traditional nama-kirtan | **READY** — draft integration; editorial/roman and device verification pending |
| `jag-mein-sundar-hain-do-naam` | जग में सुन्दर हैं दो नाम | `krishna`, `rama` | unknown | **READY** — draft integration; editorial/device review pending |
| `jai-jai-radha-raman-hari-bol` | जय जय राधा रमण हरि बोल | `krishna`, `radha` | traditional nama-kirtan | **READY** — draft integration; editorial/roman and device verification pending |
| `koi-kahe-kanha-koi-kahe-shyam` | कोई कहे कान्हा कोई कहे श्याम | `krishna` | unknown | **HOLD-ID** |
| — | कृष्ण जिनका नाम है गोकुल जिनका धाम है | `krishna` | likely modern | **HOLD-©** |
| `lalla-ki-painjaniya` | लल्ला की पैंजनिया बाजे रे | `krishna` | unknown | **HOLD-ID** |
| — | राधे राधे जपो, चले आयेंगे बिहारी | `krishna` | modern | **HOLD-©** — exclude |
| `shri-krishna-govind-hare-murari` | श्री कृष्ण गोविन्द हरे मुरारी | `krishna` | traditional nama-kirtan | **READY** — draft integration; editorial/roman and device verification pending |
| — | आरती कीजे शैल सुता की | `parvati` | — | **AARTI** — not in the app yet; add to the Aarti category instead |

## Rajasthani bhajans (owner request)

| Proposed id | Title | Group / deity | Attribution | Status / note |
|---|---|---|---|---|
| `thali-bhar-kar-layi-khichdo` | थाली भरकर ल्याई रे खीचड़ो | `krishna` · राजस्थानी | traditional, Karma Bai | **TODO** — many sung variants; collate stanza order |
| `mhane-chakar-rakho-ji` | म्हाने चाकर राखो जी | `krishna` · राजस्थानी | Meerabai | **READY** — draft integration; editorial/roman and device verification pending |
| `pag-ghungroo-bandh-meera-nachi` | पग घुँघरू बाँध मीरा नाची रे | `krishna` · राजस्थानी | Meerabai | **READY** — draft integration; editorial/roman and device verification pending |
| `mere-to-girdhar-gopal` | मेरे तो गिरधर गोपाल दूसरो न कोई | `krishna` · राजस्थानी | Meerabai | **READY** — draft integration; editorial/roman and device verification pending |
| `khamma-khamma-runicha-ra-dhani` | खम्मा खम्मा ओ धणी रुणिचा रा | Baba Ramdev · राजस्थानी | traditional | **TODO** — needs a decision on a non-registry deity (Ramdev Pir); file under the regional group, not a new deity id |
| `man-lago-mero-yaar-fakiri-mein` | मन लागो मेरो यार फकीरी में | निर्गुण · राजस्थानी/मालवी | Kabir | **READY** — draft integration; editorial/roman and device verification pending |
| `jhini-jhini-bini-chadariya` | झीनी झीनी बीनी चदरिया | निर्गुण | Kabir | **READY** — draft integration; editorial/roman and device verification pending |

## Regional / local bhajans (owner request)

| Proposed id | Title | Region | Subject | Status / note |
|---|---|---|---|---|
| `kanch-hi-bans-ke-bahangiya` | काँच ही बाँस के बहँगिया | Bhojpuri / Magahi | Chhath (`surya`) | **READY** — draft integration; editorial/roman and device verification pending |
| `kelwa-ke-paat-par` | केलवा के पात पर उगेलन सूरजमल | Bhojpuri | Chhath (`surya`) | **TODO** |
| `aaj-biraj-mein-hori-re-rasiya` | आज बिरज में होरी रे रसिया | Braj | Holi rasiya (`krishna`) | **READY** — draft integration; editorial/roman and device verification pending |
| `jay-jay-bhairavi` | जय जय भैरवि असुर भयाउनि | Maithili | Vidyapati (`durga`) | **READY** — draft integration; editorial/roman and device verification pending |
| `vaishnav-jan-to` | वैष्णव जन तो तेने कहिये | Gujarati | Narsinh Mehta | **READY** — draft integration; native/editorial review pending |
| `sundar-te-dhyan` | सुंदर ते ध्यान उभे विटेवरी | Marathi | Tukaram abhang (`vishnu`/Vitthal) | **READY** — draft integration; native/editorial review pending |

## Collation rules for this shelf

1. Two independent published sources per text (RULEBOOK §11.1); record both in
   `source.referenceUrls` and the date in `source.retrievedOn`.
2. Folk and saint-poet texts have many sung variants. Ship the reading the two sources
   share, and note other verses in `source.notes`. Never splice verses from different
   recensions (§11.6).
3. Meanings (`meaningHi`, `meaningEn`, optional `meaningGu`/`meaningKn`) are editorial,
   plain, and faithful to the line (§11.13). Rajasthani, Bhojpuri, Braj and Maithili
   lines also need a Hindi gloss in `meaningHi`.
4. Group: a deity id from `deities.ts` when the bhajan addresses one; otherwise the
   regional group (`rajasthani`, `lok-bhajan`). Do not add a deity id for a folk deity.
5. Devotional only (RULEBOOK §34.5). Dropped on 2026-11-16 as secular folk songs, not
   bhajans: Kesariya Balam, Ghoomar, Gorband, Panihari, Bedu Pako. Do not re-add them.

## 2026-12-05 first content checkpoint

Two regional texts collated in the draft PR: Vaishnav Jan To (5 stanzas) and Sundar Te Dhyan (4 couplets). See payload source notes for edition variants and URLs. Remaining 20 TODO and 19 HOLD-ID rows are not integrated; copyright holds remain excluded. Native and full CI acceptance pending. No OTA or release.

## Expanded content checkpoint (same PR)

Eight more traditional texts integrated (ten total): Raghupati Raghav Rajaram, Payo Ji Maine Ram Ratan Dhan Payo, Pag Ghungroo Bandh Meera Nachi, Man Lago Mero Yaar Fakiri Mein, Jai Jai Radha Raman Hari Bol, Shri Krishna Govind Hare Murari, Thumak Chalat Ramchandra, Kanch Hi Bans Ke Bahangiya. No audio, arrangement or modern extra verses. The remaining 12 traditional candidates and 19 identity holds are still pending collation. Modern/film rights holds unchanged; lyrics are a distinct copyright from sound recordings. Source notes identify sung variants and review requirements. No release.

## Third content checkpoint (same PR)

Thirteen integrated: three additional saint-poet texts from Meera Vani/Muktavali, Kabir Parmarth Sopan/Gurumaa, and Vidyapati Ke Geet/IGNOU. Nine traditional candidates still pending; all identity and rights holds retained. No audio. Native/CI/editorial verification pending.

## Fourth content checkpoint (same PR)

Sixteen traditional bhajans now integrated. Remaining six TODO rows require the following checks. Owner reaffirmed text only, no song audio. Copyright in words and recordings is separate; no modern verses may be shipped without rights evidence.

| Pending traditional candidate | Evidence / next step |
|---|---|
| Ganesh Sharanam | Sanskrit Documents satsanga bhajans and Chinmaya Mission RDU no.13 agree on three lines; third deity name सारीश / Shareesha differs; check identity and correct metadata. |
| Gokul Mein Bajat Badhai | Sahaja Geet song 39, Bhajan Ganga id 5371, Golden Hindi Bhajans P.D. Jalota Roman reading; align dialect readings (notably fourth stanza) and confirm Surdas attribution. |
| Hari Sundar Nand Mukunda | Triveni Mandir 2012 booklet and Chinmaya Portland Swaranjali no.39 have shorter form; Music Nova 2020 lists an expanded recording; verify origin of complete words, avoid modern extras. |
| Thali Bhar Kar Layi Khichdo | SatsangPremi and Shyam Aashirwad explicitly name Sohan Lal Lohakar within the words; determine the rights of that composition and independently establish any older Karma Bai text. |
| Khamma Khamma Runicha Ra Dhani | Raigar Samaj and JVBI folk-literature excerpt confirm traditional refrain, but full variants differ; Bhajan Diary and BhaktiLyrics versions have different stories and conflicting lyric credits. |
| Kelwa Ke Paat Par | Bhajan Ganga id 19161 and YugalSarkar have folk wording; Sharda Sinha versions have conflicting modern lyricist/traditional credits. Need rights clarification for exact chosen text, not recordings. |

The 19 identity holds and 5 original rights holds remain. Native and CI/editorial verification still pending. No release.

## Fifth content checkpoint (same PR)

18 traditional bhajans integrated. Ganesh Sharanam uses the independently published standalone refuge mantra; Hari Sundar Nand Mukund uses the short 2012 congregational recension, confirmed by temple booklets and official traditional credit. Four TODO remain: Gokul, Khichdo, Khamma, Kelwa (see preceding research); 19 identity holds and 5 rights holds remain. No audio assets, recordings, links in UI, or changes to audio playback. CI/native/editorial sign-off pending.

## 2026-12-06 consolidated review checkpoint

Owner requests one PR, all eligible bhajans, no copyright-held lyrics, no audio. Twenty texts are integrated in draft #749, including Gokul Mein Bajat Badhai and Jag Mein Sundar Hain Do Naam. The two newly identified modern works Bolo Shiv Shiv Shambhu (Pradeep) and Shiv Shankar Rakhwala (Hari Om Sharan) remain excluded. Five original copyright holds unchanged.

### Remaining 19 candidate titles: source/rights review (not active)

| Title | Evidence checked / next verification gap |
|---|---|
| थाली भरकर ल्याई रे खीचड़ो | [SatsangPremi](https://satsangpremi.com/bhajan/thali-bhar-ke-layi-re-khichdo-lyrics/) and [Shyam Aashirwad](https://shyamaashirwad.com/thali-bhar-ke-layi-re-khichdo-upar-ghee-ki-baatki/) include Sohan Lal Lohakar signature; older public-domain recension not established. |
| खम्मा खम्मा ओ धणी रुणिचा रा | [Veena Music](https://www.youtube.com/watch?v=u4xPBS43tf0) and [Nova](https://www.youtube.com/watch?v=5NtxAtjp8Lo) credit traditional lyrics; [Bhajan Diary](https://www.bhajandiary.com/khamma-khamma-ho-dhaniya-runicha-ra-dhaniya-lyrics/) has Satish Dehra text; matching complete Roman/Devanagari needed. Avoid Kailash Lakhawat variant. |
| केलवा के पात पर | [Hindi Bhajan](https://www.hindibhajan.in/kelva-ke-paat-par-lyrics/) credits modern lyricists for one popular version; distinct traditional recension requires confirmation. |
| बरतिया ले के आये गयो रे बम बम भोला | Sahaja Geet p16 search result has text; second independent text and authorship pending. |
| चन्द्रमा ललाट सोहे | [SAP Sangeetam](https://www.youtube.com/watch?v=LmH2LV1uhMI) gives Raag Bhairav Hindi/Roman; Sahaja Geet p19 variant; authorship pending. Not Raag Yaman Chandrama Lalat Par. |
| जय भोला भंडारी शिव हर | [Bhajan Sangrah](https://www.bhajansangrah.in/lyrics/shiv-shiv-shankar-Prembhushan-Ji-Maharaj-Jai-Bhola-Bhandari-Shiv-Har-en) credits traditional; [NTHM book](https://doczz.net/doc/42322/updated-nthm-bhajan-book---north-texas-hindu-mandir) has different later stanzas. |
| जय भोले बम बम भोले | Multiple named modern works match refrain; exact version identity pending. |
| जय शंकर भोले जय शिव शंकर | [YugalSarkar](https://www.yugalsarkar.com/lyrics/jai-shiv-shankar-jai-shankar-bhole-Lyrics) short chant; second source and authorship pending. |
| आना अम्बे माँ | Similar traditional song Aana Jarur Ambe Rani is a different title; exact identity pending. |
| अम्बे के भवन में आओ रे | Sahaja Geet p8 search result; second text and author pending. |
| दुर्गे दुर्गे जय जय माँ | [SaiTunes](https://saitunes.org/bhajans/durge-durge-durge-jai-jai-ma) gives Sai Media Center version; Sanskrit Documents has different short chant. Exact identity and traditional provenance pending. |
| हे भवानी भगवती माँ तुझ नमो तुझ नमो | Exact identity and authorship pending. |
| नव दुर्गा की जोत जगाओ रे | [Sahaja Yoga Song Book](https://sahajayogasongbook.org/hindi/nav-durga-ki-jot-jagao-re/) Roman text; traditional authorship and matching Devanagari pending. |
| गणेश प्रथम स्मरणम् | Exact independent text and author pending. |
| जय गणेश जय गणेश जय गणेश प्यारे | Sahaja Geet p61 search result ends with Tulsidas signature; independent same-text edition and author pending. |
| जय जय गणपति जयति गणेश | Sahaja Geet pp62–63 search results; second text and author pending. |
| छुप छुप आये श्याम ले के ग्वाल बाल | Sahaja Geet p21 search result; second text and author pending. |
| कोई कहे कान्हा कोई कहे श्याम | Sahaja Geet p73 search result; second text and author pending. |
| लल्ला की पैंजनिया बाजे रे | [Rajshri Soul](https://www.youtube.com/watch?v=rdCQdEBL6Go) credits traditional but sings a different version from Sahaja Geet p78. Matching complete version pending. |

PDF search snippets are research leads, not full-source verification. [Saregama official credits](https://www.youtube.com/watch?v=sjwwNg3hFUo) identify Pradeep for Bolo Shiv Shiv Shambhu; [Hindi Bhajan](https://www.hindibhajan.in/shiv-shankar-rakhwala-mera-lyrics/) credits Hari Om Sharan for Shiv Shankar Rakhwala. Unknown authorship is not proof of copyright. 19 candidates remain pending; 7 copyright holds excluded. Native, CI and editorial acceptance pending. No audio or release.

## 2026-12-06 single-source exception checkpoint

Owner expressly approved single-source traditional entries for review. Added Jai Bhola Bhandari Shiv Har (one complete bilingual text, traditional credit); explicit source exception in both test gates, no invented second source. Twenty-one integrated, eighteen pending, seven rights holds. Khichdo has multiple lyric sources, but Yuki Music explicitly credits Sohan Lal Lohakar as lyricist (https://www.youtube.com/watch?v=z4D-IRM3hPA); an older public-domain recension or rights evidence is still needed. Single-source approval does not waive rights checks. Khamma Khamma remains pending because Veena Music also labels the Satish Dehra lyrics Modified Traditional (https://www.youtube.com/watch?v=qnGo1hYfQBo); the exact traditional text needs separation from modern modifications. No audio or release.
