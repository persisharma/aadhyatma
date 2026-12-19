const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { PNG } = require('pngjs');
const { collectSanatanMatrixScreenshots, collectLessonViewer } = require('./collect-sanatan-matrix-screenshots.cjs');

function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sanatan-captures-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const captures = path.join(root, 'tests', 'run-1', 'sanatan-parichay-language-size', 'takeScreenshot', 'e2e-shots');
  fs.mkdirSync(captures, { recursive: true });
  const names = [];
  for (const language of ['Hindi', 'English', 'Gujarati', 'Kannada', 'Marathi', 'Telugu']) {
    for (const size of ['Standard', 'Large']) {
      for (const surface of ['home-frame-', 'hub-', '', 'diagram-', 'legend-']) {
        const name = `sanatan-${surface}${language}-${size}-android-standard.png`;
        fs.writeFileSync(path.join(captures, name), `capture:${name}`);
        names.push(name);
      }
    }
  }
  return { root, captures, names, output: path.join(root, 'collected') };
}

test('collects every language/size/surface from pinned Maestro artifact paths, excluding other settings', t => {
  const f = fixture(t);
  fs.writeFileSync(path.join(f.captures, 'sanatan-hub-Hindi-Standard-android-enlarged.png'), 'other setting');
  const collected = collectSanatanMatrixScreenshots(path.join(f.root, 'tests'), f.output, 'android-standard');
  assert.equal(collected.length, 60);
  assert.deepEqual(fs.readdirSync(f.output).sort(), f.names.sort());
  for (const name of f.names) assert.equal(fs.readFileSync(path.join(f.output, name), 'utf8'), `capture:${name}`);
});

test('a zoom label and caption cannot pass for a loaded teaching illustration', t => {
  const f = fixture(t);
  const picture = new PNG({ width: 160, height: 340 });
  const file = path.join(f.captures, 'sanatan-thirty-three-viewer.png');
  // Simulate the dark viewer bars and the empty parchment seen on iOS.
  for (let y = 0; y < picture.height; y++) for (let x = 0; x < picture.width; x++) {
    const tone = y < 65 || y > 260 ? 20 : 238 + x % 4;
    picture.data.set([tone, tone, tone, 255], 4 * (y * picture.width + x));
  }
  fs.writeFileSync(file, PNG.sync.write(picture));
  const root = path.join(f.root, 'tests');
  assert.throws(() => collectLessonViewer(root, f.output, 'thirty-three-viewer'), /Blank lesson painting/);
  assert.equal(fs.existsSync(f.output), false);
  for (let y = 130; y < 190; y++) for (let x = 50; x < 75; x++) {
    picture.data.set([118, 53, 22, 255], 4 * (y * picture.width + x));
  }
  fs.writeFileSync(file, PNG.sync.write(picture));
  assert.deepEqual(collectLessonViewer(root, f.output, 'thirty-three-viewer'), [path.basename(file)]);
  assert.throws(() => collectLessonViewer(root, f.output, 'dikpal-viewer'), /sanatan-dikpal-viewer/);
});

test('rejects an incomplete capture set before creating the output', t => {
  const f = fixture(t);
  fs.unlinkSync(path.join(f.captures, f.names[0]));
  assert.throws(() => collectSanatanMatrixScreenshots(path.join(f.root, 'tests'), f.output, 'android-standard'), /\(0\)/);
  assert.equal(fs.existsSync(f.output), false);
});

test('rejects duplicate captures from another run rather than silently mixing evidence', t => {
  const f = fixture(t);
  const duplicate = path.join(f.root, 'tests', 'run-2', 'same-flow', 'takeScreenshot', 'e2e-shots');
  fs.mkdirSync(duplicate, { recursive: true });
  fs.copyFileSync(path.join(f.captures, f.names[0]), path.join(duplicate, f.names[0]));
  assert.throws(() => collectSanatanMatrixScreenshots(path.join(f.root, 'tests'), f.output, 'android-standard'), /\(2\)/);
  assert.equal(fs.existsSync(f.output), false);
});

test('matrix flow preserves each native capture suffix and defaults only for local runs', () => {
  const source = fs.readFileSync(path.join(__dirname, '../.maestro/sanatan-parichay-language-size.yaml'), 'utf8');
  for (const language of ['Hindi', 'English', 'Gujarati', 'Kannada', 'Marathi', 'Telugu']) {
    for (const size of ['Standard', 'Large']) {
      assert.equal(source.split(`READING_LANGUAGE: ${language}\n      READING_SIZE: ${size}`).length, 2);
    }
  }
  const assignment = source.match(/^\s+CAPTURE_SUFFIX:\s*(.+)$/m);
  assert.ok(assignment, 'The local/default capture suffix must be declared');
  const raw = assignment[1].trim();
  const value = raw.startsWith('"') ? JSON.parse(raw) : raw;
  const evaluate = context => value.startsWith('${') ? vm.runInNewContext(value.slice(2, -1), context) : value;
  for (const suffix of ['ios-standard', 'ios-enlarged', 'android-standard', 'android-enlarged']) {
    assert.equal(evaluate({ CAPTURE_SUFFIX: suffix }), suffix);
  }
  assert.equal(evaluate({}), 'local');
});

test('the regional Katha matrix shares one clean launch and checks each saved place before removing it', t => {
  const source = fs.readFileSync(path.join(__dirname, '../.maestro/regional-katha-vachan.yaml'), 'utf8');
  const sample = fs.readFileSync(path.join(__dirname, '../.maestro/_regional-katha-sample.yaml'), 'utf8');
  assert.equal(source.split('runFlow: _launch.yaml').length, 2);
  assert.doesNotMatch(sample, /_launch\.yaml/);
  const quote = sample.slice(sample.indexOf('takeScreenshot: "e2e-shots/katha-$'), sample.indexOf('takeScreenshot: "e2e-shots/katha-quote-'));
  assert.match(quote, /notVisible: .*katha-reading-katha-01[\s\S]*swipe:/);
  assert.match(quote, /assertVisible: .*कार्पण्य.*प्रपन्नम्॥.*below: .*Add bookmark.*above: .*katha-reading-katha-01/);
  assert.match(quote, /assertVisible: .*कार्पण्य.*\s+- assertVisible: \{ id: katha-reading-katha-01, above: \{ id: tab-home \}, below: \{ text: "Add bookmark" \}/);
  const captured = sample.indexOf('takeScreenshot: "e2e-shots/katha-quote-');
  const tap = sample.indexOf('tapOn: { id: katha-reading-katha-01,');
  assert.ok(captured >= 0 && tap > captured);
  const beforeTap = sample.slice(captured, tap);
  assert.match(beforeTap, /assertVisible: Remove bookmark[\s\S]*scrollUntilVisible:\s+element: \{ id: katha-reading-katha-01 \}/);
  assert.match(beforeTap, /centerElement: true\s+visibilityPercentage: 100[\s\S]*waitForAnimationToEnd\s+- $/);
  assert.match(sample, /tapOn: Add bookmark[\s\S]*Verse 2[\s\S]*tapOn: \{ id: katha-chapter-1 \}[\s\S]*assertVisible: Remove bookmark\s+- tapOn: Remove bookmark\s+- assertVisible: Add bookmark/);
  const f = fixture(t);
  const expected = [];
  const first = require('../src/data/katha-vachan/regional-01.json')['katha-01'];
  for (const [language, lang] of Object.entries({ Gujarati: 'gu', Kannada: 'kn', Marathi: 'mr', Telugu: 'te' })) {
    for (const size of ['Standard', 'Large']) {
      const rows = source.split('\n').filter(row => row.includes('LANGUAGE: ' + language + ',') && row.includes('READING_SIZE: ' + size + ','));
      assert.equal(rows.length, 1);
      const body = rows[0].match(/BODY: "([^"]+)"/)[1];
      assert.ok(first[lang].body[0].startsWith(body), language);
      for (const prefix of ['katha-', 'katha-quote-']) {
        const name = prefix + language + '-' + size + '.png';
        fs.writeFileSync(path.join(f.captures, name), name);
        expected.push(name);
      }
    }
  }
  const { collectKathaScreenshots } = require('./collect-sanatan-matrix-screenshots.cjs');
  assert.deepEqual(collectKathaScreenshots(path.join(f.root, 'tests'), f.output).sort(), expected.sort());
  assert.deepEqual(fs.readdirSync(f.output).sort(), expected);
});
