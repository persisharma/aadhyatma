import { kathaChapters, kathaCount, getKathaChapter, KATHA_VACHAN } from '../katha-vachan';
import { buildBookmarkTarget, buildEntryStartTarget, buildProgressTarget } from '@/navigation/entryRoutes';
import { formatLocation } from '@/utils/formatLocation';
import { library } from '../texts';

test('the Granth index, all 93 saved locations and all 22 recitations match the manuscript', () => {
  const entry = library.find(row => row.id === KATHA_VACHAN)!;
  expect(buildEntryStartTarget(entry)).toEqual({ screen: 'KathaVachanChapters', params: {} });
  expect(entry.addedInVersion).toBe('1.5.8');
  expect(entry.verseCount).toBe(kathaCount);
  const ids: string[] = [];
  let recitations = 0;
  for (const summary of kathaChapters) {
    const group = getKathaChapter(summary.chapter);
    expect(group.stories).toHaveLength(summary.verseCount);
    expect(summary.firstStory).toBe(ids.length + 1);
    group.stories.forEach((story, verseIndex) => {
      ids.push(story.id);
      expect(story.titleHi).toBeTruthy();
      expect(story.sourceUrl).toMatch(/^https:\/\//);
      expect(story.reference.length).toBeGreaterThan(8);
      expect(story.bodyHi).toHaveLength(story.verseRef ? 4 : 3);
      if (story.verseIndex !== undefined) {
        recitations++;
        expect(story.verseRef).toBeTruthy();
        expect(story.bodyHi[story.verseIndex]).toBeTruthy();
      }
      const location = { sourceId: KATHA_VACHAN, chapter: group.chapter, verseIndex };
      const expected = { screen: 'KathaVachanReader', params: { chapter: group.chapter, initialIndex: verseIndex } };
      expect(formatLocation({ ...location, updatedAt: 0 })).toEqual({
        hi: `खंड ${group.chapter} · कथा ${ids.length}`,
        en: `Chapter ${group.chapter} · Katha ${ids.length}`,
      });
      expect(buildProgressTarget(location)).toEqual(expected);
      expect(buildBookmarkTarget({ ...location, id: story.id, savedAt: 1, previewHi: story.titleHi, previewEn: '' })).toEqual(expected);
    });
  }
  expect(ids).toEqual(Array.from({ length: 93 }, (_, i) => `katha-${String(i + 1).padStart(2, '0')}`));
  expect(recitations).toBe(22);
});
