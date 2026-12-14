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
