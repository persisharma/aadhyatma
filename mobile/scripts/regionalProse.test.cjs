/* global __dirname, __filename */
// Run in an isolated Node test process. Install the Metro projection in memory
// so these checks exercise the readers with exactly what development receives.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { bundledPreview, proseManifest } = require('./bundledRegionalPreview.cjs');
const { previewContent } = require('./regionalPreview.cjs');
const pack = bundledPreview();

test('regional prose reaches the readers in development and leaves release modules unchanged', {
  skip: !pack?.proseVersion && !fs.existsSync(path.resolve(__dirname, '../../docs/content-parity')),
}, () => {
  assert.ok(pack?.proseVersion);
  const src = path.resolve(__dirname, '../src');
  const { require: load } = require('tsx/cjs/api');
  const read = name => load(path.join(src, name), __filename);
  const { regionalText, regionalParagraphs } = read('utils/regionalProse.ts');
  const { commentaryByLang, contentByLang } = read('utils/localize.ts');
  const { kannadaTextKitSafe } = read('utils/kannadaTextKitSafe.ts');
  const { comicReadingLanguage, comicPanelCopy } = read('data/comicBooks/readingLanguage.ts');
  const { getComicBook } = read('data/comicBooks/index.ts');
  const books = ['balakanda-v1', 'ayodhyakanda-v1'].map(getComicBook);
  for (const book of books) {
    assert.equal(comicReadingLanguage('mr', { ...book }), 'hi');
    assert.equal(comicReadingLanguage('te', { ...book }), 'en');
  }

  const counts = { gu: 0, kn: 0, mr: 0, te: 0 };
  const { files } = proseManifest(pack);
  assert.equal(Object.keys(files).length, 5);
  for (const name of Object.keys(files)) {
    const filename = path.join(src, 'data/regional-prose', name + '.json');
    const original = fs.readFileSync(filename);
    assert.equal(previewContent(pack, filename, original, false), original);
    assert.equal(previewContent(null, filename, original, true), original);
    const table = require(filename);
    const projected = JSON.parse(previewContent(pack, filename, original, true));
    for (const [pair, native] of Object.entries(table)) {
      for (const [lang, text] of Object.entries(native)) assert.deepEqual(projected[pair][lang], text);
    }
    const before = JSON.parse(original);
    Object.assign(table, projected);
    for (const [pair, translations] of Object.entries(projected)) {
      if (pair === 'source') continue;
      const [hi, en] = JSON.parse(pair);
      const resolve = Array.isArray(hi) ? commentaryByLang : contentByLang;
      assert.equal(resolve('hi', hi, en), hi);
      assert.equal(resolve('en', hi, en), en);
      for (const [lang, value] of Object.entries(translations)) {
        if (!before[pair]?.[lang]) counts[lang]++;
        const lookup = Array.isArray(hi) ? regionalParagraphs : regionalText;
        assert.deepEqual(lookup(lang, hi, en), value);
        if (lang === 'kn') for (const line of [value].flat()) assert.equal(kannadaTextKitSafe(line), line);
      }
    }
  }
  assert.deepEqual(counts, require('../../docs/content-parity/regional-prose/manifest.json').totals);
  const { KATHA_CONTENT } = read('panchang/kathaContent.ts');
  const { kathaTitle, kathaParagraphs } = read('panchang/kathaLanguage.ts');
  const { kidsStories, storyText } = read('data/kidsStories/index.ts');
  for (const lang of Object.keys(counts)) {
    const field = lang[0].toUpperCase() + lang[1];
    for (const entry of KATHA_CONTENT) {
      const title = entry['title' + field] || regionalText(lang, entry.titleHi, entry.titleEn);
      assert.ok(title, entry.id);
      assert.equal(kathaTitle(lang, entry), title);
      for (const s of entry.sections) {
        const expected = s['body' + field] || regionalParagraphs(lang, s.bodyHi, s.bodyEn);
        assert.ok(expected?.length, entry.id + ' ' + lang);
        assert.deepEqual(kathaParagraphs(lang, s), expected);
      }
    }
    for (const story of kidsStories) {
      for (const part of [story.title, story.description, story.takeaway, ...story.pages.flatMap(page =>
        [page.title, page.text, page.dialogue?.speaker, page.dialogue?.text])]) {
        if (!part?.hi) continue;
        const text = part[lang] || regionalText(lang, part.hi, part.en);
        assert.ok(text, story.id + ' ' + lang);
        assert.equal(storyText(part, lang), text);
      }
    }
    for (const book of books) {
      assert.equal(comicReadingLanguage(lang, book), lang);
      for (const episode of book.episodes) {
        for (const panel of episode.panels) {
          const copy = comicPanelCopy(lang, panel);
          for (const key of ['narration', 'speaker', 'dialogue', 'note']) {
            if (!panel.hi[key]) continue;
            const expected = panel[lang]?.[key] || regionalText(lang, panel.hi[key], panel.en[key]);
            assert.equal(copy[key], expected, panel.id + ' ' + lang + ' ' + key);
          }
        }
      }
    }
  }
});
