"""PRD-47. Reproduce the exploratory sample with the pinned Swiss oracle.

Run from mobile/ after npm ci. See src/panchang/KUNDALI_VERIFICATION.md.
No app-generated positions are used to produce expected values.
"""
import argparse
from collections import Counter
from datetime import datetime, timedelta, timezone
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
        for hours in (-12, 12):
            date = datetime.fromisoformat(instant) + timedelta(hours=hours)
            position = reference(date, oracle["CITIES"][0])[1][graha]
            cases.append(dict(dateUtc=oracle["utc_iso"](date), graha=graha, longitude=position))
    path.write_text(json.dumps(cases, indent=2) + "\n")


def segment(degrees, divisor):
    return math.floor((degrees % 360) * divisor / 30)


def audit(seed, baseline):
    if baseline:
        samples = [(datetime.fromisoformat(t), city)
                   for t in oracle["LOCAL_INSTANTS"] for city in oracle["CITIES"]]
    else:
        samples = list(synthetic_inputs(seed))
    inputs = [dict(dateUtc=oracle["utc_iso"](date), **city) for date, city in samples]
    run = subprocess.run(
        ["node", "--import", "tsx", "scripts/sample-kundali.mts"], cwd=ROOT,
        input=json.dumps(inputs), stdout=subprocess.PIPE, text=True, check=True,
    )
    rows = json.loads(run.stdout)
    totals = {d: Counter(charts=0, positions=0, plusOneMinuteLagnaChanges=0) for d in DIVISIONS}
    candidate = {d: Counter(charts=0, positions=0) for d in DIVISIONS}
    candidate_max = Counter()
    maxima = Counter()
    exceptions = []
    mean_experiment = Counter(chartMismatches=0, overTolerance=0)
    for (date, city), request, row in zip(samples, inputs, rows, strict=True):
        mean, expected = reference(date, city)
        actual = row["positions"]
        if row["dateUtc"] != request["dateUtc"] or set(expected) != set(actual):
            raise ValueError("Incomplete or misaligned chart")
        # Model experiment only. Hold every other input constant and replace the
        # app's linear term with Swiss mean Lahiri, without altering production.
        offset = row["ayanamsa"] - mean
        maxima["meanAyanamsa"] = max(maxima["meanAyanamsa"], abs(offset))
        adjusted = {k: v + offset for k, v in actual.items()}
        mean_experiment["chartMismatches"] += int(any(
            segment(adjusted[k], 1) != segment(v, 1) for k, v in expected.items()
        ))
        # Mean nodes have no apparent-longitude nutation term.
        trial = {
            k: v + row["ayanamsa"] - row["epochMean"]
            - (0 if k in ("rahu", "ketu") else row["nutation"])
            for k, v in actual.items()
        }
        candidate_max["meanAyanamsa"] = max(candidate_max["meanAyanamsa"], abs(row["epochMean"] - mean))
        for key, target in expected.items():
            trial_error = abs((trial[key] - target + 180) % 360 - 180)
            candidate_max[key] = max(candidate_max[key], trial_error)
            error = (actual[key] - target + 180) % 360 - 180
            residual = error + offset
            mean_experiment["overTolerance"] += int(abs(residual) > 0.012)
            maxima[key] = max(maxima[key], abs(error))
            if abs(error) > 0.012 or segment(actual[key], 1) != segment(target, 1):
                exceptions.append(dict(city=city["id"], utc=row["dateUtc"], body=key,
                                       actual=actual[key], reference=target, error=error,
                                       meanOffset=offset, residual=residual))
        for model, summary in [(actual, totals), (trial, candidate)]:
            for d, counts in summary.items():
                wrong = sum(segment(model[k], d) != segment(v, d) for k, v in expected.items())
                counts["positions"] += wrong
                counts["charts"] += int(wrong > 0)
        for d, counts in totals.items():
            changed = segment(actual["lagna"], d) != segment(row["later"], d)
            counts["plusOneMinuteLagnaChanges"] += int(changed)
    print(json.dumps(dict(
        seed=None if baseline else seed, charts=len(rows), divisions=totals, maxDegrees=maxima,
        meanLahiriExperiment=mean_experiment, d1OrAngularExceptions=exceptions,
        epochAndNutationExperiment=dict(divisions=candidate, maxDegrees=candidate_max),
    ), indent=2))
    return bool(exceptions) or maxima["meanAyanamsa"] > 0.005


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--ephemeris-path", type=Path, required=True)
    parser.add_argument("--write-edges", type=Path, help="Only emit independent ingress brackets")
    sample = parser.add_mutually_exclusive_group()
    sample.add_argument("--seed", type=int, default=SEED)
    sample.add_argument("--baseline", action="store_true", help="Use the original 150 charts")
    args = parser.parse_args()
    configure(args.ephemeris_path)
    if args.write_edges:
        write_edges(args.write_edges)
    else:
        raise SystemExit(int(audit(args.seed, args.baseline)))
