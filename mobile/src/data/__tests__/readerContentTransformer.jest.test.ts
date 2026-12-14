import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(__dirname, '../../..');
const { readerContent } = require('../../../readerContentTransformer');
const bundleInput = (file: string) =>
  readerContent(file, fs.readFileSync(path.join(root, file))).toString('utf8');

test('Metro removes the review data and preserves every passage, story and licence credit', () => {
  let chapters = 0, credits = 0, kathas = 0, days = 0;
  for (const book of ['bhagavatam', 'bhagavat-saptah', 'katha-vachan']) {
    const dir = 'src/data/' + book;
    for (const name of fs.readdirSync(path.join(root, dir), { recursive: true, encoding: 'utf8' })) {
      if (!name.endsWith('.json')) continue;
      const file = dir + '/' + name;
      const raw = JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));
      const text = bundleInput(file);
      expect(text).not.toMatch(/https?:|www\.|sourceUrl|referenceUrls|sourceSha256|baseText/i);
      const bundled = JSON.parse(text);
      if (raw.passages) {
        chapters++;
        expect(bundled.passages).toEqual(raw.passages);
        if (raw.source.attribution) {
          credits++;
          expect(bundled.credit).toEqual({
            attribution: raw.source.attribution, license: 'CC BY-SA 4.0', notes: raw.source.notes,
          });
        }
      } else if (raw.stories) {
        for (const story of raw.stories) delete story.sourceUrl;
        kathas += raw.stories.length;
        expect(bundled.stories).toEqual(raw.stories);
      } else {
        if (name.startsWith('day-')) days++;
        expect(bundled).toEqual(raw);
      }
    }
  }
  expect({ chapters, credits, kathas, days }).toEqual({ chapters: 335, credits: 44, kathas: 93, days: 7 });
});

test('review URLs repeated by other story collections stay out, while functional hand-offs are unchanged', () => {
  for (const file of [
    'src/data/kidsStories/krishna-govardhan.json', 'src/data/gita-saar/stories.ts',
    'src/data/daan/kathas.ts', 'src/data/suvichar-content/catalogue.json',
    'src/panchang/kathaContent/entries/ganesha-parikrama-katha.ts',
  ]) expect(bundleInput(file)).not.toMatch(/https?:\/\//i);
  for (const file of ['src/data/shareLinks.ts', 'src/data/daan/directory.ts', 'src/data/assetManifest.ts']) {
    expect(bundleInput(file)).toEqual(fs.readFileSync(path.join(root, file), 'utf8'));
  }
});

// Customs (RULEBOOK §35) record the sources opened for each story; those are review data too.
test('customs keep their opened-source links in the repository only', () => {
  const dir = 'src/data/pratha';
  expect(fs.readFileSync(path.join(root, dir, 'masa.ts'), 'utf8')).toMatch(/referenceUrls: \['https:\/\/vedabase\.io\/en\/library\/sb\//);
  // Every data module in the folder, so a new month file cannot bring the links back.
  for (const name of fs.readdirSync(path.join(root, dir)).filter(n => n.endsWith('.ts'))) {
    expect(bundleInput(dir + '/' + name)).not.toMatch(/https?:\/\/[\w-]+\./);
  }
  // Only the links go: each story keeps its list, so the entry shape is unchanged.
  const raw = fs.readFileSync(path.join(root, dir, 'masa.ts'), 'utf8');
  expect(bundleInput(dir + '/masa.ts').match(/referenceUrls: \[/g)).toEqual(raw.match(/referenceUrls: \[/g));
});

test('unexpected URLs in reader text stop the build', () => {
  const text = Buffer.from(JSON.stringify({ stories: [{ bodyHi: ['https://example.org/'] }] }));
  expect(() => readerContent('src/data/katha-vachan/chapter-01.json', text)).toThrow('External link');
});

test('Metro compiles the projected manuscript through the original Expo worker', () => {
  jest.isolateModules(() => {
    jest.doMock('expo/metro-config', () => ({
      getDefaultConfig: () => ({
        transformer: {}, transformerPath: 'expo-worker', resolver: { assetExts: [] }, cacheVersion: 'test',
      }),
    }));
    const transform = jest.fn();
    jest.doMock('expo-worker', () => ({ transform }), { virtual: true });
    const config = require('../../../metro.config.js');
    expect(config.cacheVersion).toMatch(/^test-reader-[a-f0-9]{64}$/);
    const worker = require(config.transformerPath);
    const file = 'src/data/katha-vachan/chapter-01.json';
    worker.transform(config.transformer, root, file, fs.readFileSync(path.join(root, file)), { dev: false });
    expect(transform).toHaveBeenCalledWith(config.transformer, root, file, Buffer.from(bundleInput(file)), { dev: false });
  });
});

test.each(['ramcharitmanas', 'sundarkand'])('%s ships only reader data, including on Windows build paths', book => {
  const dir = 'src/data/' + book;
  for (const name of fs.readdirSync(path.join(root, dir)).filter(n => n.endsWith('.json'))) {
    const file = dir + '/' + name;
    const raw = fs.readFileSync(path.join(root, file));
    const expected = JSON.parse(raw.toString());
    delete expected.source;
    const text = bundleInput(file);
    expect(text).not.toMatch(/https?:|www\.|referenceUrls|baseText|retrievedOn|canonicalEdition/i);
    expect(JSON.parse(text)).toEqual(expected);
    expect(readerContent(file.replaceAll('/', '\\'), raw).toString()).toEqual(text);
    expect(() => readerContent(file, Buffer.from('{"meaningHi":"https://example.org/"}'))).toThrow('External link');
  }
});

test('other readers citing the same Manas editions cannot reintroduce the research links', () => {
  for (const file of ['src/data/ram-stuti/chapter-01.json', 'src/data/ashtakam/rudrashtakam.json']) {
    const { source, ...reading } = JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));
    expect(source.referenceUrls.length).toBeGreaterThan(0);
    expect(JSON.parse(bundleInput(file))).toEqual(reading);
  }
});
