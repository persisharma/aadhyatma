/**
 * Height of every launcher tile at default text, icon or painted cover alike, so
 * Home and Pustakalay keep one row height (design.md §18, §96). Covers fill the
 * tile with `cover`, cropping their sides rather than shrinking the row.
 */
export const LAUNCHER_TILE_HEIGHT = 72;

/** Wide painted covers (Granth shelf, Home featured readings) are exported at 1.9:1. */
export const WIDE_COVER_RATIO = 1.9;

/**
 * Pustakalay tile height. Three columns keep 72pt. The two-column grid at enlarged
 * text is much wider, so a 72pt tile would trim heads and crowns off the covers;
 * there every tile, icon or cover, grows to the cover's own proportion instead.
 */
export const libraryTileHeight = (tileWidth: number, largeText: boolean) =>
  largeText
    ? Math.max(LAUNCHER_TILE_HEIGHT, Math.ceil((tileWidth - 2) / WIDE_COVER_RATIO) + 2)
    : LAUNCHER_TILE_HEIGHT;

/** Painted Home covers share whole-point tracks, including on fractional Android densities. */
export const HOME_COVER_GAP = 10;
export function homeCoverWidth(gridWidth: number, largeText: boolean) {
  const columns = largeText ? 2 : 3;
  return Math.floor((gridWidth - (columns - 1) * HOME_COVER_GAP) / columns);
}
