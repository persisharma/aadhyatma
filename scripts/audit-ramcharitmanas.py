"""Editorial check only. Usage: python scripts/audit-ramcharitmanas.py CACHE [--fetch].
Requires rapidfuzz. No network access unless the reviewer explicitly asks.
Compare each page in order against the scanned edition and check the reverse
direction against an IIT Kanpur transcription to catch omitted lines.
"""
import argparse
import bisect
import hashlib
import json
import re
import urllib.request
from pathlib import Path

from rapidfuzz import fuzz

ROOT = Path(__file__).resolve().parents[1] / "mobile/src/data/ramcharitmanas"
SCAN = "https://archive.org/download/shri-ramcharitmanas-gita-press-hindi/Shri%20Ramcharitmanas%20-%20Gita%20Press%20%28Hindi%29_djvu.txt"
TEXT = "https://raw.githubusercontent.com/WirelessAlien/Ramcharitmanas/a8734282b3f95648032a53447f08ad77acb2ecd4/main/data/verses/"
KANDAS = ["bal", "ayodhya", "aranya", "kishkindha", "sundar", "lanka", "uttara"]


def normalize(s):
    # Only for finding a location. Never project OCR or folded spelling into a book.
    return re.sub("[^अ-हाि-ौ्]", "", s.translate(str.maketrans("शषवणीू", "ससबनिु"))
                  .replace("ङ्", "").replace("ञ्", "").replace("न्", "")
                  .replace("ड़", "र").replace("ड़", "र"))


def audit(args):
    def source(name, url):
        path = args.cache / name
        if args.fetch and not path.exists():
            path.parent.mkdir(exist_ok=True, parents=True)
            with urllib.request.urlopen(url, timeout=90) as response:
                path.write_bytes(response.read())
        return path.read_bytes()

    raw = source("gp.txt", SCAN)
    if hashlib.sha256(raw).hexdigest() != "ee211b48eee218c0c4192e6491836aa63166698657d1e338760c8a867ce293cd":
        raise ValueError("Gita Press OCR witness changed. Recheck offsets before accepting results.")
    lines = [normalize(s) for s in raw.decode().splitlines()]
    offsets = [0]
    for line in lines:
        offsets.append(offsets[-1] + len(line))
    scan = "".join(lines)
    cursor = offsets[1120]  # skip covers, contents and parayana instructions
    manifest = json.loads((ROOT / "chapters-manifest.json").read_text())
    problems = []
    for k, name in enumerate(KANDAS, 1):
        pages = []
        for part in manifest:
            if part["kanda"] == k:
                file = ROOT / f"chapter-{part['chapter']:02}.json"
                pages.extend(json.loads(file.read_text())["verses"])
        verses = []
        meanings = []
        groups = {}
        for page in pages:
            verse = normalize("".join(page["lines"]))
            meaning = normalize(page["meaningHi"])
            left = cursor - 60
            hit = fuzz.partial_ratio_alignment(verse, scan[left:cursor + 4700])
            start = left + hit.dest_start
            end = left + hit.dest_end
            if hit.score < 70 or end <= cursor:
                problems.append((page["id"], "verse", round(hit.score, 1), bisect.bisect_right(offsets, start)))
            if hit.score >= 65:
                cursor = end
            verses.append(hit.score)
            score = fuzz.partial_ratio(meaning, scan[start:end + len(meaning) + 260])
            meanings.append(score)
            if score < 65:
                print("Review bhavarth", page["id"], round(score, 1), "OCR line", bisect.bisect_right(offsets, start))
            groups.setdefault(page["stanza"], []).append(verse)
        filename = name + "kanda.json"
        witness = json.loads(source("Ramcharitmanas/" + filename, TEXT + filename))
        checked = 0
        for i, block in enumerate(witness, 1):
            nearby = "".join(v for g in range(i - 1, i + 2) for v in groups.get(g, []))
            for line in block["content"].splitlines():
                needle = normalize(line)
                if len(needle) < 15:
                    continue  # headers, blank lines and short fragments
                score = fuzz.partial_ratio(needle, nearby)
                if score < 75:
                    problems.append((name, i, "reverse", round(score, 1), line))
                checked += 1
        print(name, len(pages), "pages,", checked, "witness lines, minimum text match", round(min(verses), 1),
              "bhavarth >=65", sum(m >= 65 for m in meanings))
    for issue in problems:
        print(*issue)
    if problems:
        raise SystemExit(f"{len(problems)} unresolved text matches")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("cache", type=Path)
    parser.add_argument("--fetch", action="store_true")
    audit(parser.parse_args())
