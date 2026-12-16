"""Regenerate the Astronomy Engine patch from the two VSOP87B tables.

Run in mobile/ with unpatched astronomy-engine 2.1.19. See KUNDALI_VERIFICATION.md.
No observed chart, sign boundary or Swiss output is used in selecting terms.
"""
import argparse
import difflib
import hashlib
import json
from pathlib import Path
import re

SOURCES = {
    "Earth": ("ear", "30a05a74b8bf65aeffffea7d329934b648dfbe186a06f6cce12b0d9403f896bb"),
    "Saturn": ("sat", "c790102e7d698c4a2de125e3eb8e87b19c7d6ee1cc2082440ef9689633da5d6a"),
}
PACKAGE = Path("node_modules/astronomy-engine")
VERSION = "2.1.19"


def coefficients(directory, body):
    suffix, digest = SOURCES[body]
    data = (directory / f"VSOP87B.{suffix}").read_bytes()
    if hashlib.sha256(data).hexdigest() != digest:
        raise ValueError(f"Unexpected {body} series")
    series = [[], [], []]
    for line in data.decode("ascii").splitlines():
        if "VERSION" in line:
            axis = int(re.search(r"VARIABLE\s+(\d)", line)[1]) - 1
            order = int(line.split("**")[1][0])
            terms = []
            if len(series[axis]) != order:
                raise ValueError("Unexpected VSOP order")
            series[axis].append(terms)
        else:
            # |t| <= 0.1 Julian millennia over 1900–2100. Limit individual
            # omissions to 1e-7 rad or the equivalent fraction of orbital radius.
            amplitude, phase, frequency = line.split()[-3:]
            scale = 10 if body == "Saturn" and axis == 2 else 1
            if float(amplitude) * 0.1**order >= scale * 1e-7:
                terms.append(f"[{amplitude}, {phase}, {frequency}]")
    return series


def expand(source, body, series):
    start = source.index(f"    {body}: [", source.index("const vsop =")) + len(f"    {body}: ")
    end = source.index("\n    ],", start) + len("\n    ]")
    existing = json.loads(source[start:end])
    axes = []
    for orders, original in zip(series, existing, strict=True):
        groups = []
        for order, terms in enumerate(orders):
            if order < len(original):
                for term in original[order]:
                    row = "[" + ", ".join(f"{v:.11f}" for v in term) + "]"
                    if row not in terms:
                        terms.append(row)
            if terms:
                groups.append("[\n                " + ",\n                ".join(terms) + "\n            ]")
            else:
                groups.append("[]")
        while groups[-1] == "[]":
            groups.pop()
        axes.append("[\n            " + ",\n            ".join(groups) + "\n        ]")
    return source[:start] + "[\n        " + ",\n        ".join(axes) + "\n    ]" + source[end:]


def main(directory):
    if json.loads((PACKAGE / "package.json").read_text())["version"] != VERSION:
        raise ValueError("Re-audit the Astronomy Engine upgrade first")
    patch = []
    for file in [PACKAGE / "astronomy.js", PACKAGE / "esm/astronomy.js"]:
        source = file.read_text()
        updated = source
        for body in SOURCES:
            updated = expand(updated, body, coefficients(directory, body))
        if updated == source:
            raise ValueError("Start with unpatched dependencies")
        patch.append(f"diff --git a/{file} b/{file}\n")
        patch.extend(difflib.unified_diff(source.splitlines(True), updated.splitlines(True),
                                          f"a/{file}", f"b/{file}"))
    Path(f"patches/astronomy-engine+{VERSION}.patch").write_text("".join(patch))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path)
    main(parser.parse_args().directory)
