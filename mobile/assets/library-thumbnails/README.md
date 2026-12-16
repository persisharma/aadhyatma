# Pustakalay artwork thumbnails

The four illustrated scripture indexes use `granthArt` through
`src/data/granthListingArt.ts`. Every row has a bundled fallback from the
library or observance registries. Selected rows also display approved scenes
from the existing reader and devotional manifests once cached. No new master
is shipped. Repeated subjects and generic manuscript paintings remain pending
chapter-specific art review.

The registry in `index.ts` maps stable Granth IDs, Katha Vachan chapter numbers, and Bhagavat Saptah day numbers to bundled paintings. Add or replace an image in the registry and record the source, crop and SHA-256 hashes in `provenance.json`. The artwork is decorative. Card titles carry the reading's accessible name.

Square covers are 216 × 216 WebP. The Granth shelf uses wide `granth-tile-<granth id>` covers, 342 × 180 at quality 78, in the proportion of Home's featured reading tiles; export them with `python scripts/build-granth-tiles.py`, which reads the `granth-tile-*` crops from provenance and writes their hashes back. Crop a wide cover from the full width or height of a wide painting so no figure is cut. Valmiki Ramayan and Kabir have square portraits only, so theirs frame the head and shoulders until wide paintings exist. Tall reading rows use portrait crops when they keep the important figures in view. Review an image in each frame that uses it: the wide Granth tile, the 52-point book or shortcut thumb, and the 92-point-wide, full-height chapter/day column at default and enlarged system text. Use a scene or object from the actual text. The Saptah entry uses Shukadeva and Parikshit. Its Continue row uses the saved day's art.

The crop is recorded in source pixels as x, y, width, and height. The exports use libwebp 1.6.0. Generated artwork has its retained master under `masters/`, with the prompt and reference in provenance. The app bundles only the small exports referenced by `index.ts`.

```sh
cwebp -q QUALITY -m 6 -crop X Y WIDTH HEIGHT -resize OUT_WIDTH OUT_HEIGHT SOURCE -o THUMBNAIL.webp
```

Keep the square and row set below 450,000 bytes and the wide Granth covers below 220,000 bytes. Use the recorded export quality, or 84 for original crops without a quality field. The coverage test checks every visible book, chapter and day against the registry and verifies source and export hashes.

## Ramcharitmanas

The separate offline Manas collection has a 1,200,000-byte limit for 116 individual 152 × 226 WebP thumbnails. It does not change the shared library or wide cover budgets. In `manas/index.ts`, 001–109 follow the global part IDs. The seven selector images are 110–116 in book order. The short bilingual titles describe episodes within each range. The reader keeps its printed references and the shelf and search retain their established artwork.

Only the individual thumbnails are statically required. The eight original OpenAI-generated sheets are retained as compressed WebP masters for review. Each recorded crop is inset to avoid neighbouring cells. The reference images, prompts, crop rectangles and checksums are in `manas/provenance.json`. To reproduce an export with ImageMagick 7, use the recorded coordinates and dimensions.

```sh
magick "$source" -crop "${width}x${height}+${x}+${y}" +repage -resize '152x226!' -strip -quality 58 -define webp:method=6 "$thumbnail"
```
