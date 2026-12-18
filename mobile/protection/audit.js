// Inspect the actual Hermes export. Never log reader text or key material.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { createDecipheriv } = require('node:crypto');
const { inflateSync } = require('node:zlib');

function audit(dir, key) {
  const read = f => fs.readFileSync(path.join(dir, f));
  const { assets, bundle } = JSON.parse(read('metadata.json')).fileMetadata.android;
  const hbc = read(bundle);
  assert.match(bundle, /\.hbc$/);
  for (const file of fs.readdirSync(dir, { recursive: true })) {
    assert.doesNotMatch(file, /\.(?:map|pem|jks|p12|key|ts|tsx|java|kt)$/i);
  }
  for (const { ext } of assets) assert.doesNotMatch(ext, /^(?:map|pem|jks|p12|key|ts|tsx|java|kt)$/i);
  const includes = text => hbc.includes(text) || hbc.includes(Buffer.from(text, 'utf16le'));
  const samples = [
    require('../src/data/gita/chapter-18.json').verses[3].meaningEn,
    require('../src/data/ramcharitmanas/chapter-02.json').verses[0].meaningHi,
    'Sun and Mercury sharing a sign',
  ];
  assert.equal(includes('VedanshContentPacks'), !!key);
  assert.equal(includes('openPart'), !!key);
  // A self-resolving protected reader still ships valid encrypted assets.
  // Check the distinct asset loader made it into the actual Metro graph.
  assert.ok(includes('readValmikiAsset'), 'Missing Valmiki asset loader in Hermes export');
  for (const text of samples) assert.equal(includes(text), !key, 'Unexpected reader/interpretation text exposure');
  if (key) assert.ok(!includes(key.toString('hex')), 'Native key leaked into JS');
  const map = Object.values(JSON.parse(read('assetmap.json')));
  const parts = map.filter(a => a.type === 'txt' && /^k\d+_p\d+$/.test(a.name));
  assert.equal(parts.length, 73);
  let thumbnails = 0;
  for (const part of parts) {
    const id = part.name + '.txt';
    const original = fs.readFileSync(path.join(__dirname, '../assets/valmiki-ramayan', id));
    const bytes = read('assets/' + part.fileHashes[0]);
    if (!key) {
      assert.ok(bytes.equals(original));
      continue;
    }
    const input = Buffer.from(bytes.toString(), 'base64');
    const decipher = createDecipheriv('aes-256-gcm', key, input.subarray(0, 12));
    decipher.setAAD(Buffer.from('vedansh-1/' + id));
    decipher.setAuthTag(input.subarray(-16));
    const decoded = inflateSync(Buffer.concat([decipher.update(input.subarray(12, -16)), decipher.final()]));
    assert.ok(decoded.equals(original), 'Part did not round-trip: ' + id);
  }
  for (const asset of assets) {
    if (asset.ext === 'webp' && read(asset.path).includes('Vedansh.app/')) thumbnails++;
  }
  if (key) assert.ok(thumbnails > 100, 'Missing marked library thumbnails');
  console.log(JSON.stringify({ bundleBytes: hbc.length, parts: parts.length, markedThumbnails: thumbnails,
    totalBytes: assets.reduce((sum, a) => sum + fs.statSync(path.join(dir, a.path)).size, hbc.length) }));
}

if (require.main === module) {
  const dir = process.argv[2];
  if (process.argv[3] === '--legacy') audit(dir, null);
  else audit(dir, Buffer.from(process.env.VEDANSH_PACK_KEY, 'hex'));
}
module.exports = { audit };
