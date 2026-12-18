/* global __dirname */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const { applyReview, readReview } = require('./regionalReview.cjs');
const { previewContent } = require('./regionalPreview.cjs');
const { bundledPreview } = require('./bundledRegionalPreview.cjs');
const pack = bundledPreview();
const root = path.resolve(__dirname, '..');
const skip = !pack && !fs.existsSync(path.resolve(root, '../docs/content-parity'));

test('a missing decision, a changed target or a duplicate cannot release a flagged translation', () => {
  const raw = () => [['book', 'file', 0, 'id', { gu: 'જૂનું' }, { gu: 'number' }]];
  const decision = {
    index: 0, lang: 'gu', paragraph: 0, digest: createHash('sha256').update('જૂનું').digest('hex'),
    reason: 'corrected', text: 'નવું',
  };
  assert.throws(() => applyReview('part', raw(), []), /Unresolved/);
  assert.throws(() => applyReview('part', raw(), [{ ...decision, digest: '' }]), /Stale/);
  assert.throws(() => applyReview('part', raw(), [decision, decision]));
  const proof = { ...decision, reason: 'proofread', start: 0, tail: 0, insert: 'સુધારો' };
  assert.throws(() => applyReview('part', raw(), [decision, proof]), /Stale/);
  assert.throws(() => applyReview('part', raw(), [{ ...proof, tail: 99 }]), /Overlapping/);
  assert.equal(applyReview('part', raw(), [decision])[0][4].gu, 'નવું');
});

test('production data resolves real source pairs across study, prose, speech and sharing', { skip }, () => {
  const decisions = [...readReview().byPart.values()].flat();
  assert.equal(decisions.filter(r => !['copyedit', 'proofread'].includes(r.reason)).length, 200);
  assert.ok(decisions.some(r => r.reason === 'proofread'));
  const file = execFileSync(process.execPath, ['--import', 'tsx', 'scripts/build-regional.mts'], {
    cwd: root, encoding: 'utf8', env: { ...process.env, VEDANSH_REGIONAL_PREVIEW: 'invalid-directory' },
  });
  // Run the actual generated Metro module in this isolated Node test process.
  require('tsx/cjs');
  const read = name => require(path.join(root, 'src', name + '.ts'));
  const stub = path.resolve(root, 'src/utils/regionalEditionData.ts');
  read('utils/regionalEditionData');
  require.cache[stub].exports = require(file);
  const { verseMeaningByLang, contentByLang, commentaryByLang } = read('utils/localize');
  const { regionalEdition } = read('utils/regionalEdition');
  const { regionalBody } = read('utils/regionalMeanings');
  const { readingFor } = read('components/study/reading');
  const { buildVerseScript } = read('readAloud/verseScript');
  const { getSanatanTopics, getSanatanReadingPages, sanatanNarration } = read('data/sanatan-parichay/index');
  const { readerScript } = read('readAloud/readerScript');
  const { prepareForSpeech } = read('readAloud/pronounce');
  const prose = require('../src/data/regional-prose/labels.json');
  const projected = name => {
    const filename = path.join(root, 'src/data', name + '.json');
    return JSON.parse(previewContent(pack, filename, fs.readFileSync(filename), true));
  };
  const { withMeaningFallback } = read('data/valmiki-ramayan/index');
  const original = require('../src/data/valmiki-ramayan/chapter-01.json').verses;
  const expected = projected('valmiki-ramayan/chapter-01').verses;
  const garud = require('../src/data/garud-puran/chapter-01.json').verses[0];
  const body = regionalBody(garud, garud.bodyHi, garud.bodyEn);
  const { KATHA_CONTENT } = read('panchang/kathaContent');
  const { kathaParagraphs } = read('panchang/kathaLanguage');
  const { getComicBook } = read('data/comicBooks/index');
  const { comicReadingLanguage } = read('data/comicBooks/readingLanguage');
  const { kidsStories, storyText } = read('data/kidsStories/index');
  for (const lang of ['gu', 'kn', 'mr', 'te']) {
    const suffix = lang[0].toUpperCase() + lang.slice(1);
    const field = 'meaning' + suffix;
    const gita = require('../src/data/gita/chapter-18.json').verses;
    const adharma = { gu: 'અધર્મ', kn: 'ಅಧರ್ಮ', mr: 'अधर्म', te: 'అధర్మ' };
    assert.equal(gita[31].number, 32);
    assert.ok(verseMeaningByLang(lang, gita[31]).includes(adharma[lang]), lang);
    // Check the reader's actual label and language picker sample, not just script presence.
    const shortLived = { gu: 'કાયમી નથી', kn: 'ಶಾಶ್ವತವಲ್ಲ', mr: 'क्षणभंगुर आहे', te: 'శాశ్వతం కాదు' };
    const sesame = { gu: 'તલ', kn: 'ಎಳ್ಳು', mr: 'तीळ', te: 'నువ్వులు' };
    assert.equal(contentByLang(lang, 'अनित्य है', 'Impermanent'), shortLived[lang]);
    assert.equal(contentByLang(lang, 'तिल', 'Tila'), sesame[lang]);
    const transient = { gu: 'કાયમી નથી', kn: 'ಶಾಶ್ವತವಲ್ಲ', mr: 'क्षणभंगुर', te: 'శాశ్వతం కావు' };
    const chapter = require('../src/data/gita/chapter-02.json').verses;
    assert.equal(chapter[13].number, 14);
    assert.ok(verseMeaningByLang(lang, chapter[13]).includes(transient[lang]), lang);
    assert.ok(commentaryByLang(lang, chapter[13].commentaryHi, chapter[13].commentaryEn)
      .some(line => line.includes(transient[lang])), lang);
    // 9.30 describes single-minded devotion. A negative verb reverses the condition.
    const devotion = { gu: 'અનન્ય', kn: 'ಅನನ್ಯ', mr: 'अनन्य', te: 'అనన్య' };
    const verse930 = require('../src/data/gita/chapter-09.json').verses[29];
    assert.equal(verse930.number, 30);
    const gloss930 = verseMeaningByLang(lang, verse930);
    assert.ok(gloss930.includes(devotion[lang]), lang);
    if (lang === 'kn') assert.doesNotMatch(gloss930, /ಆರಾಧಿಸದಿದ್ದರೂ/);
    const options = { script: 'hi', meaning: lang, fallback: 'en' };
    const sample = chapter[46];
    const karma = { gu: 'કર્મ', kn: 'ಕರ್ಮ', mr: 'कर्म', te: 'కర్మ' };
    assert.equal(sample.number, 47);
    const preview = readingFor(sample, 'hi', options);
    assert.equal(preview.actual, lang);
    assert.equal(preview.script, 'hi');
    assert.ok(preview.meaning.includes(karma[lang]), lang);
    assert.equal(preview.meaning, verseMeaningByLang(lang, sample));
    for (const [i, source] of original.entries()) {
      const item = withMeaningFallback(source);
      assert.equal(verseMeaningByLang(lang, item), expected[i][field]);
      assert.equal(verseMeaningByLang('hi', item), item.meaningHi);
      assert.equal(verseMeaningByLang('en', item), item.meaningEn);
      assert.deepEqual(item.lines, expected[i].lines);
    }
    const verse = { ...original[0], deva: original[0].lines, latin: original[0].linesEn };
    const override = { ...verse, [field]: 'override' };
    assert.equal(verseMeaningByLang(lang, override), 'override');
    assert.equal(readingFor(verse, 'en', options).actual, lang);
    assert.equal(readingFor({ ...verse, meaningEn: 'changed' }, 'en', options).actual, 'en');
    const speech = { readMeaning: true, maxChars: 1000 };
    assert.deepEqual(buildVerseScript(verse, lang, speech),
      buildVerseScript({ ...verse, [field]: expected[0][field] }, lang, speech));
    assert.ok(body[lang]?.length);
    assert.deepEqual(commentaryByLang(lang, garud.bodyHi, garud.bodyEn, body), body[lang]);
    for (const entry of KATHA_CONTENT) for (const part of entry.sections) {
      const text = regionalEdition(lang, 'paragraphs', part.bodyHi, part.bodyEn);
      if (text) assert.deepEqual(kathaParagraphs(lang, part), text);
    }
    // Match the intact page in the real release. The spoken text also
    // includes the lesson's definitions, roster and takeaway, where present.
    for (const topic of getSanatanTopics()) {
      const narration = sanatanNarration(topic, lang);
      const originals = getSanatanReadingPages(topic);
      for (const [i, pair] of topic.pages.entries()) {
        const translated = prose[JSON.stringify(pair)][lang];
        assert.equal(contentByLang(lang, ...pair), translated);
        assert.ok(narration[i].includes(translated));
        const [hi, en] = originals[i];
        const item = { bodyHi: [hi], bodyEn: [en], ['body' + suffix]: [narration[i]] };
        const chunks = readerScript(item, lang, { readMeaning: false, readCommentary: false, maxChars: 220 });
        assert.equal(chunks.map(chunk => chunk.text).join(' ').replace(/\s+/g, ' '),
          prepareForSpeech(narration[i], lang).replace(/\s+/g, ' '));
      }
    }
    for (const story of kidsStories) for (const page of story.pages) {
      const s = page.text;
      assert.equal(storyText(s, lang), s[lang] || contentByLang(lang, s.hi, s.en));
    }
    for (const id of ['balakanda-v1', 'ayodhyakanda-v1']) {
      assert.equal(comicReadingLanguage(lang, getComicBook(id)), lang);
    }
  }
});
