// Run against an Expo export directory, or individual production JS/Hermes bundles.
// Match exact research links even when another module cites the same page.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

function* files(input) {
  if (fs.statSync(input).isFile()) yield input;
  else for (const name of fs.readdirSync(input)) yield* files(path.join(input, name));
}

const forbidden = new Set(['sanskritsahitya.org/srimadbhagavatam', 'vaidhikadharma.org/puranas/bhagavata',
  'vedabase.io/en/library/sb/', 'bhagavata.org/canto', 'drikpanchang.com/', 'sanskritdocuments.org/', 'bharatkosha.org/', 'give.do/ngos/change-with-one-foundation', 'Rule & sources']);
for (const book of ['bhagavatam', 'bhagavat-saptah', 'katha-vachan']) {
  for (const file of files(path.join(__dirname, '../src/data', book))) {
    if (!file.endsWith('.json')) continue;
    JSON.parse(fs.readFileSync(file, 'utf8'), (_, value) => {
      if (typeof value === 'string' && /^https?:\/\//i.test(value)) forbidden.add(value);
      return value;
    });
  }
}

// Scan each bundle once. Hermes can store strings as UTF-8 or UTF-16LE.
const patterns = [...forbidden].flatMap(term => ['utf8', 'utf16le'].map(encoding =>
  Buffer.from(term, encoding).toString('latin1').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
const links = new RegExp(patterns.join('|'));
let checked = 0;
for (const input of process.argv.slice(2)) {
  for (const file of files(input)) {
    assert(!/\.(?:map|tsx?|jsx|patch|diff)$/i.test(file), "Source file in export: " + file);
    if (!/\.(js|hbc|jsbundle|bundle)$/.test(file)) continue;
    const bytes = fs.readFileSync(file);
    if (!bytes.includes('bhagavat-saptah-entry')) continue;
    assert(bytes.includes('bhagavatam-canto-'), 'Missing the verse catalog');
    assert(bytes.includes('CC BY-SA 4.0'), 'Missing the offline licence credit');
    const hit = links.exec(bytes.toString('latin1'));
    assert(!hit, 'Reader research URL in ' + file + ': ' + hit?.[0]);
    console.log('PASS', file, forbidden.size, 'excluded research URLs and patterns');
    checked++;
  }
}
assert(checked, 'No Vedansh reader bundle found. Pass the Expo export directory or a bundle path.');
