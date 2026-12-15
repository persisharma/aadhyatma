const { Buffer } = require('node:buffer');
// Local editorial previews only. Treat the downloaded pack as data, never as
// modules. Never overwrite canonical text, recitation, or an existing edition.
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const digest = data => createHash('sha256').update(data).digest('hex');

function loadPreview(directory) {
  const root = fs.realpathSync(directory);
  const bytes = fs.readFileSync(path.join(root, 'manifest.json'));
  const { format, files } = JSON.parse(bytes);
  if (format !== 'vedansh-regional-preview-v1' || !files || typeof files !== 'object') {
    throw new Error('Expected a Vedansh regional review pack');
  }
  return { root, files, version: digest(bytes) };
}

const script = {
  meaningGu: /[અ-હ]/u, meaningKn: /[ಅ-ಹ]/u, meaningMr: /[अ-ह]/u, meaningTe: /[అ-హ]/u,
};

function previewContent(pack, filename, original, dev) {
  if (!dev || !pack) return original;
  const name = filename.replace(/\\/g, '/').match(/(?:^|\/)src\/data\/([a-z0-9-]+\/[a-z0-9-]+\.json)$/)?.[1];
  if (!name || name.startsWith('katha-vachan/')) return original;
  const bundled = pack.bundled && require('./bundledRegionalPreview.cjs');
  if (bundled && name.startsWith('regional-prose/')) return bundled.proseContent(pack, name, original);
  const index = bundled ? bundled.indexFor(pack) : pack;
  if (!Object.hasOwn(index.files, name)) return original;
  const entry = index.files[name];
  if (digest(original) !== entry.source) throw new Error('Review pack is stale for ' + name);
  let bytes;
  if (bundled) {
    bytes = bundled.unpack(pack, name, entry, index);
  } else {
    const file = path.join(pack.root, name);
    if (fs.realpathSync(file) !== file) throw new Error('Unexpected link in review pack');
    bytes = fs.readFileSync(file);
  }
  if (digest(bytes) !== entry.sha256) throw new Error('Review pack changed for ' + name);
  const data = JSON.parse(original.toString('utf8'));
  const saar = name === 'gita-saar/meanings.json';
  const rows = saar ? data.summaries : Array.isArray(data) ? data : data.verses ?? data.mantras;
  for (const [index, fields] of JSON.parse(bytes)) {
    if (saar ? typeof index !== 'string' || !/^saar-[a-z0-9-]+-\d+-\d+$/.test(index)
      : !Number.isSafeInteger(index) || !rows?.[index]) throw new Error('Bad passage in ' + name);
    const target = saar ? (rows[index] ??= {}) : rows[index];
    for (const [key, value] of Object.entries(fields)) {
      if (!Object.hasOwn(script, key) || Object.hasOwn(target, key) || typeof value !== 'string'
        || !script[key].test(value) || value.length > 16000 || /https?:|www\./i.test(value)) {
        throw new Error('Invalid regional draft in ' + name + ' at ' + index + ' ' + key);
      }
      target[key] = value;
    }
  }
  return Buffer.from(JSON.stringify(data));
}
module.exports = { loadPreview, previewContent };
