import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { granthThumbnails, kathaChapterThumbnails, saptahDayThumbnails } from '@assets/library-thumbnails';
import provenance from '@assets/library-thumbnails/provenance.json';
import { saptahDays } from '@/data/bhagavat-saptah';
import { kathaChapters } from '@/data/katha-vachan';
import { library } from '@/data/texts';

test('every visible Granth, Katha Vachan chapter and Saptah day has painted artwork', () => {
  expect(Object.keys(granthThumbnails).sort()).toEqual(
    library.filter(entry => entry.category === 'granth' && !entry.hidden).map(entry => entry.id).sort(),
  );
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
  for (const [name, asset] of Object.entries(provenance.assets)) {
    const file = readFileSync(join(thumbnails, `${name}.webp`));
    expect(sha256(file)).toBe(asset.sha256);
    expect(sha256(readFileSync(join(assets, asset.source)))).toBe(asset.sourceSha256);
    totalBytes += file.length;
  }
  expect(totalBytes).toBeLessThan(450_000);
});
