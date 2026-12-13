import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { getVersePool, type UniformVerse } from '@/data/versePool';
import { transliterateDevanagari } from '@/utils/transliterate';
import { flowedVerse, twoLineExcerpt } from '../planner';
import { widgetVerseSubject } from '../heritage';

const swift = fs.readFileSync(
  path.join(__dirname, '..', '..', '..', 'plugins', 'home-widgets', 'ios', 'VedanshWidgets.swift'),
  'utf8',
);
const verseView = swift.slice(swift.indexOf('MARK: - आज का श्लोक'), swift.indexOf('MARK: - आज का पंचांग'));
const pool = getVersePool();

// These are live Daily Bhakti sources, not manually reconstructed shlokas. Pick
// the longest verse from each source to exercise realistic multi-pada content.
const sources = [
  'bhagavad-gita',
  'vishnu-sahasranama',
  'sundarkand',
  'shiva-strotam',
  'madhurashtakam',
  'purusha-suktam',
  'ramcharitmanas',
] as const;

function selected(sourceId: string): UniformVerse {
  const choices = pool.filter((verse) => verse.sourceId === sourceId);
  assert.ok(choices.length > 0, `Daily Bhakti no longer offers ${sourceId}`);
  return choices.reduce((best, verse) =>
    flowedVerse(verse.textHi).length > flowedVerse(best.textHi).length ? verse : best
  );
}

test('real short/medium/long Daily Bhakti sources preserve every pada in all four languages', () => {
  const seen = sources.map(selected);
  assert.equal(new Set(seen.map((verse) => verse.sourceId)).size, sources.length);
  assert.ok(seen.some((verse) => verse.textHi.length >= 2), 'no multi-line Sanskrit verse');
  const lengths = seen.map((verse) => flowedVerse(verse.textHi).length);
  assert.ok(Math.max(...lengths) > Math.min(...lengths) * 1.5, 'sample lacks meaningful length variation');

  for (const verse of seen) {
    assert.ok(verse.sourceNameHi && verse.sourceNameEn, `source attribution missing for ${verse.sourceId}`);
    assert.ok(widgetVerseSubject(verse.sourceId).length > 0, 'all sources must have an art fallback');
    const lines = {
      hi: verse.textHi, en: verse.textEn,
      gu: verse.textHi.map((line) => transliterateDevanagari(line, 'gu')),
      kn: verse.textHi.map((line) => transliterateDevanagari(line, 'kn')),
    };
    for (const [lang, padas] of Object.entries(lines)) {
      assert.ok(padas.length > 0 && padas.every((s) => s.trim().length > 0),
        `${verse.sourceId} ${lang} has empty text`);
      const full = flowedVerse(padas);
      assert.equal(full.split('\n').length, padas.length,
        `${verse.sourceId} ${lang} lost a pada`);
      assert.ok(full.startsWith(padas[0].trim()) && full.endsWith(padas[padas.length - 1].trim()),
        `${verse.sourceId} ${lang} lost its first or last pada`);
      const excerpt = twoLineExcerpt(padas);
      assert.ok(excerpt.length <= 88, `${verse.sourceId} ${lang} small excerpt exceeded the cap`);
      assert.doesNotMatch(excerpt, /[्્್‌‍]…$/u,
        `${verse.sourceId} ${lang} split an Indic conjunct`);
    }
  }
});

test('the iOS layout measures complete verses before switching to an explicitly labelled preview', () => {
  assert.match(verseView, /ViewThatFits\(in: \.vertical\)/);
  assert.match(verseView, /artFraction: 0\.32/);
  assert.match(verseView, /artFraction: 0\.16/);
  assert.match(verseView, /artFraction: 0,/);
  assert.match(verseView, /Text\(flowedVerse\(v\.lines\.value\(lang\)\)\)\s*\.font\([^\n]*\s*\.foregroundStyle\(palette\.ink\)\s*\.fixedSize\(horizontal: false, vertical: true\)/,
    'measured compositions must use intrinsic text height, not silently truncate');
  assert.match(verseView, /Text\(flowedVerse\(v\.lines\.value\(lang\)\)\)/,
    'medium and long iOS variants must use the full verse lines');
  assert.match(verseView, /ForEach\(Array\(v\.lines\.value\(lang\)\.enumerated\(\)\)/,
    'large variants must support separated padas');
  assert.match(verseView, /Text\(v\.source\.value\(lang\)\)/);
  assert.match(verseView, /readFullVerseKicker\(lang\)/);
  assert.match(verseView, /\.accessibilityLabel\(v\.accessibilityLabel\.value\(lang\)\)/);
  assert.match(verseView, /\.widgetURL\(URL\(string: v\.deepLink\)\)/);
  assert.equal((verseView.match(/v\.excerpt/g) ?? []).length, 1,
    'only the small widget may use the precomputed excerpt');
  for (const locale of ['en', 'gu', 'kn']) {
    assert.match(verseView, new RegExp(`lang == "${locale}"`),
      `missing localized tap-to-read copy: ${locale}`);
  }
});

test('the chosen native layout retains a safe plain-parchment path', () => {
  assert.match(verseView, /art == nil \? CGFloat\(0\)/);
  assert.match(verseView, /palette\.parchment\.opacity\(0\.93\)/);
  assert.match(swift, /guard renderingMode == \.fullColor, case \.ready\(let payload\) = entry\.state/);
});

// Nov 2026 device report: the medium Shloka clipped its source and rule. The
// flourish row sat OUTSIDE ViewThatFits, so a candidate was judged against the
// whole cell while ~38 pt above it was already spent.
test('the iOS verse measures the complete column, flourish included, against the real cell', () => {
  const body = verseView.slice(verseView.indexOf('private func verse('), verseView.indexOf('private enum VerseChrome'));
  assert.ok(body.length > 0, 'verse() body not found');
  assert.doesNotMatch(body, /Text\("ॐ वेदांश"\)/,
    'the brand flourish must be part of each measured candidate, not drawn beside ViewThatFits');
  assert.match(body, /ViewThatFits\(in: \.vertical\)/);
  assert.match(body, /\.frame\(width: geometry\.size\.width, height: geometry\.size\.height/,
    'ViewThatFits must be proposed the exact cell, not a stack share');
  const order = [...body.matchAll(/chrome: \.(full|compact|tight)|boundedVerseColumn\(/g)]
    .map((m) => m[1] ?? 'bounded');
  assert.deepEqual(order, ['full', 'full', 'full', 'compact', 'tight', 'tight', 'bounded'],
    'approved chrome first, then compact chrome, then the bounded tap-through fallback last');
  assert.match(verseView, /if chrome == \.full \{ verseFlourish\(\) \}/);
  assert.match(verseView, /if chrome != \.tight \{ verseRule\(\)/);
});

const verseBody = verseView.slice(verseView.indexOf('private func verse('), verseView.indexOf('private enum VerseChrome'));
const verseColumn = verseView.slice(verseView.indexOf('private func verseColumn('), verseView.indexOf('private func verseComposition('));
const verseComposition = verseView.slice(verseView.indexOf('private func verseComposition('), verseView.indexOf('private func boundedVerseColumn('));
const boundedColumn = verseView.slice(verseView.indexOf('private func boundedVerseColumn('), verseView.indexOf('private func readFullVerseKicker('));

// Dec 2026 device report (medium Shloka, three short padas, night): the text
// sat in the MIDDLE of the cell on a dark box that cut into the painting. The
// tight chrome has no flourish or rule to stretch it, so its column was only as
// wide as its longest pada, and the cell frame's `.center` alignment (meant for
// vertical centring) floated that narrow column sideways as well.
test('the verse column starts at the leading edge and spans the cell', () => {
  for (const part of [verseBody, verseColumn]) assert.ok(part.length > 0, 'verse layout source not found');
  assert.match(verseBody, /\.frame\(width: geometry\.size\.width, height: geometry\.size\.height, alignment: \.leading\)/,
    'the cell frame centres vertically only: `.leading`, never `.center`');
  assert.doesNotMatch(verseBody, /geometry\.size\.height, alignment: \.center\)/,
    '`.center` floats any column narrower than the cell into the middle of the widget');
  assert.match(verseColumn,
    /\.frame\(maxWidth: \.infinity, alignment: \.leading\)\s*\.background \{[\s\S]*?\}\s*\.fixedSize\(horizontal: false, vertical: true\)\s*\}\s*$/,
    'every measured column must span the cell before its wash and its height are fixed');
});

// The same report: the wash sat on the text stack, so it was a box the size of
// the text, and it was drawn for every text-first column. A verse lands there
// when it is TALL as well as when it is wide, and a tall verse of short lines
// never touches the painting.
test('the wash backs the whole column, and only when the text reaches the painting', () => {
  for (const part of [verseColumn, verseComposition, boundedColumn]) assert.ok(part.length > 0, 'verse layout source not found');
  assert.equal((verseView.match(/palette\.parchment\.opacity\(0\.93\)/g) ?? []).length, 1, 'one wash, defined once');
  assert.doesNotMatch(verseComposition, /\.background/, 'the wash must not hug the text stack');
  assert.match(verseColumn, /let textFirst = artFraction == 0 && art != nil\s*let washed = textFirst && reachesPainting\(v, lang: lang, fontSize: fontSize, width: width\)/,
    'a text-first column is washed only when its text reaches the painting');
  assert.match(verseColumn, /\.background \{\s*if washed \{ verseWash\(\) \}\s*\}/);
  assert.match(boundedColumn, /let washed = art != nil && reachesPainting\(v, lang: lang, fontSize: fontSize, width: width\)/,
    'the bounded fallback follows the same test');
  assert.match(boundedColumn, /\.background \{\s*if washed \{ verseWash\(\) \}\s*\}/);
  assert.doesNotMatch(verseView, /if art != nil(?: && artFraction == 0)? \{\s*(?:verseWash\(\)|palette\.parchment)/,
    'no unconditional wash may return');

  const reaches = verseView.slice(verseView.indexOf('private func reachesPainting('), verseView.indexOf('private func verseColumn('));
  assert.ok(reaches.length > 0, 'reachesPainting not found');
  assert.match(reaches, /UIFont\(name: fontName\(lang, bold: false\), size: fontSize \* scale\)/,
    'measure in the verse font at the size actually drawn');
  assert.match(reaches, /else \{ return true \}/, 'a font that cannot be loaded must keep the wash');
  assert.match(reaches, /flowedVerse\(v\.lines\.value\(lang\)\)\.components\(separatedBy: "\\n"\)/,
    'measure the authored lines unwrapped, as the widget draws them');
  assert.match(reaches, /v\.source\.value\(lang\)/, 'the source line can reach the painting too');
  assert.match(reaches, /width \* \(1 - Self\.paintedStrip\) - 4/);
  assert.match(swift, /@ScaledMetric\(relativeTo: \.body\) var scaledHundred: CGFloat = 100/,
    'custom fonts scale with the body text style; the measurement must scale with them');
});

// The width that test clears is the plate's own painted strip, so the three
// places that know it must agree: the generator that paints it, the Android
// reserve, and the iOS test.
test('iOS tests the wash against the strip the plate generator paints', () => {
  const strip = Number(verseView.match(/private static let paintedStrip: CGFloat = ([0-9.]+)/)?.[1]);
  assert.ok(strip > 0 && strip < 1, 'paintedStrip not found');
  const mobile = path.join(__dirname, '..', '..', '..');
  const generator = fs.readFileSync(path.join(mobile, 'scripts', 'build-widget-heritage.mjs'), 'utf8');
  const painted = Number(generator.match(/const aw = Math\.round\(w \* \(panchang \? [0-9.]+ : ([0-9.]+)\)\)/)?.[1]);
  assert.equal(strip, painted, 'the plates paint a different share of the verse cell than iOS clears');
  const manifest = JSON.parse(fs.readFileSync(path.join(mobile, 'assets', 'widget-backgrounds', 'heritage-manifest.json'), 'utf8'));
  const versePlates = Object.entries<{ subject: string; textSafeRight: number }>(manifest.assets)
    .filter(([, asset]) => asset.subject !== 'panchang');
  assert.ok(versePlates.length > 0, 'no verse plates in the heritage manifest');
  for (const [name, asset] of versePlates) {
    assert.ok(asset.textSafeRight <= 1 - strip + 1e-9, `${name} is text-safe past the strip iOS clears`);
    assert.ok(asset.textSafeRight >= 1 - strip - 0.03, `${name} paints further left than the strip iOS clears`);
  }
  const kotlin = fs.readFileSync(path.join(mobile, 'plugins', 'home-widgets', 'android', 'VedanshWidgetProvider.kt'), 'utf8');
  assert.match(kotlin, new RegExp(`surface == Surface\\.VERSE\\) 16 \\+ \\(width \\* ${strip}\\)\\.toInt\\(\\)`),
    'Android pads its verse text by a different reserve');
});

test('every verse candidate keeps the source; only the bounded fallback may truncate', () => {
  const composition = verseView.slice(verseView.indexOf('private func verseComposition('), verseView.indexOf('private func boundedVerseColumn('));
  const bounded = verseView.slice(verseView.indexOf('private func boundedVerseColumn('), verseView.indexOf('private func readFullVerseKicker('));
  for (const [name, part] of [['composition', composition], ['bounded', bounded]] as const) {
    assert.ok(part.length > 0, `${name} not found`);
    assert.match(part, /verseSource\(v, lang: lang\)/, `${name} dropped the source attribution`);
  }
  assert.match(bounded, /readFullVerseKicker\(lang\)/, 'the truncating fallback must cue tap-through');
  assert.match(bounded, /\.layoutPriority\(-1\)/, 'only the verse may yield height in the fallback');
  assert.match(bounded, /maxHeight: \.infinity/);
  assert.doesNotMatch(bounded, /\.fixedSize\(horizontal: false, vertical: true\)\s*\}\s*$/,
    'the fallback must fill the cell, not grow to its ideal height');
  assert.doesNotMatch(verseView, /lineLimit\(condensed/, 'retired fixed line caps must not return');
});

test('the medium/large Panchang is measured as whole columns with a compact fallback', () => {
  const panchang = swift.slice(swift.indexOf('MARK: - आज का पंचांग'), swift.indexOf('MARK: - जप-साधना'));
  assert.match(panchang, /ViewThatFits\(in: \.vertical\) \{\s*widePanchang\([\s\S]*?compact: false\)\s*widePanchang\([\s\S]*?compact: true\)/);
  assert.match(panchang, /if !compact \{ brand\(\) \}/);
});
