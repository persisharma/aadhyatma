// From mobile/ with dependencies installed in both trees:
// node scripts/benchmark-search.cjs /path/to/baseline/mobile [pairs=3]
// Measures JS search readiness, excluding React rendering and screen navigation.
const { execFileSync } = require('node:child_process');
const { existsSync } = require('node:fs');
const { createRequire } = require('node:module');
const { resolve } = require('node:path');
const queries = ['r', 'ra', 'ram', 'राम', 'hanuman', 'हनुमान', 'गणेश', 'गायत्री', 'कर्म', 'krishna', 'રામ', 'ರಾಮ', 'xyzabc'];

async function measure(file) {
  const req = createRequire(resolve('package.json'));
  const search = req('./src/data/searchIndex.ts');
  global.gc();
  const initialHeap = process.memoryUsage().heapUsed;
  const start = performance.now();
  const elapsed = () => performance.now() - start;
  let titleMs, firstBatchMs;
  const checkTitle = index => {
    if (!search.runSearch('hanuman chalisa', index).sections.length) throw Error('Missing title');
    titleMs = elapsed();
  };
  if (file) {
    search._resetSearchIndexForTest(req(file).snapshot);
    checkTitle(search.searchProgress());
  }
  const index = await search.warmSearchIndex(() => new Promise(r => setTimeout(r, 0)), 12,
    partial => { if (partial.verses.length) firstBatchMs ??= elapsed(); });
  const completeMs = elapsed();
  if (!file) checkTitle(index);
  if (file && !index.lookup) throw Error('Snapshot fallback in benchmark');
  global.gc();
  const heapMiB = (process.memoryUsage().heapUsed - initialHeap) / 2 ** 20;
  const times = [];
  for (let pass = 0; pass < 5; pass++) {
    for (const query of queries) {
      const before = performance.now();
      search.runSearch(query, index);
      if (pass) times.push(performance.now() - before);
    }
  }
  times.sort((a, b) => a - b);
  console.log(JSON.stringify({
    verses: index.verses.length, manas: index.verses.filter(v => v.sourceId === 'ramcharitmanas').length,
    titleMs, firstBatchMs: firstBatchMs ?? completeMs, completeMs, heapMiB,
    medianMs: (times[25] + times[26]) / 2, p95Ms: times[Math.ceil(times.length * .95) - 1],
  }));
}

if (process.argv[2] === '--measure') {
  measure(process.argv[3]);
} else {
  if (!process.argv[2]) throw Error('Pass baseline mobile directory');
  const before = resolve(process.argv[2]);
  const after = resolve(__dirname, '..');
  const run = (cwd, args) => execFileSync(process.execPath, ['--import', 'tsx', ...args], { cwd, encoding: 'utf8' }).trim();
  // Compile both branches outside the timer. PR #851 already ships a
  // snapshot, so running its live fallback would overstate this improvement.
  const compile = cwd => run(cwd, ['scripts/build-search.ts']);
  const files = {
    before: existsSync(resolve(before, 'scripts/build-search.ts')) ? compile(before) : null,
    after: compile(after),
  };
  const pairs = Number(process.argv[3] || 3);
  for (let i = 0; i < pairs; i++) {
    for (const mode of i % 2 ? ['after', 'before'] : ['before', 'after']) {
      const args = ['--expose-gc', __filename, '--measure'];
      if (files[mode]) args.push(files[mode]);
      console.log(mode, run(mode === 'before' ? before : after, args));
    }
  }
}
