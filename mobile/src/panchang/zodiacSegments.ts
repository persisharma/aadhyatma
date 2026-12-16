// Equal sectors only. 108 is both the pada grid and the D9 segment grid.
// Segment number is not the rashi in a divisional chart.
export const grids = { rashi: 12, nakshatra: 27, pada: 108, d10: 120, d60: 720 } as const;
export type Grid = keyof typeof grids;

export function segmentIndex(longitude: number, grid: Grid): number {
  if (!Number.isFinite(longitude)) throw new RangeError('Invalid longitude');
  const remainder = longitude % 360;
  const degrees = remainder < 0 ? remainder + 360 : remainder;
  const count = grids[grid];
  // Compare to the rational edge itself. Dividing by a rounded sector width
  // can put an exact edge in the previous sector (e.g. 7 * 360 / 27).
  const index = Math.min(count - 1, Math.floor(degrees * count / 360));
  if (degrees < index * 360 / count) return index - 1;
  if (index + 1 < count && degrees >= (index + 1) * 360 / count) return index + 1;
  return index || 0; // normalize -0 at a negative full turn
}
