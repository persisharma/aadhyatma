const fs = require('node:fs');
const path = require('node:path');

const languages = ['Hindi', 'English', 'Gujarati', 'Kannada', 'Marathi', 'Telugu'];
const sizes = ['Standard', 'Large'];
const surfaces = ['home-frame-', 'hub-', '', 'diagram-', 'legend-'];

function collectSanatanMatrixScreenshots(root, output, suffix) {
  if (!/^(ios|android)-(standard|enlarged)$/.test(suffix)) throw Error('Invalid native matrix suffix');
  const expected = languages.flatMap(language => sizes.flatMap(size =>
    surfaces.map(surface => `sanatan-${surface}${language}-${size}-${suffix}.png`)));
  return collectScreenshots(root, output, expected);
}

function collectKathaScreenshots(root, output) {
  const expected = ['Gujarati', 'Kannada', 'Marathi', 'Telugu'].flatMap(language => sizes.flatMap(size =>
    ['katha-', 'katha-quote-'].map(prefix => `${prefix}${language}-${size}.png`)));
  return collectScreenshots(root, output, expected);
}

// Zoom controls and captions render even when the remote image fails.
// Sample the middle of the zoomed painting, away from the dark viewer bars.
// Both approved paintings have highlights and shadows well above 1% here.
function checkLessonPainting(file) {
  const { PNG } = require('pngjs');
  const { data, width, height } = PNG.sync.read(fs.readFileSync(file));
  let samples = 0, dark = 0, light = 0;
  for (let y = Math.floor(height * 0.36); y < height * 0.58; y += 4) {
    for (let x = Math.floor(width * 0.22); x < width * 0.78; x += 4) {
      const i = 4 * (y * width + x);
      samples++;
      if (data[i + 3] < 240) continue;
      const tone = (data[i] + data[i + 1] + data[i + 2]) / 3;
      if (tone < 128) dark++;
      if (tone > 186) light++;
    }
  }
  if (Math.min(dark, light) < samples * 0.01) throw Error(`Blank lesson painting in ${path.basename(file)}`);
}

function collectLessonViewer(root, output, suffix) {
  if (!['thirty-three-viewer', 'dikpal-viewer'].includes(suffix)) throw Error('Invalid lesson viewer');
  return collectScreenshots(root, output, [`sanatan-${suffix}.png`], checkLessonPainting);
}

// Maestro 2.12 stores takeScreenshot files below the test run, including the relative capture path.
function collectScreenshots(root, output, expected, validate) {
  const found = new Map(expected.map(name => [name, []]));
  function visit(directory) {
    if (!fs.existsSync(directory)) return;
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const file = path.join(directory, entry.name);
      if (entry.isDirectory()) visit(file);
      else if (entry.isFile() && found.has(entry.name) &&
        path.basename(directory) === 'e2e-shots' && path.basename(path.dirname(directory)) === 'takeScreenshot') {
        found.get(entry.name).push(file);
      }
    }
  }
  visit(root);
  const invalid = [...found].filter(([, files]) => files.length !== 1);
  if (invalid.length) throw Error(`Expected one capture per matrix surface: ${invalid.map(([name, files]) => `${name} (${files.length})`).join(', ')}`);
  // Validate the entire set before writing, so partial evidence cannot look complete.
  if (validate) for (const [file] of found.values()) validate(file);
  fs.mkdirSync(output, { recursive: true });
  for (const [name, [file]] of found) fs.copyFileSync(file, path.join(output, name));
  return expected;
}

module.exports = { collectSanatanMatrixScreenshots, collectKathaScreenshots, collectLessonViewer };
if (require.main === module) {
  const [, , root, output, suffix] = process.argv;
  const collect = suffix === 'katha' ? collectKathaScreenshots
    : suffix?.endsWith('-viewer') ? collectLessonViewer : collectSanatanMatrixScreenshots;
  const captures = collect(root, output, suffix);
  console.log(`Collected ${captures.length} screenshots (${suffix}).`);
}
