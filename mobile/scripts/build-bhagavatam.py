#!/usr/bin/env python3
"""Build the offline Sanskrit Bhāgavatam from saved Sanskrit Sahitya chapter HTML.

Input: one published chapter page per <skandha>.<adhyaya>.html.
Only the Sanskrit root text and its section markers are read.
"""

import argparse
import hashlib
import json
import re
from html import unescape
from html.parser import HTMLParser
from pathlib import Path
from unicodedata import normalize

CHAPTER_COUNTS = (19, 10, 33, 31, 26, 19, 15, 24, 24, 90, 31, 13)
FIRST_CHAPTER_ID = 7  # Six historical selected readings occupy IDs 1–6.
SOURCE = 'https://www.sanskritsahitya.org/srimadbhagavatam/'
WIKISOURCE_MIRROR = 'https://www.vaidhikadharma.org/puranas/bhagavata/'
MIRROR_CHAPTERS = {(10, n) for n in (49, *range(52, 80), *range(81, 90))}
MIRROR_CHAPTERS.update({(1, 11), (1, 15), (2, 9), (2, 10), (8, 8), (8, 15)})
EMBEDDED_NUMBERS = {(1, 18, 41): 40, (10, 83, 27): 26}
VEDABASE_ADDITIONS = {(9, 5): (28,)}
DIGITS = str.maketrans('०१२३४५६७८९', '0123456789')
DEV_DIGITS = str.maketrans('0123456789', '०१२३४५६७८९')

CONSONANTS = dict(zip(
    'कखगघङचछजझञटठडढणतथदधनपफबभमयरलवशषसहळ',
    'k kh g gh ṅ c ch j jh ñ ṭ ṭh ḍ ḍh ṇ t th d dh n p ph b bh m y r l v ś ṣ s h ḻ'.split(),
    strict=True,
))
VOWELS = dict(zip('अआइईउऊऋॠऌॡएऐओऔ', 'a ā i ī u ū ṛ ṝ ḷ ḹ e ai o au'.split(), strict=True))
VOWEL_SIGNS = dict(zip('ािीुूृॄॢॣेैोौ', 'ā i ī u ū ṛ ṝ ḷ ḹ e ai o au'.split(), strict=True))
OTHER = {'ं': 'ṃ', 'ः': 'ḥ', 'ँ': 'm̐', 'ऽ': '’', 'ॐ': 'oṃ', '।': '|', '॥': '||'}


def transliterate(line):
    result = []
    pending_vowel = False
    for char in line.translate(DIGITS):
        if char in '\u200c\u200d':
            continue
        if pending_vowel and char not in VOWEL_SIGNS and char != '्':
            result.append('a')
        if char in CONSONANTS:
            result.append(CONSONANTS[char])
            pending_vowel = True
        elif char == '्':
            pending_vowel = False
        else:
            result.append(VOWEL_SIGNS.get(char, VOWELS.get(char, OTHER.get(char, char))))
            pending_vowel = False
    if pending_vowel:
        result.append('a')
    return ''.join(result)


class ChapterPage(HTMLParser):
    """Read the main chapter list, excluding navigation and template markup."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.depth = 0
        self.list_depth = None
        self.capture = None
        self.rows = []

    def handle_starttag(self, tag, attributes):
        if tag == 'br' and self.capture:
            self.capture[2].append('\n')
        if tag != 'div':
            return
        self.depth += 1
        attrs = dict(attributes)
        if attrs.get('id') == 'list-group-content':
            self.list_depth = self.depth
            return
        if self.list_depth is None or self.capture:
            return
        classes = set(attrs.get('class', '').split())
        for kind in ('badge', 'list-item-title', 'list-item-text'):
            if kind in classes and not classes.intersection({'fst-italic', 'list-item-secondary-text', 'list-item-vyakhya'}):
                self.capture = (self.depth, kind, [])
                break

    def handle_startendtag(self, tag, attributes):
        self.handle_starttag(tag, attributes)

    def handle_data(self, data):
        if self.capture:
            self.capture[2].append(data)

    def handle_endtag(self, tag):
        if tag != 'div':
            return
        if self.capture and self.capture[0] == self.depth:
            _, kind, text = self.capture
            lines = [' '.join(normalize('NFC', line).split()) for line in ''.join(text).splitlines()]
            lines = [line for line in lines if line]
            if lines:
                self.rows.append((kind, lines))
            self.capture = None
        if self.list_depth == self.depth:
            self.list_depth = None
        self.depth -= 1


def parse_chapter(html, canto, chapter):
    page = ChapterPage()
    page.feed(html)
    passages = {}
    pending = []
    reference = None
    for kind, lines in page.rows:
        if kind == 'badge':
            if reference is not None:
                raise ValueError(f'Empty verse {reference}')
            raw = lines[0].translate(DIGITS)
            match = re.fullmatch(rf'{canto}\.{chapter}\.(\d+)', raw)
            if not match:
                raise ValueError(f'Unexpected verse reference: {raw}')
            reference = int(match[1])
            # Printed label 28 between 17 and 19 is 18 in GRETIL and the
            # Wisdom Library Sanskrit witness (the wording matches verse 18).
            if (canto, chapter, reference) == (10, 32, 28):
                reference = 18
        elif reference is not None:
            if reference in passages:
                raise ValueError(f'Duplicate verse {reference}')
            passages[reference] = pending + lines
            pending = []
            reference = None
        else:
            pending.extend(lines)
    if reference is not None or not passages:
        raise ValueError('Chapter missing verse text')
    if pending:
        passages[next(reversed(passages))].extend(pending)
    if list(passages) != sorted(passages):
        raise ValueError(f'Out-of-order verse labels: {list(passages)}')
    # The Sahitya page labels Maitreya's speech 46–53; Vedabase numbers
    # the recited stanzas 45–52, attaching the speaker cue to the first.
    if (canto, chapter) == (4, 21):
        passages = {(number - 1 if number >= 46 else number): lines for number, lines in passages.items()}
    return passages


def parse_mirror(html):
    passages = {}
    for body, label in re.findall(
        r'<div class="veda-mantra__text sukta-verse__text"[^>]*>(.*?)'
        r'<span class="veda-mantra__marker sukta-verse__marker"[^>]*>(.*?)</span>',
        html, flags=re.S,
    ):
        number = re.fullmatch(r'\s*॥([०-९0-9]+)॥\s*', unescape(label))
        if not number:
            raise ValueError(f'Unexpected Sanskrit Wikisource marker: {label}')
        key = int(number[1].translate(DIGITS))
        if key in passages:
            raise ValueError(f'Duplicate Sanskrit Wikisource marker: {key}')
        lines = [
            ' '.join(normalize('NFC', unescape(re.sub(r'<[^>]+>', '', line))).split())
            for line in re.findall(r'<p(?: [^>]*)?>(.*?)</p>', body, flags=re.S)
        ]
        lines = [line for line in lines if line]
        if not lines:
            raise ValueError(f'Empty Sanskrit Wikisource verse: {key}')
        lines[-1] = lines[-1].rstrip(' ।॥') + ' ॥'
        passages[key] = lines
    if not passages or list(passages) != sorted(passages):
        raise ValueError(f'Missing or unordered Sanskrit Wikisource verse markers: {list(passages)}')
    return passages


def split_embedded_number(passages, later_number, earlier_number):
    lines = passages[later_number]
    marker = str(earlier_number).translate(DEV_DIGITS)
    for index, line in enumerate(lines):
        match = re.fullmatch(rf'(.*?)(?:^|\s){marker}(?:\s+.*|$)', line)
        if match:
            earlier = lines[:index] + ([match[1]] if match[1] else [])
            later = [re.sub(r'^\([^)]*\)\s*', '', item) for item in lines[index + 1:]]
            if not earlier or not later:
                raise ValueError(f'Invalid split at {earlier_number}')
            earlier[-1] = earlier[-1].rstrip(' ।॥') + ' ॥'
            passages[earlier_number] = earlier
            passages[later_number] = later
            return dict(sorted(passages.items()))
    raise ValueError(f'Embedded verse {earlier_number} missing from {later_number}')


def parse_vedabase(html, verse):
    match = re.search(r'class="av-devanagari".*?<h2[^>]*>.*?</h2><div[^>]*>(.*?)</div>', html, flags=re.S)
    if not match:
        raise ValueError('Vedabase Sanskrit text missing')
    lines = re.sub(r'<br\s*/?>', '\n', match[1])
    lines = re.sub(r'<[^>]+>', '', lines)
    lines = unescape(lines).replace(':', 'ः').replace('\u200d', '')
    lines = [' '.join(line.split()) for line in lines.splitlines() if line.strip()]
    numeral = str(verse).translate(DEV_DIGITS)
    match = re.search(rf'॥\s*{numeral}\s*॥$', lines[-1])
    if not match:
        raise ValueError(f'Vedabase Sanskrit verse number {verse} missing')
    lines[-1] = lines[-1][:match.start()].rstrip() + ' ॥'
    return lines


def remove_edition_labels(lines, first_passage):
    if first_passage:
        # The reader already shows the chapter heading. Some witness pages
        # repeat its printed number next to the opening speaker cue.
        lines = [
            re.sub(r'^[^।]*?(?:ध्याय|द्ध्यय|ध्याद)[^\s]*\s*-?\s*[०-९0-9]+(?:\.[०-९0-9]+)?\s*', '', line)
            for line in lines
        ]
        lines = [line for line in lines if line]
    return [
        re.sub(r'[\u200c\u200d](?=[\u093a-\u094c\u0962\u0963])', '',
               re.sub(r'^\(\s*अवितथ गाथा[^)]*\)\s*', '', line))
        for line in lines
    ]


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('input', type=Path)
    cli.add_argument('--wikisource', type=Path, required=True, help='Saved Vaidhika Dharma chapter pages')
    cli.add_argument('--verse-witness', type=Path, required=True, help='Saved Vedabase verse pages for omissions')
    cli.add_argument('--retrieved-on', required=True, help='Date the source pages were obtained')
    args = cli.parse_args()
    destination = Path(__file__).resolve().parents[1] / 'src/data/bhagavatam'
    chapters = []
    errors = []
    for canto, count in enumerate(CHAPTER_COUNTS, 1):
        for chapter in range(1, count + 1):
            try:
                filename = f'{canto}.{chapter}.html'
                mirror = (canto, chapter) in MIRROR_CHAPTERS
                added_sources = []
                if mirror:
                    raw = (args.wikisource / filename).read_bytes()
                    section = f'skandha-{canto}'
                    if canto == 10:
                        section += '-purva' if chapter <= 49 else '-uttara'
                    source = f'{WIKISOURCE_MIRROR}{section}/adhyaya-{chapter}/'
                    passages = parse_mirror(raw.decode())
                else:
                    raw = (args.input / filename).read_bytes()
                    source = f'{SOURCE}{canto}.{chapter}'
                    passages = parse_chapter(raw.decode(), canto, chapter)
                for (split_canto, split_chapter, later), earlier in EMBEDDED_NUMBERS.items():
                    if (split_canto, split_chapter) == (canto, chapter):
                        passages = split_embedded_number(passages, later, earlier)
                for verse in VEDABASE_ADDITIONS.get((canto, chapter), ()):
                    witness = (args.verse_witness / f'{canto}.{chapter}.{verse}.html').read_text()
                    extra = parse_vedabase(witness, verse)
                    # Put any existing colophon after the added final verse.
                    previous = passages[verse - 1]
                    end = next((index for index, line in enumerate(previous) if line.startswith(('नवमस्कन्धे', 'संहितायां'))), len(previous))
                    passages[verse - 1] = previous[:end]
                    passages[verse] = extra + previous[end:]
                    added_sources.append(f'https://vedabase.io/en/library/sb/{canto}/{chapter}/{verse}/')
                if list(passages) != list(range(1, len(passages) + 1)):
                    raise ValueError(f'Incomplete verse numbering: {list(passages)}')
            except (ValueError, OSError) as error:
                errors.append(f'{canto}.{chapter}: {error}')
                continue
            chapters.append((canto, chapter, raw, passages, source, mirror, added_sources))

    if errors:
        raise SystemExit('\n'.join(errors))

    manifest = []
    loaders = []
    (destination / 'edition').mkdir(exist_ok=True)
    for chapter_id, (canto, chapter, raw, passages, source, mirror, added_sources) in enumerate(chapters, FIRST_CHAPTER_ID):
        payload = {
            'source': {
                'baseText': source,
                **({'attribution': 'Sanskrit Wikisource contributors, via Vaidhika Dharma',
                    'license': 'https://creativecommons.org/licenses/by-sa/4.0/'} if mirror else {}),
                **({'referenceUrls': [source, *added_sources]} if added_sources else {}),
                'retrievedOn': args.retrieved_on,
                'sourceSha256': hashlib.sha256(raw).hexdigest(),
                'notes': 'Sanskrit root text, including speaker cues. Romanization is generated from the Sanskrit.',
            },
            'passages': [
                [number, lines, [transliterate(line) for line in lines]]
                for number, original in passages.items()
                for lines in [remove_edition_labels(original, number == 1)]
            ],
        }
        filename = f'edition/{canto:02}-{chapter:02}.json'
        (destination / filename).write_text(json.dumps(payload, ensure_ascii=False, separators=(',', ':')) + '\n')
        loaders.append(f"  () => require('./{filename}').passages,")
        manifest.append({
            'chapter': chapter_id,
            'titleHi': f'अध्याय {chapter}'.translate(DEV_DIGITS),
            'titleEn': f'Chapter {chapter}',
            'scriptureChapter': {'canto': canto, 'chapter': chapter},
            'verseCount': len(passages),
            'verseNumbers': list(passages),
        })
    master = {'skandhaChapterCounts': CHAPTER_COUNTS, 'chapters': manifest}
    (destination / 'edition-manifest.json').write_text(json.dumps(master, ensure_ascii=False, separators=(',', ':')) + '\n')
    (destination / 'edition-loaders.ts').write_text(
        "// Generated by scripts/build-bhagavatam.py. Load only the requested chapter.\n"
        "import type { BhagavatamPassage } from './index';\n\n"
        "export const loadBhagavatamAdhyayas: readonly (() => BhagavatamPassage[])[] = [\n"
        + '\n'.join(loaders) + '\n];\n'
    )
    print(f'{len(manifest)} chapters; {sum(chapter["verseCount"] for chapter in manifest)} numbered passages')


if __name__ == '__main__':
    main()
