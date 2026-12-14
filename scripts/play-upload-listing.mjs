#!/usr/bin/env node
/*
 * play-upload-listing.mjs — push Google Play store-listing TEXT + phone screenshots for every
 * locale via the Play Developer API (androidpublisher v3). Self-contained (Node built-ins only).
 *
 * The service-account key is read from a LOCAL, gitignored path and is NEVER logged or committed.
 *
 * Usage:
 *   node scripts/play-upload-listing.mjs [--listing <dir>] [--shots <dir>] [--commit] [--only en-GB]
 *
 *   Without --commit: creates an edit, updates listings + uploads screenshots, runs :validate,
 *   then ABANDONS the edit (nothing persists) — a safe dry run.
 *   With --commit: same, then :commit?changesNotSentForReview=true — the changes are saved to the
 *   app as a DRAFT (NOT sent for review). You review + submit in Play Console.
 *
 * Auth (env, with sensible defaults):
 *   PLAY_SA_KEY      path to the service-account JSON (default mobile/credentials/play-store-key.json)
 *   PLAY_PACKAGE     android package (default read from mobile/app.json)
 */
import { createSign } from 'node:crypto';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = 'https://androidpublisher.googleapis.com/androidpublisher/v3';
const UPLOAD = 'https://androidpublisher.googleapis.com/upload/androidpublisher/v3';

const argv = process.argv.slice(2);
const flag = (n) => argv.includes(n);
const opt = (n, d) => { const i = argv.indexOf(n); return i >= 0 && argv[i + 1] ? argv[i + 1] : d; };
const LISTING_DIR = path.resolve(ROOT, opt('--listing', 'docs/releases/1.6.0/listing/google-play'));
const SHOTS_DIR = path.resolve(ROOT, opt('--shots', '.context/appstore-1.6.0/submission/android-play-8'));
const ONLY = opt('--only', null);
const COMMIT = flag('--commit');
const KEY_PATH = process.env.PLAY_SA_KEY || path.join(ROOT, 'mobile/credentials/play-store-key.json');
const PKG = process.env.PLAY_PACKAGE || JSON.parse(readFileSync(path.join(ROOT, 'mobile/app.json'))).expo.android.package;

const die = (m) => { console.error('ERROR: ' + m); process.exit(1); };
const log = (m) => console.log(m);

// Play listing language code (as Play's API expects it) | listing-text folder | screenshot subfolder.
// NOTE: Play's Indic codes are inconsistent — Gujarati is "gu" (not "gu-IN"), the rest take "-IN".
const LOCALES = [
  { lang: 'en-GB', dir: 'en-GB', shots: 'en' },
  { lang: 'hi-IN', dir: 'hi-IN', shots: 'hi' },
  { lang: 'gu', dir: 'gu-IN', shots: 'gu' },
  { lang: 'kn-IN', dir: 'kn-IN', shots: 'kn' },
  { lang: 'te-IN', dir: 'te-IN', shots: 'te' },
  { lang: 'mr-IN', dir: 'mr-IN', shots: 'mr' },
].filter((l) => !ONLY || l.lang === ONLY);

// ── OAuth2 via RS256 service-account JWT ──
async function accessToken() {
  if (!existsSync(KEY_PATH)) die(`service-account key not found at ${KEY_PATH}`);
  const sa = JSON.parse(readFileSync(KEY_PATH, 'utf8'));
  const b64u = (o) => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url');
  const iat = Math.floor(Date.now() / 1000);
  const head = b64u({ alg: 'RS256', typ: 'JWT' });
  const claim = b64u({ iss: sa.client_email, scope: 'https://www.googleapis.com/auth/androidpublisher',
    aud: sa.token_uri, iat, exp: iat + 3600 });
  const sig = createSign('RSA-SHA256').update(`${head}.${claim}`).sign(sa.private_key).toString('base64url');
  const assertion = `${head}.${claim}.${sig}`;
  const res = await fetch(sa.token_uri, { method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }) });
  const j = await res.json();
  if (!res.ok) die(`token exchange failed: ${res.status} ${JSON.stringify(j)}`);
  return j.access_token;
}

let TOKEN;
async function api(method, url, body, isUpload, contentType) {
  const res = await fetch(url.startsWith('http') ? url : BASE + url, {
    method,
    headers: { Authorization: `Bearer ${TOKEN}`,
      ...(isUpload ? { 'Content-Type': contentType } : body ? { 'Content-Type': 'application/json' } : {}) },
    body: isUpload ? body : body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) { const t = await res.text().catch(() => ''); throw new Error(`${method} ${url} → ${res.status}\n${t.slice(0, 600)}`); }
  if (res.status === 204) return null;
  const ct = res.headers.get('content-type') || '';
  return ct.includes('json') ? res.json() : res.text();
}

const read = (lang, name) => readFileSync(path.join(LISTING_DIR, lang, name + '.txt'), 'utf8').replace(/\n+$/, '');

async function main() {
  log(`Play listing upload — package ${PKG}${COMMIT ? '  [COMMIT: save as draft, not for review]' : '  [DRY RUN: validate only]'}`);
  TOKEN = await accessToken();
  log('  authenticated');

  const edit = await api('POST', `/applications/${PKG}/edits`, {});
  const editId = edit.id;
  log(`  edit ${editId}`);

  for (const { lang, dir, shots } of LOCALES) {
    const title = read(dir, 'title');
    const shortDescription = read(dir, 'shortDescription');
    const fullDescription = read(dir, 'fullDescription');
    await api('PUT', `/applications/${PKG}/edits/${editId}/listings/${lang}`,
      { language: lang, title, shortDescription, fullDescription, video: '' });
    log(`\n▸ ${lang}: listing text set (title ${title.length}, short ${shortDescription.length}, full ${fullDescription.length})`);

    const shotDir = path.join(SHOTS_DIR, shots);
    const files = existsSync(shotDir) ? readdirSync(shotDir).filter((f) => f.endsWith('.png')).sort() : [];
    if (!files.length) { log(`    ⚠ no screenshots in ${shotDir}`); continue; }
    await api('DELETE', `/applications/${PKG}/edits/${editId}/listings/${lang}/phoneScreenshots`);
    for (const f of files) {
      const buf = readFileSync(path.join(shotDir, f));
      await api('POST', `${UPLOAD}/applications/${PKG}/edits/${editId}/listings/${lang}/phoneScreenshots?uploadType=media`,
        buf, true, 'image/png');
      process.stdout.write(`    ${f} ✓\n`);
    }
    log(`    ${files.length} phone screenshots uploaded`);
  }

  // Release notes on the EXISTING draft production release (vc26) — keep it a draft (no rollout).
  if (flag('--notes')) {
    const track = await api('GET', `/applications/${PKG}/edits/${editId}/tracks/production`);
    const releases = track.releases || [];
    const draft = releases.find((r) => (r.versionCodes || []).map(String).includes('26'));
    if (!draft) die('no production release with versionCode 26 found');
    draft.status = 'draft';
    draft.releaseNotes = LOCALES.map(({ lang, dir }) => ({ language: lang, text: read(dir, 'releaseNotes') }));
    await api('PUT', `/applications/${PKG}/edits/${editId}/tracks/production`, { track: 'production', releases });
    log(`\n▸ production: release notes set on DRAFT release ${draft.name} (vc26) for ${LOCALES.length} languages`);
  }

  log('\n validating edit…');
  await api('POST', `/applications/${PKG}/edits/${editId}:validate`);
  log(' ✔ validation passed');

  if (COMMIT) {
    await api('POST', `/applications/${PKG}/edits/${editId}:commit`);
    log('\n✅ committed. Listing + screenshots (and notes) are saved; listing changes go to Google review. The 1.6.0 release stays a DRAFT — send it for review in Play Console.');
  } else {
    await api('DELETE', `/applications/${PKG}/edits/${editId}`);
    log('\n[DRY RUN] edit abandoned — nothing changed. Re-run with --commit to apply.');
  }
}
main().catch((e) => die(e.message));
