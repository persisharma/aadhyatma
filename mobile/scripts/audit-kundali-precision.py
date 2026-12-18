"""PRD-47. Reproduce the exploratory sample with the pinned Swiss oracle.

Run from mobile/ after npm ci. See src/panchang/KUNDALI_VERIFICATION.md.
No app-generated positions are used to produce expected values.
"""
import argparse
from bisect import bisect_right
from collections import Counter
from datetime import datetime, timedelta, timezone
from functools import cache
from importlib.metadata import version
import json
import math
import os
from pathlib import Path
import runpy
import subprocess

import swisseph as swe

ROOT = Path(__file__).resolve().parents[1]
FIXTURES = ROOT / "src/panchang/__tests__/fixtures"
# Reuse the independent generator's coordinates, version, flags and UT conversion.
oracle = runpy.run_path(str(ROOT / "scripts/generate-kundali-swiss-corpus.py"))
SEED = 20261216
DIVISIONS = (1, 9, 10, 60)
ANGLE_LIMIT = 0.012
FLAGS = swe.FLG_SWIEPH | swe.FLG_SIDEREAL | swe.FLG_SPEED


def configure(directory):
    corpus = json.loads((FIXTURES / "kundali-swiss-ephemeris-150.json").read_text())
    if swe.version != oracle["EXPECTED_SWISSEPH_VERSION"] or version("pyswisseph") != "2.10.3.2":
        raise RuntimeError("Use pyswisseph==2.10.3.2 with Swiss Ephemeris 2.10.03")
    if corpus["locations"] != oracle["CITIES"]:
        raise RuntimeError("City matrix differs from the independent generator")
    for item in corpus["source"]["ephemerisFiles"]:
        if oracle["sha256"](directory / item["name"]) != item["sha256"]:
            raise ValueError(f"Unexpected ephemeris hash for {item['name']}")
    # Swiss can otherwise prefer the environment over the verified files.
    os.environ.pop("SE_EPHE_PATH", None)
    swe.set_ephe_path(str(directory.resolve()))
    swe.set_sid_mode(swe.SIDM_LAHIRI)


def synthetic_inputs(seed):
    start = datetime(1950, 1, 1, tzinfo=timezone.utc)
    stop = datetime(2026, 12, 1, tzinfo=timezone.utc)
    minutes = (stop - start) // timedelta(minutes=1)
    state = seed
    cities = oracle["CITIES"]
    for index in range(3000):
        state = (1664525 * state + 1013904223) % 2**32
        date = start + timedelta(minutes=state * minutes // 2**32)
        yield date, cities[index % len(cities)]


def reference(date, city):
    local = date.astimezone(oracle["IST"]).isoformat()
    expected = oracle["generate_instant"](local, FLAGS)["expected"]
    positions = {key: body["longitude"] for key, body in expected["grahas"].items()}
    positions["lagna"] = expected["lagnaByCity"][city["id"]]
    return expected["ayanamsa"], positions


def write_edges(path):
    # Independently bracket both sides of each disputed ingress, including Pisces → Aries.
    cases = []
    for instant, graha in [
        ("1987-03-15T00:50:00+05:30", "sun"),
        ("1992-04-13T16:04:00+05:30", "sun"),
        ("2011-05-08T13:38:00+05:30", "jupiter"),
    ]:
        for hours in (-12, 0, 12):
            date = datetime.fromisoformat(instant) + timedelta(hours=hours)
            position = reference(date, oracle["CITIES"][0])[1][graha]
            cases.append(dict(dateUtc=oracle["utc_iso"](date), graha=graha, longitude=position))
    # The remaining angular/sign exceptions from the two pre-correction runs.
    for instant, graha in [
        ("1974-02-05T18:24Z", "venus"),
        ("1974-02-06T21:15Z", "venus"),
        ("1974-02-11T23:40Z", "venus"),
        ("1974-02-20T04:53Z", "venus"),
        ("1977-04-30T20:01Z", "rahu"),
        ("1977-04-30T20:01Z", "ketu"),
        ("1993-11-09T18:36Z", "saturn"),
        ("2006-08-07T21:13Z", "venus"),
        ("2008-08-01T06:48Z", "venus"),
        ("2025-10-21T04:06Z", "moon"),
        # Holdout and the two consecutive birth minutes bracketing re-entry.
        ("1966-11-03T06:15Z", "saturn"),
        ("1966-11-03T06:25Z", "saturn"),
        ("1966-11-03T06:26Z", "saturn"),
        # Direct motion. The intervening minute is independently tested as
        # a reference disagreement in lahiri.integration.test.ts.
        ("2025-03-29T16:14Z", "saturn"),
        ("2025-03-29T16:16Z", "saturn"),
    ]:
        date = datetime.fromisoformat(instant)
        position = reference(date, oracle["CITIES"][0])[1][graha]
        cases.append(dict(dateUtc=oracle["utc_iso"](date), graha=graha, longitude=position))
    path.write_text(json.dumps(cases, indent=2) + "\n")


def segment(degrees, divisor):
    return math.floor((degrees % 360) * divisor / 30)


@cache
def division_edges(divisor):
    return [i * 30 / divisor for i in range(12 * divisor)]


def division_sign(degrees, divisor):
    # Independent BPHS 6.12–14 lookup, one-based starting signs by natal sign.
    starts = {
        9: (1, 10, 7, 4, 1, 10, 7, 4, 1, 10, 7, 4),
        10: (1, 10, 3, 12, 5, 2, 7, 4, 9, 6, 11, 8),
    }
    index = bisect_right(division_edges(divisor), degrees % 360) - 1
    sign, part = divmod(index, divisor)
    return (starts[divisor][sign] - 1 + part) % 12


def audit(seed, baseline, divisions=False):
    if baseline:
        samples = [(datetime.fromisoformat(t), city)
                   for t in oracle["LOCAL_INSTANTS"] for city in oracle["CITIES"]]
    else:
        samples = list(synthetic_inputs(seed))
    inputs = [dict(dateUtc=oracle["utc_iso"](date), **city) for date, city in samples]
    run = subprocess.run(
        ["node", "--import", "tsx", "scripts/sample-kundali.mts"]
        + (["--divisions"] if divisions else []), cwd=ROOT,
        input=json.dumps(inputs), stdout=subprocess.PIPE, text=True, check=True,
    )
    rows = json.loads(run.stdout)
    totals = {d: Counter(charts=0, positions=0, plusOneMinuteLagnaChanges=0) for d in DIVISIONS}
    maxima = Counter()
    exceptions = []
    division_exceptions = []
    near_sign_edge = Counter(charts=0, positions=0)
    mean_experiment = Counter(chartMismatches=0, overTolerance=0)
    for (date, city), request, row in zip(samples, inputs, rows, strict=True):
        mean, expected = reference(date, city)
        actual = row["positions"]
        if row["dateUtc"] != request["dateUtc"] or set(expected) != set(actual):
            raise ValueError("Incomplete or misaligned chart")
        if divisions:
            for divisor in (9, 10):
                positions = row["divisions"][f"d{divisor}"]
                for body, target in expected.items():
                    position = positions[body]
                    reference_sign = division_sign(target, divisor)
                    if position["rashiIndex"] != reference_sign:
                        division_exceptions.append(dict(
                            division=divisor, city=city["id"], utc=row["dateUtc"], body=body,
                            actual=actual[body], reference=target, sign=position["rashiIndex"],
                            referenceSign=reference_sign, boundary=position["boundary"],
                        ))
        # Diagnostic only. Proximity to an edge never excuses a sign mismatch.
        close = sum(abs(math.remainder(v, 30)) <= ANGLE_LIMIT for v in actual.values())
        near_sign_edge["positions"] += close
        near_sign_edge["charts"] += int(close > 0)
        # Model experiment only. Hold every other input constant and replace the
        # app's mean offset with Swiss mean Lahiri, without altering production.
        offset = row["ayanamsa"] - mean
        maxima["meanAyanamsa"] = max(maxima["meanAyanamsa"], abs(offset))
        adjusted = {k: v + offset for k, v in actual.items()}
        mean_experiment["chartMismatches"] += int(any(
            segment(adjusted[k], 1) != segment(v, 1) for k, v in expected.items()
        ))
        for key, target in expected.items():
            error = (actual[key] - target + 180) % 360 - 180
            residual = error + offset
            mean_experiment["overTolerance"] += int(abs(residual) > ANGLE_LIMIT)
            maxima[key] = max(maxima[key], abs(error))
            if abs(error) > ANGLE_LIMIT or segment(actual[key], 1) != segment(target, 1):
                exceptions.append(dict(city=city["id"], utc=row["dateUtc"], body=key,
                                       actual=actual[key], reference=target, error=error,
                                       meanOffset=offset, residual=residual,
                                       signEdgeDistance=abs(math.remainder(actual[key], 30))))
        for d, counts in totals.items():
            wrong = sum(segment(actual[k], d) != segment(v, d) for k, v in expected.items())
            counts["positions"] += wrong
            counts["charts"] += int(wrong > 0)
            changed = segment(actual["lagna"], d) != segment(row["later"], d)
            counts["plusOneMinuteLagnaChanges"] += int(changed)
    print(json.dumps(dict(
        seed=None if baseline else seed, charts=len(rows), divisions=totals, maxDegrees=maxima,
        withinAngleLimitOfSignEdge=near_sign_edge,
        meanLahiriExperiment=mean_experiment, d1OrAngularExceptions=exceptions,
        **({"divisionalSignExceptions": division_exceptions} if divisions else {}),
    ), indent=2))
    return bool(exceptions or division_exceptions) or maxima["meanAyanamsa"] > 0.005


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--ephemeris-path", type=Path, required=True)
    parser.add_argument("--divisions", action="store_true", help="Also require exact D9 and D10 signs")
    parser.add_argument("--write-edges", type=Path, help="Only emit independent regression fixtures")
    sample = parser.add_mutually_exclusive_group()
    sample.add_argument("--seed", type=int, default=SEED)
    sample.add_argument("--baseline", action="store_true", help="Use the original 150 charts")
    args = parser.parse_args()
    configure(args.ephemeris_path)
    if args.write_edges:
        write_edges(args.write_edges)
    else:
        raise SystemExit(int(audit(args.seed, args.baseline, args.divisions)))
