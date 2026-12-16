import { e_tilt, MakeTime, type AstroTime } from 'astronomy-engine';

// Mean Lahiri at JD 2451545 UT (swe.get_ayanamsa_ut, SIDM_LAHIRI).
const J2000_MEAN_LAHIRI = 23.857092353708822;

// IAU 2006 general precession in longitude p_A, arcseconds. See ERFA p06e.
// Both arguments use Julian centuries TT, including the UT reference instant.
function precession(ttDays: number): number {
  const t = ttDays / 36525;
  return t * (5028.796195 + t * (1.1054348 + t * (0.00007964
    + t * (-0.000023857 - t * 0.0000000383))));
}
const REFERENCE_PRECESSION = precession(MakeTime(0).tt);

// This is also the mean value reported on the chart and used by mean nodes.
export function meanLahiri(time: AstroTime): number {
  return J2000_MEAN_LAHIRI + (precession(time.tt) - REFERENCE_PRECESSION) / 3600;
}

// Astronomy Engine gives true-of-date longitudes and apparent sidereal time.
// Use the matching equinox for classical grahas and the rising ecliptic.
export function apparentLahiri(time: AstroTime): number {
  return meanLahiri(time) + e_tilt(time).dpsi / 3600;
}
