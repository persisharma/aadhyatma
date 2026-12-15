/* global __dirname, __filename */
// Node-only input for development previews and the offline edition compiler.
const { applyReview, readReview } = require('./regionalReview.cjs');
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
  const meaningVersion = hash(fs.readFileSync(index));
  const manifest = path.resolve(root, '../regional-prose/manifest.json');
  const proseVersion = fs.existsSync(manifest) ? hash(fs.readFileSync(manifest)) : null;
  return { root, meaningVersion, proseVersion, version: hash(meaningVersion + proseVersion + readReview().version), bundled: true };
}

let current;
function indexFor(pack) {
  if (current?.version === pack.version && current.root === pack.root) return current.index;
  const bytes = fs.readFileSync(path.join(pack.root, 'preview-index.json'));
  if (hash(bytes) !== pack.meaningVersion) throw new Error('Restart Metro after changing the regional index');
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
  return applyReview(part, JSON.parse(gunzipSync(bytes, { maxOutputLength: 16 * 1024 * 1024 }).toString()));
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
function proseManifest(pack) {
  const root = path.resolve(pack.root, '../regional-prose');
  const bytes = fs.readFileSync(path.join(root, 'manifest.json'));
  if (hash(bytes) !== pack.proseVersion) throw new Error('Restart Metro after changing regional prose');
  const manifest = JSON.parse(bytes);
  if (manifest.format !== 'vedansh-prose-v1') throw new Error('Unknown regional prose format');
  return { root, files: manifest.files };
}

const scripts = { gu: /[અ-હ]/u, kn: /[ಅ-ಹ]/u, mr: /[अ-ह]/u, te: /[అ-హ]/u };

// Each draft is keyed by BOTH original editions. A source edit automatically
// stops matching. Authored entries in the shipped table always take precedence.
function proseContent(pack, name, original) {
  const match = /^regional-prose\/(labels|paragraphs-[0-3])\.json$/.exec(name);
  if (!match || !pack.proseVersion) return original;
  const { root, files } = proseManifest(pack);
  const table = JSON.parse(original);
  const strings = match[1] === 'labels';
  const seen = new Set();
  for (const [part, digest] of Object.entries(files[match[1]])) {
    for (const [, id, hi, en, translations] of readPart(root, part, digest)) {
      const key = JSON.stringify([hi, en]);
      if (seen.has(key) || (strings
        ? typeof hi !== 'string' || typeof en !== 'string'
        : !Array.isArray(hi) || !Array.isArray(en) || match[1] !== 'paragraphs-' + hi[0].length % 4)) {
        throw new Error('Invalid source in ' + part + ' at ' + id);
      }
      seen.add(key);
      for (const [lang, value] of Object.entries(translations)) {
        const lines = strings ? [value] : value;
        if (!Object.hasOwn(scripts, lang) || !Array.isArray(lines)
          || lines.length !== (strings ? 1 : en.length || hi.length)
          || lines.some(line => typeof line !== 'string' || !scripts[lang].test(line)
            || line.length > 32000 || /https?:|www\.|\uFFFD|⁇/i.test(line))) {
          throw new Error('Invalid prose in ' + part + ' at ' + id + ' ' + lang);
        }
      }
      table[key] = { ...translations, ...table[key] };
    }
  }
  return Buffer.from(JSON.stringify(table));
}

module.exports = { bundledPreview, indexFor, unpack, readPart, proseManifest, proseContent };
