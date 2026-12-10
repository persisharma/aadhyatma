import fs from 'fs';
import path from 'path';

/**
 * One reader control layout (design.md §56.2). Every reader that carries the
 * read-aloud pill lays its controls out through the measured `ReaderControlRow`,
 * never through hand-placed absolute slots, and every multi-page verse reader
 * offers the "आरंभ" return. A new reader fails here until it follows suit.
 */
const dir = path.join(__dirname, '..');
const readers = fs.readdirSync(dir).filter((f) => /ReaderScreen\.tsx$/.test(f));
const source = (file: string) => fs.readFileSync(path.join(dir, file), 'utf8');

// Picture pagers with their own overlay controls; they carry no language/routine group.
const OWN_LAYOUT = ['ComicReaderScreen.tsx', 'KidsStoryReaderScreen.tsx'];
// Prose and lesson readers page a handful of sections and have no verse 1 to return to.
const NO_JUMP = [
  ...OWN_LAYOUT, 'BhagavatSaptahReaderScreen.tsx', 'KathaVachanReaderScreen.tsx',
  'PitruParichayReaderScreen.tsx', 'SanatanReaderScreen.tsx', 'VratKathaReaderScreen.tsx',
];

test('the reader set is the one this table was written for', () => {
  expect(readers.length).toBeGreaterThanOrEqual(30);
  for (const file of [...OWN_LAYOUT, ...NO_JUMP]) expect(readers).toContain(file);
});

test.each(readers.filter((f) => !OWN_LAYOUT.includes(f)))('%s lays its controls out through ReaderControlRow', (file) => {
  const text = source(file);
  expect(text).toContain('<ReaderControlRow quickSettings');
  expect(text).toMatch(/trailing=\{<ReadAloudButton /);
  expect(text).not.toMatch(/readAloudSlot|autoSlideSlot|japaSlot|styles\.toolbar/);
});

test.each(readers.filter((f) => !NO_JUMP.includes(f)))('%s offers the return to the first verse', (file) => {
  const text = source(file);
  expect(text).toMatch(/<JumpToStartButton onPress=\{goToStart\}/);
});

test('both prose katha readers carry Share on the unit', () => {
  for (const file of ['BhagavatSaptahReaderScreen.tsx', 'KathaVachanReaderScreen.tsx']) {
    expect(source(file)).toContain('<ShareButton');
  }
});
