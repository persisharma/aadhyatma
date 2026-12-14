import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getComicBook, comicPageIndex } from '../comicBooks';
import {
  comicEpisodeProgressId, comicEpisodeSpans, comicSpanAt, kathaProgressId, kidsStoryProgressId,
  savedStoryPage, storyProgressFraction,
} from '../storyProgress';
import { library } from '../texts';

test('story progress ids are namespaced and cannot collide with a library text', () => {
  assert.equal(kidsStoryProgressId('krishna-janma'), 'kids-story:krishna-janma');
  assert.equal(comicEpisodeProgressId('balakanda-v1', 'bk-06'), 'comic:balakanda-v1:bk-06');
  assert.equal(kathaProgressId('satyanarayana-vrat-katha'), 'katha:satyanarayana-vrat-katha');
  for (const entry of library) assert.ok(!entry.id.includes(':'), `${entry.id} contains a colon`);
  // The reading-progress map splits keys on "::"; a story id must never contain it.
  for (const id of [kidsStoryProgressId('a'), comicEpisodeProgressId('b', 'c'), kathaProgressId('d')]) {
    assert.ok(!id.includes('::'));
  }
});

test('a saved page that no longer exists is treated as nothing saved', () => {
  assert.equal(savedStoryPage(undefined, 8), undefined);
  assert.equal(savedStoryPage({ verseIndex: 3 }, 8), 3);
  assert.equal(savedStoryPage({ verseIndex: 7 }, 8), 7);
  for (const bad of [8, 99, -1, 2.5, Number.NaN, Number.POSITIVE_INFINITY]) {
    assert.equal(savedStoryPage({ verseIndex: bad }, 8), undefined, String(bad));
    assert.equal(storyProgressFraction({ verseIndex: bad }, 8), undefined, String(bad));
  }
  assert.equal(savedStoryPage({ verseIndex: 0 }, 0), undefined);
  assert.equal(storyProgressFraction({ verseIndex: 3 }, 8), 0.5);
  assert.equal(storyProgressFraction({ verseIndex: 7 }, 8), 1);
});

for (const comicId of ['balakanda-v1', 'ayodhyakanda-v1']) {
  test(`${comicId}: episode spans tile the whole book and start where the reader opens the episode`, () => {
    const book = getComicBook(comicId)!;
    const spans = comicEpisodeSpans(book);
    assert.equal(spans.length, book.episodes.length, 'every episode has pages of its own');
    assert.equal(spans[0].start, 0);
    assert.equal(spans.reduce((sum, span) => sum + span.count, 0), book.pages.length);
    spans.forEach((span, i) => {
      assert.ok(span.count > 0);
      if (i > 0) assert.equal(span.start, spans[i - 1].start + spans[i - 1].count);
      assert.equal(span.start, comicPageIndex(book, span.episodeId), span.episodeId);
    });
    for (let page = 0; page < book.pages.length; page++) {
      const span = comicSpanAt(spans, page)!;
      assert.ok(page >= span.start && page < span.start + span.count);
    }
    // Out-of-range pages fail soft.
    assert.equal(comicSpanAt(spans, -5), spans[0]);
    assert.equal(comicSpanAt(spans, 10_000), spans[spans.length - 1]);
    assert.equal(comicSpanAt([], 3), undefined);
  });
}
