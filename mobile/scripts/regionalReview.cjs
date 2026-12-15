/* global __dirname, Buffer */
// Build-time only. Keep the original data and its flags immutable and auditable.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');

const hash = data => createHash('sha256').update(data).digest('hex');
const folder = path.resolve(__dirname, '../../docs/content-parity');
const file = path.join(folder, 'regional-review/decisions.json');
const equivalent = new Set(['chapter-notation', 'whole-hour', 'spelled-number', 'word-order']);
let review;

function readReview() {
  if (review) return review;
  const data = fs.readFileSync(file);
  const { format, manifests, rows } = JSON.parse(data);
  assert.equal(format, 1);
  const byPart = new Map();
  const known = new Set();
  for (const name of ['regional-drafts', 'regional-prose']) {
    const manifest = fs.readFileSync(path.join(folder, name, 'manifest.json'));
    assert.equal(hash(manifest), manifests[name], 'Recheck translations after changing ' + name);
    const { parts, files } = JSON.parse(manifest);
    for (const table of parts ? [parts] : Object.values(files)) {
      for (const part of Object.keys(table)) byPart.set(part, []);
    }
  }
  for (const [part, index, lang, paragraph, digest, reason, text] of rows) {
    const key = [part, index, lang, paragraph].join('/');
    assert.ok(byPart.has(part) && !known.has(key), 'Unknown or duplicate review ' + key);
    known.add(key);
    assert.ok(['gu', 'kn', 'mr', 'te'].includes(lang) && Number.isSafeInteger(paragraph) && paragraph >= 0);
    if (equivalent.has(reason)) assert.equal(text, null);
    else assert.ok(['copyedit', 'corrected'].includes(reason) && typeof text === 'string' && text.trim());
    byPart.get(part).push({ index, lang, paragraph, digest, reason, text });
  }
  // Proofreading is relative to the reviewed text, never to an uncorrected number.
  const proofs = fs.readFileSync(path.join(folder, 'regional-review/proofreading.json'));
  const seen = new Set();
  for (const [part, index, lang, paragraph, digest, start, tail, insert] of JSON.parse(proofs)) {
    const key = [part, index, lang, paragraph].join('/');
    assert.ok(byPart.has(part) && !seen.has(key), 'Unknown or duplicate proofreading edit ' + key);
    seen.add(key);
    assert.ok(['gu', 'kn', 'mr', 'te'].includes(lang) && typeof insert === 'string');
    assert.ok([index, paragraph, start, tail].every(n => Number.isSafeInteger(n) && n >= 0));
    byPart.get(part).push({ index, lang, paragraph, digest, reason: 'proofread', start, tail, insert });
  }
  review = { byPart, version: hash(hash(data) + hash(proofs)) };
  return review;
}

function applyReview(part, rows, edits = readReview().byPart.get(part)) {
  for (const edit of edits) {
    const { index, lang, paragraph, digest, reason } = edit;
    let { text } = edit;
    const row = rows[index];
    const values = row[4];
    const notes = row[5];
    const list = Array.isArray(values[lang]);
    const original = list ? values[lang][paragraph] : values[lang];
    assert.ok(list || paragraph === 0);
    assert.equal(hash(original), digest, 'Stale translation decision in ' + part);
    if (reason === 'proofread') {
      const { start, tail, insert } = edit;
      assert.ok(start + tail <= original.length, 'Overlapping proofreading ranges in ' + part);
      text = original.slice(0, start) + insert + original.slice(original.length - tail);
      assert.ok(text.trim() && Buffer.from(text).toString() === text, 'Invalid replacement in ' + part);
    } else if (reason !== 'copyedit') {
      if (Array.isArray(notes)) {
        const i = notes.findIndex(note => note.language === lang && note.paragraph === paragraph);
        assert.ok(i >= 0, 'Missing prose flag in ' + part);
        notes.splice(i, 1);
      } else {
        assert.equal(notes[lang], 'number');
        delete notes[lang];
      }
    }
    if (text !== null) {
      assert.notEqual(text, original);
      if (list) values[lang][paragraph] = text;
      else values[lang] = text;
    }
  }
  for (const row of rows) assert.equal(Object.keys(row[5]).length, 0, 'Unresolved number in ' + part);
  return rows;
}

module.exports = { readReview, applyReview };
