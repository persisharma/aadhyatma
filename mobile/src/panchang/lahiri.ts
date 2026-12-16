import { e_tilt, type AstroTime } from 'astronomy-engine';

// Mean Lahiri at JD 2451545 UT (swe.get_ayanamsa_ut, SIDM_LAHIRI).
// Retain the linear rate, evaluated at the instant in Julian years from J2000.
// This is also the mean value reported on the chart and used by mean nodes.
export function meanLahiri(time: AstroTime): number {
  return 23.857092353708822 + 0.01396 * time.ut / 365.25;
}

// Astronomy Engine gives true-of-date longitudes and apparent sidereal time.
// Use the matching equinox for classical grahas and the rising ecliptic.
export function apparentLahiri(time: AstroTime): number {
  return meanLahiri(time) + e_tilt(time).dpsi / 3600;
}
