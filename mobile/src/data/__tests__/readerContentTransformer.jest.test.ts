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
  for (const file of ['src/data/shareLinks.ts', 'src/data/assetManifest.ts']) {
    expect(bundleInput(file)).toEqual(fs.readFileSync(path.join(root, file), 'utf8'));
  }
});

// Customs (RULEBOOK §35) record the sources opened for each story; those are review data too.
test('customs keep their opened-source links in the repository only', () => {
  const dir = 'src/data/pratha';
  expect(fs.readFileSync(path.join(root, dir, 'masa.ts'), 'utf8')).toMatch(/referenceUrls: \['https:\/\/vedabase\.io\/en\/library\/sb\//);
  // Every data module in the folder, so a new month file cannot bring the links back.
  for (const name of fs.readdirSync(path.join(root, dir)).filter(n => n.endsWith('.ts'))) {
    const text = bundleInput(dir + '/' + name);
    expect(text).not.toMatch(/https?:\/\/[\w-]+\./);
    // The dated review note is research data as well; an empty string keeps the field.
    expect(text).not.toMatch(/verificationNote:\s*['"`][^'"`]/);
  }
  // Each row and story keeps its (now empty) list, so the entry shape is unchanged.
  const raw = fs.readFileSync(path.join(root, dir, 'masa.ts'), 'utf8');
  expect(raw).toMatch(/verificationNote: '\d{4}-/);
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
    const hasReviewData = fs.existsSync(path.join(root, '../docs/content-parity/regional-drafts/preview-index.json'));
    if (hasReviewData && process.env.VEDANSH_REGIONAL_PREVIEW !== 'off') {
      expect(config.transformer.regionalPreview.bundled).toBe(true);
      expect(config.cacheVersion).toMatch(/^test-reader-[a-f0-9]{64}-regional-[a-f0-9]{64}$/);
    } else {
      expect(config.cacheVersion).toMatch(/^test-reader-[a-f0-9]{64}$/);
    }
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

test('a local language pack affects only development requests, including the Valmiki resolver', () => {
  const old = process.env.VEDANSH_REGIONAL_PREVIEW;
  const pack = { version: 'test-pack', files: {} };
  process.env.VEDANSH_REGIONAL_PREVIEW = 'test-pack';
  try {
    jest.isolateModules(() => {
      jest.doMock('expo/metro-config', () => ({
        getDefaultConfig: () => ({
          transformer: {}, transformerPath: 'expo-worker', resolver: { assetExts: [] }, cacheVersion: 'test',
        }),
      }));
      const transform = jest.fn();
      const previewContent = jest.fn(() => Buffer.from('{"meaningMr":"अर्थ"}'));
      jest.doMock('expo-worker', () => ({ transform }), { virtual: true });
      jest.doMock('../../../scripts/regionalPreview.cjs', () => ({ loadPreview: () => pack, previewContent }));
      jest.doMock('../../../corpusDelivery', () => ({
        ...jest.requireActual('../../../corpusDelivery'), valmikiCorpusDelivery: () => 'assets',
      }));
      const config = require('../../../metro.config.js');
      expect(config.cacheVersion).toMatch(/-regional-test-pack$/);
      const worker = require(config.transformerPath);
      const file = 'src/data/gita/chapter-01.json';
      const data = Buffer.from('{}');
      const originModulePath = path.join(root, 'src/data/valmiki-ramayan/index.ts');
      const resolveRequest = (_context: unknown, request: string) => request;
      for (const dev of [false, true, false]) {
        worker.transform(config.transformer, root, file, data, { dev });
        const result = transform.mock.calls[transform.mock.calls.length - 1][3];
        expect(JSON.parse(result.toString())).toEqual(dev ? { meaningMr: 'अर्थ' } : {});
        expect(config.resolver.resolveRequest({ dev, originModulePath, resolveRequest }, './corpusSource', 'ios'))
          .toBe(dev ? './corpusSource.inbundle' : './corpusSource');
      }
      expect(previewContent).toHaveBeenCalledTimes(1);
    });
  } finally {
    if (old === undefined) delete process.env.VEDANSH_REGIONAL_PREVIEW;
    else process.env.VEDANSH_REGIONAL_PREVIEW = old;
    jest.dontMock('../../../scripts/regionalPreview.cjs');
    jest.dontMock('../../../corpusDelivery');
  }
});


test('only a production request can load the compiled edition and external previews stay disabled', () => {
  const original = process.env;
  try {
    for (const [env, choice] of [['development', 'off'], ['production', 'does-not-exist']]) {
      process.env = { ...original, NODE_ENV: env, VEDANSH_REGIONAL_PREVIEW: choice };
      jest.isolateModules(() => {
        jest.doMock('expo/metro-config', () => ({
          getDefaultConfig: () => ({
            transformer: {}, transformerPath: 'expo-worker', resolver: { assetExts: [] }, cacheVersion: 'test',
          }),
        }));
        const compile = jest.fn((_bin, argv) => argv[2] + '.compiled');
        jest.doMock('node:child_process', () => ({ execFileSync: compile }));
        const config = require('../../../metro.config.js');
        expect(config.transformer.regionalPreview).toBeUndefined();
        const context = {
          dev: false, originModulePath: '/app/src/utils/regionalEdition.ts',
          resolveRequest: () => 'default',
        };
        const resolveEdition = (dev: boolean) =>
          config.resolver.resolveRequest({ ...context, dev }, './regionalEditionData', 'ios');
        expect(resolveEdition(true)).toBe('default');
        if (env === 'production') {
          expect(resolveEdition(false).filePath).toMatch(/build-regional\.mts\.compiled$/);
        } else {
          expect(resolveEdition(false)).toBe('default');
          expect(compile).not.toHaveBeenCalled();
        }
        expect(config.cacheVersion).toMatch(/^test-reader-[a-f0-9]{64}$/);
      });
    }
  } finally {
    jest.dontMock('node:child_process');
    process.env = original;
  }
});

test('editorial links are removed without breaking the runtime data contracts', () => {
  for (const file of ['japam/japam', 'hanuman-chalisa/hanuman-chalisa', 'garud-puran/chapter-01', 'doha/kabir-bhakti-dohe']) {
    const projected = bundleInput('src/data/' + file + '.json');
    expect(projected).not.toMatch(/https?:\/\/|baseText|retrievedOn|verificationNote/);
    const content = JSON.parse(projected);
    if (file.startsWith('garud')) {
      expect(new Set(content.source.independentSourceFamilies).size).toBeGreaterThanOrEqual(2);
      expect(content.source.citeEn).toContain('Garuda Purana');
    }
    if (file.startsWith('doha')) expect(content.verses[0].source.referenceUrls).toEqual([]);
  }
  const directory = bundleInput('src/data/daan/directory.ts');
  expect(directory).toContain('https://pages.razorpay.com/ChangeWithOneMeal');
  expect(directory).not.toContain('https://give.do/ngos/change-with-one-foundation');
  const channels = bundleInput('src/data/darshan/channels.ts');
  expect(channels).toContain('livePage: "https://somnath.org/somnath-live-darshan"');
  expect(channels).not.toMatch(/sourceUrl:\s*["']https:/);
  expect(bundleInput('src/panchang/bhogContent.ts')).not.toContain('https://www.drikpanchang.com');
});

test('preserves original authorship and content status but removes editorial notes', () => {
  const reflections = JSON.parse(bundleInput('src/data/suvichar-content/originals.json'));
  expect(reflections.source.attribution).toContain('Vedansh');
  expect(reflections.source.approval).toBeUndefined();
  const story = JSON.parse(bundleInput('src/data/kidsStories/krishna-govardhan.json'));
  expect(story.source).toBeUndefined();
  expect(story.pages.length).toBeGreaterThan(0);
  const rules = bundleInput('src/panchang/kundaliYoga.ts');
  expect(rules).toContain('verified: false');
  expect(rules).not.toContain('Two-source review pending');
});

test('food and fasting registries receive an explicit null for stripped review blocks', () => {
  const dir = 'src/panchang/upvasContent/entries/';
  const inputs = ['src/panchang/bhogContent.ts', 'src/panchang/bhogContentExtended.ts',
    ...fs.readdirSync(path.join(root, dir)).filter(f => f.endsWith('.ts')).map(f => dir + f)];
  for (const input of inputs) {
    const raw = fs.readFileSync(path.join(root, input), 'utf8');
    const blocks = raw.match(/source:\s*\{\s*referenceUrls:/g);
    if (blocks) expect(bundleInput(input).match(/source:\s*null/g)).toHaveLength(blocks.length);
  }
});
