// Local/CI smoke test only. Never publish this output. Use a disposable copy
// of the tracked app with isolated keys. Leave the working tree untouched.
const { execFileSync } = require('node:child_process');
const { randomBytes } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { enrol } = require('./enrol');
const { audit } = require('./audit');

const app = path.resolve(__dirname, '..');
const sandbox = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'vedansh-export-'));
const cwd = path.join(sandbox, 'mobile');
try {
  fs.mkdirSync(cwd);
  const files = execFileSync('git', ['ls-files', '-z'], { cwd: app, encoding: 'utf8' });
  for (const file of files.split('\0').filter(Boolean)) {
    const dest = path.join(cwd, file);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(path.join(app, file), dest);
  }
  // Production Metro verifies the reviewed regional edition against the source.
  for (const folder of ['regional-drafts', 'regional-prose', 'regional-review']) {
    const relative = path.join('docs/content-parity', folder);
    fs.cpSync(path.resolve(app, '..', relative), path.join(sandbox, relative), { recursive: true });
  }
  // Metro expects node_modules within its project. Preserve path semantics
  // (including executable shims) without a second installation.
  fs.cpSync(path.join(app, 'node_modules'), path.join(cwd, 'node_modules'), {
    recursive: true, verbatimSymlinks: true,
  });
  const key = randomBytes(32);
  const entry = enrol(require('../app.json').expo.version, [randomBytes(32).toString('hex')], key.toString('hex'));
  fs.writeFileSync(path.join(cwd, 'protection/runtimes.json'), JSON.stringify({ [require('../app.json').expo.version]: entry }));
  const out = path.join(sandbox, 'export');
  execFileSync(path.join(cwd, 'node_modules/.bin/expo'),
    ['export', '--platform', 'android', '--dump-assetmap', '--output-dir', out, '--max-workers', '2'],
    { cwd, stdio: 'inherit', env: { ...process.env, NODE_ENV: 'production', VEDANSH_PACK_KEY: key.toString('hex') } });
  audit(out, key);
  execFileSync(process.execPath, ['scripts/check-reader-bundle.cjs', out], { cwd, stdio: 'inherit' });
  if (process.argv[2]) fs.cpSync(out, path.resolve(process.argv[2]), { recursive: true, force: false, errorOnExist: true });
} finally {
  fs.rmSync(sandbox, { recursive: true, force: true });
}
