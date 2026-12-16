// node --test protection/easignore.test.js
//
// Guards the repo-root .easignore re-includes for the regional compiler inputs.
//
// build-regional.mts (run by metro.config.js on every production export) reads
// docs/content-parity/{regional-drafts,regional-prose,regional-review} and
// aborts the build if they are missing ("Release builds require docs/content-parity
// in the checkout"). .easignore controls which files EAS uploads.
//
// EAS builds the upload archive by WALKING the tree and testing each directory
// entry WITHOUT a trailing slash. A `!/dir/` negation (trailing slash) only
// matches a path presented WITH a trailing slash, so the walker still sees the
// bare `dir` as ignored by `/docs/content-parity/*`, skips it, and never uploads
// the files inside — the build then fails on EAS while passing locally. The
// negation must therefore be slash-less: `!/docs/content-parity/regional-drafts`.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');

const repoRoot = resolve(__dirname, '../..');
const lines = readFileSync(resolve(repoRoot, '.easignore'), 'utf8').split('\n');
const requiredDirs = ['regional-drafts', 'regional-prose', 'regional-review'];

test('.easignore re-includes every regional compiler input with a slash-less negation', () => {
  assert.ok(
    lines.includes('/docs/content-parity/*'),
    '.easignore must exclude docs/content-parity/* before re-including the inputs',
  );
  for (const dir of requiredDirs) {
    const bare = `!/docs/content-parity/${dir}`;
    assert.ok(
      lines.includes(bare),
      `.easignore must re-include ${dir} as "${bare}" (no trailing slash — a "${bare}/" negation is skipped by EAS's directory walk and the files never upload)`,
    );
    assert.ok(
      !lines.includes(`${bare}/`),
      `.easignore must not use a trailing slash on "${bare}/": EAS skips the directory and the regional inputs never reach the build`,
    );
  }
});

test('every re-included regional input directory is tracked with content', () => {
  for (const dir of requiredDirs) {
    const tracked = execFileSync('git', ['ls-files', `docs/content-parity/${dir}`], {
      cwd: repoRoot,
      encoding: 'utf8',
    }).trim();
    assert.ok(tracked, `docs/content-parity/${dir} has no tracked files to upload`);
  }
});
