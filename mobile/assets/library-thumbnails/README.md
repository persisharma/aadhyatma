# Pustakalay artwork thumbnails

The registry in `index.ts` maps stable Granth IDs, Katha Vachan chapter numbers, and Bhagavat Saptah day numbers to bundled paintings. Add or replace an image in the registry and record the source, crop and SHA-256 hashes in `provenance.json`. The artwork is decorative. Card titles carry the reading's accessible name.

These are 216 × 216 WebP crops of existing Vedansh paintings. Compose the crops so the main figures read clearly and the artwork fills the frame edge to edge. Review images in the square Granth grid tile, the 52-point book row thumbnail, and the 104-point-wide, full-height chapter column, including at enlarged text sizes. Use a representative scene or object from the actual text. Rahim uses an illustrated manuscript still life.

The crop is recorded in source pixels as x, y, width, and height. The exports use libwebp 1.6.0.

```sh
cwebp -q 84 -m 6 -crop X Y WIDTH HEIGHT -resize 216 216 SOURCE -o THUMBNAIL.webp
```

Keep the entire set below 450,000 bytes. The coverage test checks every visible book, chapter and day against the registry and verifies the source and export hashes.
