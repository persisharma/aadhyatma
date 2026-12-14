// Node-only Metro adapter. A checkout includes the review text, a store build
// must never resolve it. Read only the parts needed for the requested chapter.
const { Buffer } = require('node:buffer');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { gunzipSync } = require('node:zlib');
const hash = b => createHash('sha256').update(b).digest('hex');
const folder = path.resolve(__dirname, '../../docs/content-parity/regional-drafts');

function bundledPreview(root = folder) {
  const index = path.join(root, 'preview-index.json');
  if (!fs.existsSync(index)) return null; // Mobile-only checkout.
  const version = hash(fs.readFileSync(index));
  return { root, version, bundled: true };
}

let current;
function indexFor(pack) {
  if (current?.version === pack.version && current.root === pack.root) return current.index;
  const bytes = fs.readFileSync(path.join(pack.root, 'preview-index.json'));
  if (hash(bytes) !== pack.version) throw new Error('Restart Metro after changing the regional index');
  const index = JSON.parse(bytes);
  if (index.format !== 'vedansh-preview-index-v1') throw new Error('Unknown regional index');
  current = { root: pack.root, version: pack.version, index };
  return index;
}

function readPart(root, part, checksum) {
  if (!/^[a-z0-9-]+\.json\.gz$/.test(part)) throw new Error('Invalid preview part');
  const file = path.join(root, part);
  const bytes = fs.readFileSync(file);
  if (hash(bytes) !== checksum) throw new Error('Changed preview part ' + part);
  return JSON.parse(gunzipSync(bytes, { maxOutputLength: 16 * 1024 * 1024 }).toString());
}

function unpack(pack, name, entry, index) {
  const { kannadaTextKitSafe } = require('tsx/cjs/api').require('../src/utils/kannadaTextKitSafe.ts', __filename);
  const output = [];
  for (const part of entry.parts) {
    for (const [, file, position, , draft] of readPart(pack.root, part, index.parts[part])) {
      if (name !== file) continue;
      const fields = {};
      for (const [language, text] of Object.entries(draft)) {
        const key = 'meaning' + language[0].toUpperCase() + language.slice(1);
        fields[key] = language === 'kn' ? kannadaTextKitSafe(text) : text;
      }
      output.push([entry.ids ? entry.ids[position] : position, fields]);
    }
  }
  return Buffer.from(JSON.stringify(output));
}
module.exports = { bundledPreview, indexFor, unpack, readPart };
