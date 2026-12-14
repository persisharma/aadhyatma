const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { pack } = require('./pack');
const { settings, keyFor, sha256 } = require('./config');

const key = randomBytes(32);
const pin = sha256(Buffer.from([1, 2, 3]));
const registry = { '1.7.0': { keyHash: sha256(key), signers: [pin] } };
test('legacy versions are isolated and protected versions require the pinned build key', () => {
  assert.equal(settings('1.6.0', registry), null);
  const entry = settings('1.7.0', registry);
  assert.throws(() => keyFor(entry, {}));
  assert.throws(() => keyFor(entry, { VEDANSH_PACK_KEY: randomBytes(32).toString('hex') }));
  assert.deepEqual(keyFor(entry, { VEDANSH_PACK_KEY: key.toString('hex') }), key);
  assert.throws(() => settings('1.7.0', { '1.7.0': { ...entry, signers: [] } }));
});

function verify(rows) {
  const dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'packs-'));
  try {
    const file = path.join(dir, 'PackTest.java');
    const src = fs.readFileSync(path.join(__dirname, 'PackTest.java'), 'utf8');
    const reader = fs.readFileSync(path.join(__dirname,
      '../modules/content-packs/android/src/main/java/expo/modules/vedanshpacks/PackReader.java'), 'utf8');
    fs.writeFileSync(file, reader.slice(0, reader.indexOf('/**')) +
      src.slice(src.indexOf('import ')) + reader.slice(reader.indexOf('/**')));
    const input = [key.toString('hex'), pin, ...rows.map(([id, bytes, data]) =>
      [id, data, Buffer.from(sha256(bytes), 'hex').toString('base64')].join(' '))].join('\n');
    const result = spawnSync('java', [file], { input, encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, new RegExp('Verified ' + rows.length + ' packs'));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

test('Android decoder authenticates Unicode, resource identity, signer and package', () => {
  const bytes = Buffer.from('श्री राम • શ્રી રામ • ಶ್ರೀ ರಾಮ • శ్రీ రామ • 🚩');
  const data = pack(key, 'test', bytes);
  assert.equal(data, pack(key, 'test', bytes));
  assert.notEqual(data, pack(key, 'other', bytes));
  verify([['test', bytes, data]]);
});

test('registration separates OTA targets without leaking the key or changing iOS', () => {
  const { configure } = require('./config');
  const { enrol } = require('./enrol');
  const config = { version: '1.7.0', android: { package: 'example' }, ios: {} };
  assert.deepEqual(enrol(config.version, [pin], key.toString('hex')), registry[config.version]);
  const next = configure(config, registry);
  assert.equal(next.ios, config.ios);
  assert.equal(next.android.package, config.android.package);
  assert.match(next.android.runtimeVersion, /^1\.7\.0-packs1-/);
  assert.ok(!JSON.stringify(next).includes(key.toString('hex')));
  assert.equal(configure(config, {}), config);
});

test('every generated reader and Valmiki pack round-trips in the actual Java decoder', () => {
  const { generate } = require('./generate');
  const out = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'reader-packs-'));
  try {
    const rows = [];
    const map = generate(key, out, (id, bytes, data) => rows.push([id, bytes, data]));
    assert.ok(rows.length > 650);
    assert.ok(!map.has(path.resolve(__dirname, '../src/data/bhagavatam/edition/01-11.json')));
    assert.ok(map.has(path.resolve(__dirname, '../src/data/gita/chapter-18.json')));
    const ids = new Set(rows.map(r => r[0]));
    assert.equal(ids.size, rows.length);
    const parts = fs.readFileSync(path.join(__dirname, '../src/data/valmiki-ramayan/parts.ts'), 'utf8');
    const names = [...parts.matchAll(/valmiki-ramayan\/(k\d+_p\d+\.txt)/g)].map(m => m[1]);
    assert.equal(names.length, 73);
    const offsets = {};
    for (const name of names) {
      const chapter = name.split('_')[0];
      offsets[chapter] = (offsets[chapter] ?? 0) + 1;
      assert.equal(name, chapter + '_p' + String(offsets[chapter]).padStart(2, '0') + '.txt');
      assert.ok(ids.has(name));
    }
    for (const [file, dest] of map) {
      if (!file.endsWith('.webp')) continue;
      const source = fs.readFileSync(file);
      const marked = fs.readFileSync(dest);
      assert.ok(marked.includes('Vedansh.app/' + sha256(source)));
      assert.deepEqual(marked.subarray(30, 30 + source.length - 12), source.subarray(12));
    }
    verify(rows);
  } finally {
    fs.rmSync(out, { recursive: true, force: true });
  }
});

test('protected search returns the same directory and every text chunk, with untouched bitmaps', () => {
  const { searchModule } = require('./generate');
  const { deflateRawSync } = require('node:zlib');
  const { runInNewContext } = require('node:vm');
  const rows = [];
  const values = ['{"sections":["गीता"]}', '["કૃષ્ણ"]', '["ರಾಮ"]'];
  const [directory, ...chunks] = values.map(s => deflateRawSync(s).toString('base64'));
  const source = searchModule(key, 'version', [], ['bitmap'], directory, chunks, 2, 2);
  const context = { exports: {}, require(name) {
    assert.equal(name, 'expo-modules-core');
    return { requireNativeModule(moduleName) {
      assert.equal(moduleName, 'VedanshContentPacks');
      return { open(id, data) { rows.push([id, Buffer.from(values[rows.length]), data]); } };
    } };
  } };
  runInNewContext(source, context);
  const s = context.exports.snapshot;
  assert.equal(rows.length, 0);
  s.directory();
  s.chunks.forEach(open => open());
  assert.equal(s.postings[0], 'bitmap');
  assert.equal(rows.length, 3);
  verify(rows);
});

test('private bindings and interpretation strings change without altering public APIs', () => {
  const { transform } = require('./transform');
  const filename = 'src/panchang/kundaliYoga.ts';
  const data = fs.readFileSync(path.join(__dirname, '..', filename));
  const code = transform(filename, data, key).toString();
  assert.ok(!code.includes('Sun and Mercury sharing a sign'));
  assert.ok(!code.includes('function conjunctions('));
  assert.ok(code.includes('export function computeCombinations('));
  assert.ok(code.includes('VedanshContentPacks'));
  assert.equal(transform('src/data/other.ts', data, key), data);
});
