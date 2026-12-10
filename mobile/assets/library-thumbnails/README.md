# Pustakalay artwork thumbnails

The registry in `index.ts` maps stable Granth IDs, Katha Vachan chapter numbers, and Bhagavat Saptah day numbers to bundled paintings. Add or replace an image in the registry and record the source, crop and SHA-256 hashes in `provenance.json`. The artwork is decorative. Card titles carry the reading's accessible name.

Square covers are 216 × 216 WebP. Tall reading rows use portrait crops when they keep the important figures in view. Review an image in each frame that uses it: the square Granth tile, the 52-point book or shortcut thumb, and the 92-point-wide, full-height chapter/day column at default and enlarged system text. Use a scene or object from the actual text. The Saptah entry uses Shukadeva and Parikshit. Its Continue row uses the saved day's art.

The crop is recorded in source pixels as x, y, width, and height. The exports use libwebp 1.6.0. Generated artwork has its retained master under `masters/`, with the prompt and reference in provenance. The app bundles only the small exports referenced by `index.ts`.

```sh
cwebp -q QUALITY -m 6 -crop X Y WIDTH HEIGHT -resize OUT_WIDTH OUT_HEIGHT SOURCE -o THUMBNAIL.webp
```

Keep the bundled set below 450,000 bytes. Use the recorded export quality, or 84 for original crops without a quality field. The coverage test checks every visible book, chapter and day against the registry and verifies source and export hashes.
