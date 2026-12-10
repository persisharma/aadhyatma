import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { granthThumbnails, granthTileThumbnails, kathaChapterThumbnails, saptahDayThumbnails } from '@assets/library-thumbnails';
import provenance from '@assets/library-thumbnails/provenance.json';
import { saptahDays } from '@/data/bhagavat-saptah';
import { kathaChapters } from '@/data/katha-vachan';
import { library } from '@/data/texts';
import { WIDE_COVER_RATIO } from '@/components/launcherTile';

test('every visible Granth, Katha Vachan chapter and Saptah day has painted artwork', () => {
  expect(Object.keys(granthThumbnails).sort()).toEqual(
    library.filter(entry => entry.category === 'granth' && !entry.hidden).map(entry => entry.id).sort(),
  );
  expect(Object.keys(granthTileThumbnails).sort()).toEqual(Object.keys(granthThumbnails).sort());
  expect(Object.keys(kathaChapterThumbnails).map(Number)).toEqual(kathaChapters.map(chapter => chapter.chapter));
  expect(Object.keys(saptahDayThumbnails).map(Number)).toEqual(saptahDays.map(day => day.day));
});

test('bundled artwork matches its recorded sources and leaves the download budget bounded', () => {
  const assets = join(__dirname, '../../../assets');
  const thumbnails = join(assets, 'library-thumbnails');
  const names = Object.keys(provenance.assets);
  expect(readdirSync(thumbnails).filter(file => file.endsWith('.webp')).sort())
    .toEqual(names.map(name => `${name}.webp`).sort());
  const sha256 = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex');
  let totalBytes = 0;
  let wideTileBytes = 0;
  for (const [name, asset] of Object.entries(provenance.assets)) {
    const file = readFileSync(join(thumbnails, `${name}.webp`));
    expect(sha256(file)).toBe(asset.sha256);
    expect(sha256(readFileSync(join(assets, asset.source)))).toBe(asset.sourceSha256);
    if (name.startsWith('granth-tile-')) wideTileBytes += file.length;
    else totalBytes += file.length;
  }
  expect(totalBytes).toBeLessThan(450_000);
  expect(wideTileBytes).toBeLessThan(220_000);
});

test('wide Granth covers share one export proportion and are only cropped, never stretched, by the 72pt tile', () => {
  const tiles = Object.entries(provenance.assets).filter(([name]) => name.startsWith('granth-tile-'));
  expect(tiles.map(([name]) => name.slice('granth-tile-'.length)).sort()).toEqual(Object.keys(granthTileThumbnails).sort());
  // The 72pt launcher tile crops this proportion with `cover` (design.md §96).
  const frame = WIDE_COVER_RATIO;
  for (const [, asset] of tiles) {
    const [, , cropWidth, cropHeight] = asset.crop;
    expect(Math.abs(asset.width / asset.height / frame - 1)).toBeLessThan(0.02);
    expect(Math.abs(cropWidth / cropHeight / (asset.width / asset.height) - 1)).toBeLessThan(0.01);
  }
});
