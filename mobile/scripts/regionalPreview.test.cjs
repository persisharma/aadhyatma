const { Buffer } = require('node:buffer');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { createHash } = require('node:crypto');
const { loadPreview, previewContent } = require('./regionalPreview.cjs');
const hash = text => createHash('sha256').update(text).digest('hex');

test('regional packs are development-only, source-pinned and additive', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'regional-'));
  t.after(() => fs.rmSync(root, { recursive: true }));
  const original = Buffer.from(JSON.stringify({ verses: [{ lines: ['राम'], meaningHi: 'नाम', meaningGu: 'નામ' }] }));
  const file = 'sample/sample.json';
  const name = 'src/data/' + file;
  fs.mkdirSync(path.join(root, 'sample'));
  function make(key, value) {
    const bytes = JSON.stringify([[0, { [key]: value }]]);
    fs.writeFileSync(path.join(root, file), bytes);
    fs.writeFileSync(path.join(root, 'manifest.json'), JSON.stringify({
      format: 'vedansh-regional-preview-v1', files: { [file]: { source: hash(original), sha256: hash(bytes) } },
    }));
    return loadPreview(root);
  }
  const pack = make('meaningMr', 'नाव');
  assert.equal(previewContent(pack, name, original, false), original);
  assert.equal(previewContent(null, name, original, true), original);
  assert.equal(previewContent(pack, 'src/data/katha-vachan/chapter-01.json', original, true), original);
  assert.deepEqual(JSON.parse(previewContent(pack, name, original, true)).verses[0],
    { ...JSON.parse(original).verses[0], meaningMr: 'नाव' });
  assert.throws(() => previewContent(pack, name, Buffer.from('{}'), true), /stale/);
  for (const [key, value] of [['meaningGu', 'નવું'], ['lines', 'राम'], ['meaningHi', 'बदल'], ['meaningKn', 'bad']]) {
    assert.throws(() => previewContent(make(key, value), name, original, true), /Invalid/);
  }
  assert.throws(() => previewContent(pack, name, original, true), /changed/);
});
