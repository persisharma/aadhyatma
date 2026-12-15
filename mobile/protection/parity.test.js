// node --import tsx --test protection/parity.test.js
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomBytes, createDecipheriv } = require('node:crypto');
const { inflateSync } = require('node:zlib');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { createRequire } = require('node:module');
const ts = require('typescript');
const { transform } = require('./transform');
const { searchModule } = require('./generate');
const key = randomBytes(32);

// Simulate the Expo boundary in Node. pack.test.js separately exercises Java.
const expo = { requireNativeModule(name) {
  assert.equal(name, 'VedanshContentPacks');
  return { async openPart(id, data) { return this.open(id, data); }, open(id, data) {
    const bytes = Buffer.from(data, 'base64');
    const cipher = createDecipheriv('aes-256-gcm', key, bytes.subarray(0, 12));
    cipher.setAuthTag(bytes.subarray(-16));
    cipher.setAAD(Buffer.from('vedansh-1/' + id));
    return inflateSync(Buffer.concat([cipher.update(bytes.subarray(12, -16)), cipher.final()])).toString();
  } };
} };

function load(source, file, overrides = {}) {
  const imports = createRequire(file);
  const exports = {};
  // Compile only this checkout's sources. Preserve imports, replacing the native
  // boundary and the two sibling references with their transformed versions.
  const run = new Function('exports', 'require', source);
  run(exports, name => name === 'expo-modules-core' ? expo : overrides[name] ?? imports(name));
  return exports;
}

test('protected Valmiki reads the cached asset once before authenticating the requested part', async () => {
  const dir = join(__dirname, '../src/data/valmiki-ramayan');
  const compile = (name, overrides) => {
    const file = join(dir, name + '.ts');
    const { outputText } = ts.transpileModule(readFileSync(file, 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    });
    return load(outputText, file, overrides);
  };
  const id = 'k7_p01.txt';
  const original = readFileSync(join(__dirname, '../assets/valmiki-ramayan', id));
  const packed = require('./pack').pack(key, id, original);
  const calls = [];
  const asset = compile('readPartAsset', {
    'expo-asset': { Asset: { fromModule(source) {
      calls.push(source);
      return { async downloadAsync() { this.localUri = 'file:///cached-part'; } };
    } } },
    'expo-file-system/legacy': { async readAsStringAsync(uri) {
      calls.push(uri);
      return packed;
    } },
  });
  const reader = compile('protectedPartReader', {
    './readPartAsset': asset,
    // From this directory Metro already resolved ./partReader to this reader.
    './partReader': { readValmikiPart() { assert.fail('Recursive Metro redirect'); } },
  });
  assert.equal(await reader.readValmikiPart(7, id), original.toString());
  assert.deepEqual(calls, [7, 'file:///cached-part']);
  await assert.rejects(reader.readValmikiPart(7, 'k1_p01.txt'));
});

test('protected computations and readings match the reference across 150 charts', () => {
  const folder = join(__dirname, '../src/panchang');
  const transformed = {};
  for (const name of ['kundali', 'kundaliYoga', 'lagnaSweep']) {
    const file = join(folder, name + '.ts');
    const code = transform(file, readFileSync(file), key);
    const compiled = ts.transpileModule(code.toString(), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    });
    transformed['./' + name] = load(compiled.outputText, file, transformed);
    assert.deepEqual(Object.keys(transformed['./' + name]).sort(), Object.keys(require(file)).sort());
  }
  const { instants, locations } = require('../src/panchang/__tests__/fixtures/kundali-swiss-ephemeris-150.json');
  const original = require('../src/panchang/kundali');
  const yoga = require('../src/panchang/kundaliYoga');
  const sweep = require('../src/panchang/lagnaSweep');
  assert.deepEqual(transformed['./kundaliYoga'].YOGA_DEFINITIONS, yoga.YOGA_DEFINITIONS);
  let n = 0;
  for (const { dateUtc } of instants) for (const { latitude, longitude } of locations) {
    const date = new Date(dateUtc);
    const input = { latitude, longitude, date, timezone: 'Asia/Kolkata' };
    const first = original.computeKundali(input);
    const second = transformed['./kundali'].computeKundali(input);
    assert.deepEqual(second, first);
    assert.deepEqual(transformed['./kundaliYoga'].computeCombinations(second), yoga.computeCombinations(first));
    const args = [date, new Date(+date + 86400000), latitude, longitude];
    assert.deepEqual(transformed['./lagnaSweep'].lagnaSpansForDay(...args), sweep.lagnaSpansForDay(...args));
    n++;
  }
  assert.equal(n, 150);
});

test('every release search chunk, result and ranking survives protection', () => {
  const search = require('../src/data/searchIndex');
  const { compileSearch } = require('../scripts/build-search');
  const { unpack } = require('../src/data/searchPostings');
  const plain = load(compileSearch(search.getSearchIndex()).source, __filename).snapshot;
  const packed = load(searchModule(key, plain.version, plain.maps, plain.postings, plain.directory(),
    plain.chunks.map(chunk => chunk()), plain.count, plain.schema), __filename).snapshot;
  assert.deepEqual(unpack(plain.directory()), unpack(packed.directory()));
  plain.chunks.forEach((chunk, i) => assert.deepEqual(unpack(chunk()), unpack(packed.chunks[i]())));
  search._resetSearchIndexForTest(plain);
  const before = search.getSearchIndex();
  search._resetSearchIndexForTest(packed);
  const after = search.getSearchIndex();
  assert.ok(after.lookup);
  assert.equal(after.verses.length, plain.count);
  assert.deepEqual(after.verses, before.verses);
  for (const query of ['राम', 'र', 'गीता', 'ગણેશ', 'ರಾಮ', 'ते', 'రామ', 'krishna', 'hanuman', 'xyzabc']) {
    assert.deepEqual(search.runSearch(query, after), search.runSearch(query, before));
  }
});
