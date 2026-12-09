# Pustakalay artwork thumbnails

The registry in `index.ts` maps stable Granth IDs, Katha Vachan chapter numbers, and Bhagavat Saptah day numbers to bundled paintings. Add or replace an image in the registry and record the source, crop and SHA-256 hashes in `provenance.json`. The artwork is decorative. Card titles carry the reading's accessible name.

These are WebP thumbnails of existing Vedansh paintings with a 216-pixel longest side. Use a square crop for a centred subject or a wider crop for a scene with several figures. The whole crop fits inside the 52-point book thumbnail or 92-point chapter thumbnail. Review the image at those sizes. Use a representative scene or object from the actual text. Rahim uses an illustrated manuscript still life.

The crop is recorded in source pixels as x, y, width, and height. The exports use libwebp 1.6.0.

```sh
cwebp -q 84 -m 6 -crop X Y WIDTH HEIGHT -resize 216 0 SOURCE -o THUMBNAIL.webp
```

Keep the entire set below 450,000 bytes. The coverage test checks every visible book, chapter and day against the registry and verifies the source and export hashes.
