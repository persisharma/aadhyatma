// Build-only. Materialize before Metro crawls the tree. Never modify canonical
// sources, generated masters, or the app's content IDs.
const fs = require('node:fs');
const path = require('node:path');
const { inflateRawSync } = require('node:zlib');
const { sha256 } = require('./config');
const { pack } = require('./pack');
const { readerContent } = require('../readerContentTransformer');
const root = path.resolve(__dirname, '..');
const native = 'require("expo-modules-core").requireNativeModule("VedanshContentPacks")';

function write(file, bytes) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  if (fs.existsSync(file) && fs.readFileSync(file).equals(Buffer.from(bytes))) return;
  const temp = file + '.' + process.pid + '.tmp';
  fs.writeFileSync(temp, bytes);
  fs.renameSync(temp, file);
}

// Unlike postings (numeric bitmaps), these thunks contain reconstructable text.
// Keep lazy reads. Native inflation avoids doing a second inflate in JS.
function searchModule(key, version, maps, postings, directory, chunks, count, schema) {
  const thunk = (value, i) => {
    const id = 'search/' + i;
    const data = pack(key, id, inflateRawSync(Buffer.from(value, 'base64')));
    return `()=>${native}.open("${id}","${data}")`;
  };
  return `exports.snapshot={version:"${version}",schema:${schema},count:${count},` +
    `directory:${thunk(directory, 'directory')},maps:${JSON.stringify(maps)},` +
    `chunks:[${chunks.map(thunk).join(',\n')}],postings:${JSON.stringify(postings)}};\n`;
}

// Add a removable provenance mark to simple lossily encoded WebP thumbnails.
// Preserve the entire VP8 bitstream, including the pixel dimensions.
function watermark(input) {
  if (input.toString('ascii', 0, 4) !== 'RIFF' || input.toString('ascii', 8, 16) !== 'WEBPVP8 ' ||
      input.readUInt32LE(4) + 8 !== input.length || input.toString('hex', 23, 26) !== '9d012a') {
    throw Error('Review new thumbnail encoding before marking');
  }
  const header = Buffer.alloc(18);
  header.write('VP8X');
  header.writeUInt32LE(10, 4);
  header[8] = 4; // XMP present
  header.writeUIntLE((input.readUInt16LE(26) & 16383) - 1, 12, 3);
  header.writeUIntLE((input.readUInt16LE(28) & 16383) - 1, 15, 3);
  const xmp = Buffer.from('<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">' +
    '<rdf:Description rdf:about="" xmlns:xmp="http://ns.adobe.com/xap/1.0/" xmp:CreatorTool="Vedansh.app/' +
    sha256(input) + '"/></rdf:RDF></x:xmpmeta>');
  const trailer = Buffer.alloc(8 + xmp.length + xmp.length % 2);
  trailer.write('XMP ');
  trailer.writeUInt32LE(xmp.length, 4);
  xmp.copy(trailer, 8);
  const marked = Buffer.concat([input.subarray(0, 12), header, input.subarray(12), trailer]);
  marked.writeUInt32LE(marked.length - 8, 4);
  return marked;
}

function eligible(relative) {
  if (!/^[^/]+\/.+\.json$/.test(relative) || /manifest|__tests__/i.test(relative)) return false;
  // Keep launch-path prayers and the app's small daily selection available
  // without touching the cryptography provider before the first frame.
  return !/^(?:valmiki-ramayan|japam|kavacham|ashtakam|suktam|sanskar)\/|^stuti\/(?:krishna-stuti|durga-stuti-arjuna|kubera-stotram|navagraha-stotram|parshuram-stotram)\.json$/.test(relative);
}

function generate(key, output, inspect = () => {}) {
  const redirects = new Map();
  function add(file, target, bytes) {
    const dest = path.resolve(output, target);
    write(dest, bytes);
    redirects.set(path.resolve(root, file), dest);
  }
  for (const name of fs.readdirSync(path.join(root, 'src/data'), { recursive: true })) {
    const relative = name.split(path.sep).join('/');
    // Preserve navigation manifests, CDN registries and the legacy corpus fork.
    if (!eligible(relative)) continue;
    const file = 'src/data/' + relative;
    const canonical = readerContent(file, fs.readFileSync(path.join(root, file)));
    const payload = JSON.parse(canonical);
    // Keep explicitly licensed material and offline attribution readable
    // through the normal editorial transform in every distribution.
    if (payload.credit?.license || payload.source?.license) continue;
    const bytes = Buffer.from(JSON.stringify(payload));
    const id = sha256(file).slice(0, 24);
    const data = pack(key, id, bytes);
    inspect(id, bytes, data);
    add(file, id + '.js', `module.exports=JSON.parse(${native}.open("${id}","${data}"));\n`);
  }
  for (const name of fs.readdirSync(path.join(root, 'assets/valmiki-ramayan'))) {
    if (!name.endsWith('.txt')) continue;
    const file = 'assets/valmiki-ramayan/' + name;
    const bytes = fs.readFileSync(path.join(root, file));
    const data = pack(key, name, bytes);
    inspect(name, bytes, data);
    add(file, name, data);
  }
  for (const name of fs.readdirSync(path.join(root, 'assets/library-thumbnails'), { recursive: true })) {
    if (!name.endsWith('.webp')) continue;
    const file = 'assets/library-thumbnails/' + name;
    add(file, name, watermark(fs.readFileSync(path.join(root, file))));
  }
  return redirects;
}

module.exports = { eligible, generate, searchModule, write, watermark };
