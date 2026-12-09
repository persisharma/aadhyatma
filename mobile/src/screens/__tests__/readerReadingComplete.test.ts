import fs from 'fs';
import path from 'path';

/**
 * The reading-complete rating moment is only as complete as the set of readers
 * that fire it. Reader bodies are copy-pasted (wiki: readers → Gotchas), so a
 * reader scaffolded without the completion hook would silently never earn the
 * rating ask on finish — the same failure mode readerReadDwell.test.ts guards
 * for the dwell rule. Every paged reader that runs useReadDwell must also run
 * useReadingComplete so finishing any reading can ask (design.md §54).
 */
const SCREENS_DIR = path.resolve(__dirname, '..');

const readers = fs
  .readdirSync(SCREENS_DIR)
  .filter((f) => f.endsWith('.tsx'))
  .map((f) => ({ file: f, src: fs.readFileSync(path.join(SCREENS_DIR, f), 'utf8') }))
  .filter(({ src }) => /\buseReadDwell\(/.test(src));

test('the scan finds the paged reader screens', () => {
  expect(readers.length).toBeGreaterThanOrEqual(22);
});

test.each(readers.map((r) => [r.file, r.src]))(
  '%s fires the reading-complete moment via useReadingComplete',
  (_file, src) => {
    expect(src).toMatch(/\buseReadingComplete\(/);
  }
);
