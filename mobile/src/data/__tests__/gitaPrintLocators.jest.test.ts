import { getGitaChapter, gitaChaptersManifest } from '../gita';

it('ships all Gita chapters without print-edition note locators', () => {
  const affected = [];
  for (const { chapter } of gitaChaptersManifest) {
    for (const verse of getGitaChapter(chapter).verses) {
      const matches = JSON.stringify(verse).match(/\(\s*टिप्पणी\s*प0\s*\d+(?:\.\d+)?\s*\)/g);
      if (matches) affected.push({ id: verse.id, matches });
    }
  }
  expect(affected).toEqual([]);
});

it('keeps the sentence boundary around the four-digit note in Gita 18.76', () => {
  const verse = getGitaChapter(18).verses[75];
  expect(verse.id).toBe('bg-18-76');
  expect(verse.commentaryHi.join('\n')).toContain('व्याकुलता बड़ी विचित्र होती है। अर्जुन');
});

it('retains notes that do not use the print locator format', () => {
  const verse = getGitaChapter(18).verses[65];
  expect(verse.commentaryHi.join('\n')).toContain('मिट जाते हैं (टिप्पणी 973.1)।');
});
