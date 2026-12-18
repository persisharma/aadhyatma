"""Print Swiss house references for the existing synthetic India/IST matrix.

Run with pyswisseph==2.10.3.2. No app output, birth records or network access.
"""
import json
from datetime import datetime
from pathlib import Path

import swisseph as swe

FIXTURES = Path(__file__).resolve().parents[1] / "src/panchang/__tests__/fixtures"


def main():
    corpus = json.loads((FIXTURES / "kundali-swiss-ephemeris-150.json").read_text())
    if swe.version != corpus["source"]["libraryVersion"]:
        raise RuntimeError("Swiss Ephemeris version differs from the reference matrix")
    swe.set_sid_mode(swe.SIDM_LAHIRI)
    print("[")
    separator = ""
    for instant in corpus["instants"]:
        utc = datetime.fromisoformat(instant["dateUtc"].replace("Z", "+00:00"))
        jd = utc.timestamp() / 86400 + 2440587.5
        for city in corpus["locations"]:
            args = jd, city["latitude"], city["longitude"]
            centres, _ = swe.houses_ex(*args, b"O", swe.FLG_SIDEREAL)
            starts, angles = swe.houses_ex(*args, b"S", swe.FLG_SIDEREAL)
            row = dict(instant=instant["id"], city=city["id"], mc=angles[1],
                       centres=centres, starts=starts)
            print(separator + "  " + json.dumps(row, separators=(",", ":")), end="")
            separator = ",\n"
    print("\n]")


if __name__ == "__main__":
    main()
