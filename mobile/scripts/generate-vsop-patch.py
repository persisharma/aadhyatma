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
import sys

SOURCES = {
    "Earth": ("ear", "30a05a74b8bf65aeffffea7d329934b648dfbe186a06f6cce12b0d9403f896bb"),
    "Saturn": ("sat", "c790102e7d698c4a2de125e3eb8e87b19c7d6ee1cc2082440ef9689633da5d6a"),
}
# Development experiment only. The installed patch still covers Earth and Saturn.
TRIAL_SOURCES = {
    "Mercury": ("mer", "cc3c03bb5ca5257983e5f311c22b5cea43da504a27f0bb8a09281c6da0f7c10f"),
    "Venus": ("ven", "fcff361adbdb3a9947c7e0cbe45e9ac45585987983fc891c92462e15a532e8e4"),
    "Mars": ("mar", "1e39273409b7fac1262d2e4682856b5c8f18ea745540c77c90b0a16dba8d14cf"),
    "Jupiter": ("jup", "408b5938ab39e661940b4253579f4a7a65f206926d98bec20e46aebb06cdd159"),
}
RADII_AU = {"Mercury": 0.4, "Venus": 0.7, "Earth": 1, "Mars": 1.5, "Jupiter": 5, "Saturn": 10}
PACKAGE = Path("node_modules/astronomy-engine")
VERSION = "2.1.19"


def coefficients(directory, body, source):
    suffix, digest = source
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
            scale = RADII_AU[body] if axis == 2 else 1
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


def main(directory, trial):
    if json.loads((PACKAGE / "package.json").read_text())["version"] != VERSION:
        raise ValueError("Re-audit the Astronomy Engine upgrade first")
    patch = []
    for file in [PACKAGE / "astronomy.js", PACKAGE / "esm/astronomy.js"]:
        source = file.read_text()
        updated = source
        sources = TRIAL_SOURCES if trial else SOURCES
        for body, source_info in sources.items():
            updated = expand(updated, body, coefficients(directory, body, source_info))
        if updated == source:
            raise ValueError("Start with unpatched dependencies")
        patch.append(f"diff --git a/{file} b/{file}\n")
        patch.extend(difflib.unified_diff(source.splitlines(True), updated.splitlines(True),
                                          f"a/{file}", f"b/{file}"))
    if trial:
        sys.stdout.write("".join(patch))
    else:
        Path(f"patches/astronomy-engine+{VERSION}.patch").write_text("".join(patch))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path)
    parser.add_argument("--trial", action="store_true",
                        help="Print a separate four-planet diff for a disposable copy with the installed patch")
    args = parser.parse_args()
    main(args.directory, args.trial)
