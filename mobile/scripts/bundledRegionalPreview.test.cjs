/* global __dirname */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { bundledPreview, indexFor } = require('./bundledRegionalPreview.cjs');
const { previewContent } = require('./regionalPreview.cjs');

test('normal dev checkout can read every indexed meaning without a prepared folder', () => {
  const pack = bundledPreview();
  if (!pack) return assert.equal(fs.existsSync(path.resolve(__dirname, '../../docs/content-parity/regional-drafts')), false);
  const index = indexFor(pack);
  let passages = 0;
  const added = { meaningGu: 0, meaningKn: 0, meaningMr: 0, meaningTe: 0 };
  for (const name of Object.keys(index.files)) {
    const filename = 'src/data/' + name;
    const original = fs.readFileSync(path.join(__dirname, '..', filename));
    assert.equal(previewContent(pack, filename, original, false), original);
    const projected = JSON.parse(previewContent(pack, filename, original, true));
    const before = JSON.parse(original);
    const rows = d => d.summaries ?? d.verses ?? d.mantras ?? d;
    const source = rows(before);
    const result = rows(projected);
    for (const [id, row] of Object.entries(result)) {
      let changed = false;
      for (const key of Object.keys(added)) {
        if (!Object.hasOwn(row, key) || source[id]?.[key] !== undefined) continue;
        assert.ok(row[key].trim());
        delete row[key];
        added[key]++;
        changed = true;
      }
      if (changed) passages++;
      if (before.summaries && !source[id]) {
        assert.deepEqual(row, {});
        delete result[id];
      }
    }
    assert.deepEqual(projected, before, name);
  }
  assert.equal(passages, 33023);
  assert.deepEqual(added, { meaningGu: 32830, meaningKn: 32851, meaningMr: 33023, meaningTe: 33023 });
});
