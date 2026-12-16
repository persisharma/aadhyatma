"""Offline audit of the Ujjain fixture. Run with pyswisseph==2.10.3.2.

Uses Swiss Ephemeris with the built-in Moshier ephemeris. No Vedansh
astronomy, calendar tables, festival dates or network requests are inputs.
See docs/engineering/panchang-day-rule-audit-2026-12.md for the convention.
"""

import re
from collections import defaultdict
from datetime import date, timedelta
from functools import lru_cache
from pathlib import Path

import swisseph as swe

UJJAIN = (75.7885, 23.1765, 494)
DAY = timedelta(days=1)
FIRST, AFTER = date(2024, 1, 1), date(2036, 1, 1)
FIXTURE = Path(__file__).resolve().parents[1] / 'src/panchang/__tests__/fixtures/pradoshUjjain.ts'


def midnight(day):
    return swe.julday(day.year, day.month, day.day, -5.5)


def phase(jd):
    def longitude(body):
        return swe.calc_ut(jd, body, swe.FLG_MOSEPH)[0][0]

    return (longitude(swe.MOON) - longitude(swe.SUN)) % 360


def crossing(start, target):
    """The desired elongation is less than 36 hours ahead in this bracket."""
    lo, hi = start, start + 1.5
    for _ in range(26):
        mid = (lo + hi) / 2
        if (phase(mid) - target) % 360 < 180:
            hi = mid
        else:
            lo = mid
    return hi


@lru_cache(maxsize=16)
def sun(day, event):
    status, times = swe.rise_trans(midnight(day), swe.SUN, event, UJJAIN, flags=swe.FLG_MOSEPH)
    if status != 0:
        raise ValueError(f'Missing solar event on {day}')
    return times[0]


def coverage(day, start, end):
    sunset = sun(day, swe.CALC_SET)
    close = sunset + (sun(day + DAY, swe.CALC_RISE) - sunset) / 5
    return max(0, min(end, close) - max(start, sunset))


def calculate():
    result = defaultdict(list)
    # Include adjacent years so a tithi straddling New Year cannot disappear.
    day = FIRST - 2 * DAY
    while day <= AFTER:
        jd = midnight(day)
        angle = phase(jd)
        for paksha, degrees in [('shukla', 144), ('krishna', 324)]:
            if (degrees - angle) % 360 > 15:
                continue
            start = crossing(jd, degrees)
            if start >= jd + 1:
                continue
            end = crossing(start, degrees + 12)
            # Max compares the date second, so equal coverage picks the later day.
            length, chosen = max((coverage(d, start, end), d) for d in (day, day + DAY))
            if length == 0:
                chosen = day if start < sun(day, swe.CALC_RISE) else day + DAY
            if FIRST <= chosen < AFTER:
                result[paksha, chosen.year].append(chosen.strftime('%m-%d'))
        day += DAY
    return dict(result)


def main():
    reference = {}
    for paksha, rows in re.findall(r"'pradosh-vrat-(\w+)': \{([^}]+)\}", FIXTURE.read_text()):
        for year, dates in re.findall(r"(\d{4}): '([^']+)'", rows):
            reference[paksha, int(year)] = dates.split()
    calculated = calculate()
    differences = [f'{k}: {calculated.get(k)} vs {reference.get(k)}'
                   for k in sorted(calculated.keys() | reference.keys())
                   if calculated.get(k) != reference.get(k)]
    if differences:
        raise SystemExit('\n'.join(differences))
    print(f'{sum(map(len, calculated.values()))} Pradosh dates match Swiss Ephemeris in Ujjain.')


if __name__ == '__main__':
    main()
