import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  INSTAGRAM_FEED_KEY, INSTAGRAM_FEED_MAX_AGE_MS, INSTAGRAM_FEED_PATH, parseInstagramSnapshot,
} from '../../mobile/src/social/instagramFeedContract.ts';
import { checkFeed } from './check-feed.mjs';
import worker, { createFeedHandler, createSyncHandler } from './feed-worker.mjs';
import { BANNER_ENABLED_KEY } from './publish.mjs';

const HOLDOUT_KEY = 'home-social-holdouts-v1';
const url = 'https://vedansh.app' + INSTAGRAM_FEED_PATH;
const start = Date.parse('2026-12-13T06:00:00Z');
test('the deployed route includes query strings without exposing other paths', async () => {
  const config = readFileSync(new URL('./wrangler.toml', import.meta.url), 'utf8');
  const pattern = config.match(/^\s*\{ pattern = "([^"]+)"/m)?.[1];
  assert.equal(pattern, 'vedansh.app' + INSTAGRAM_FEED_PATH + '*');
  const feed = fakeFeed();
  const handle = createFeedHandler();
  assert.equal((await handle(new Request(url + '.bak?gallery=0'), feed.env)).status, 404);
  assert.equal(feed.reads.length, 0);
});
const reelSnapshot = verifiedAt => JSON.stringify({
  version: 1, verifiedAt,
  item: { id: '42', kind: 'reel', publicSince: verifiedAt, permalink: 'https://www.instagram.com/reel/Test/' },
});

// A KV namespace binding as the Worker sees it: one key or a list of keys.
function fakeFeed() {
  const keys = new Map();
  const state = { keys, reads: [], fail: false };
  state.env = { FEED: { get: async key => {
    if (state.fail) throw new Error('read unavailable');
    if (!Array.isArray(key)) {
      state.reads.push(key);
      return keys.get(key) ?? null;
    }
    state.reads.push(...key);
    return new Map(key.map(name => [name, keys.get(name) ?? null]));
  }, put: async (key, value) => {
    if (state.fail) throw new Error('write unavailable');
    keys.set(key, value);
  } } };
  return state;
}

test('Worker serves the contract, with separate absence and error responses', async () => {
  const feed = fakeFeed();
  let now = start;
  const handler = createFeedHandler({ clock: () => now, memoMs: 0 });
  const call = (method, path = INSTAGRAM_FEED_PATH) =>
    handler(new Request('https://vedansh.app' + path, { method }), feed.env);
  feed.keys.set(INSTAGRAM_FEED_KEY, reelSnapshot(now));

  for (const enabled of [undefined, 'false', 'TRUE', '1']) {
    if (enabled === undefined) feed.keys.delete(BANNER_ENABLED_KEY);
    else feed.keys.set(BANNER_ENABLED_KEY, enabled);
    for (const method of ['GET', 'HEAD']) {
      const hidden = await call(method);
      assert.equal(hidden.status, 204);
      assert.equal(await hidden.text(), '');
      assert.equal(hidden.headers.get('cache-control'), 'no-store');
    }
  }
  // A disabled banner costs one key read and never touches the snapshot.
  assert.ok(feed.reads.every(key => key === BANNER_ENABLED_KEY));

  feed.keys.set(BANNER_ENABLED_KEY, 'true');
  const get = await call('GET');
  assert.equal(get.status, 200);
  assert.equal(get.headers.get('cache-control'), 'no-store');
  assert.match(get.headers.get('content-type'), /^application\/json\b/);
  assert.equal(parseInstagramSnapshot(await get.text())?.item?.id, '42');
  const head = await call('HEAD');
  assert.equal(head.status, 200);
  assert.equal(await head.text(), '');
  const rejected = await call('DELETE');
  assert.equal(rejected.status, 405);
  assert.equal(rejected.headers.get('allow'), 'GET, HEAD');

  const epoch = now / 1000;
  feed.keys.set(HOLDOUT_KEY, epoch + '-' + (epoch + 3600));
  assert.equal((await call('GET')).status, 204);
  assert.equal((await call('HEAD')).status, 204);
  feed.keys.set(HOLDOUT_KEY, (epoch - 3600) + '-' + epoch);
  assert.equal((await call('GET')).status, 200);
  feed.keys.set(BANNER_ENABLED_KEY, 'false');
  assert.equal((await call('GET')).status, 204);
  feed.keys.set(BANNER_ENABLED_KEY, 'true');
  feed.keys.set(HOLDOUT_KEY, 'invalid');
  assert.equal((await call('GET')).status, 204);
  feed.keys.delete(HOLDOUT_KEY);
  feed.keys.delete(INSTAGRAM_FEED_KEY);
  assert.equal((await call('GET')).status, 204);
  feed.keys.set(INSTAGRAM_FEED_KEY, '');
  assert.equal((await call('GET')).status, 204);

  feed.fail = true;
  const failed = await call('GET');
  assert.equal(failed.status, 503);
  assert.equal(failed.headers.get('cache-control'), 'no-store');
  feed.reads.length = 0;
  for (const path of ['/', '/mobile/social/other.json', INSTAGRAM_FEED_PATH + '/']) {
    assert.equal((await call('GET', path)).status, 404);
  }
  assert.equal(feed.reads.length, 0);
  assert.equal(typeof worker.fetch, 'function');
});

test('the public Worker strips private fields and refuses invalid KV snapshots', async () => {
  const feed = fakeFeed();
  feed.keys.set(BANNER_ENABLED_KEY, 'true');
  const handler = createFeedHandler({ memoMs: 0 });
  const read = () => handler(new Request(url), feed.env);
  const snapshot = JSON.parse(reelSnapshot(start));
  feed.keys.set(INSTAGRAM_FEED_KEY, JSON.stringify({
    ...snapshot, access_token: 'secret',
    item: { ...snapshot.item, token: 'private', thumbnailUrl: 'https://s.cdninstagram.com/p.jpg?a=1&access_token=secret' },
  }));
  assert.deepEqual(await (await read()).json(), snapshot);
  assert.ok(!feed.reads.includes('instagram-token-v1'));
  for (const bad of ['not JSON', '{"access_token":"secret"}', ' '.repeat(1024) + reelSnapshot(start)]) {
    feed.keys.set(INSTAGRAM_FEED_KEY, bad);
    assert.equal((await read()).status, 204);
  }
});

test('one isolate reuses its answer for the memo window, then follows the switch', async () => {
  const feed = fakeFeed();
  let now = start;
  const handler = createFeedHandler({ clock: () => now });
  const status = async () => (await handler(new Request(url), feed.env)).status;
  feed.keys.set(BANNER_ENABLED_KEY, 'true');
  feed.keys.set(INSTAGRAM_FEED_KEY, reelSnapshot(now));

  assert.equal(await status(), 200);
  assert.equal(feed.reads.length, 3);
  for (let i = 0; i < 50; i += 1) assert.equal(await status(), 200);
  assert.equal(feed.reads.length, 3);

  feed.keys.set(BANNER_ENABLED_KEY, 'false');
  now += 29_999;
  assert.equal(await status(), 200);
  now += 1;
  assert.equal(await status(), 204);
  assert.equal(feed.reads.length, 4);

  // A failed read is never remembered: the next request tries again.
  now += 30_000;
  feed.fail = true;
  assert.equal(await status(), 503);
  feed.fail = false;
  feed.keys.set(BANNER_ENABLED_KEY, 'true');
  assert.equal(await status(), 200);
});

test('probe sees hidden → empty → visible → hidden and rejects stale data', async () => {
  const feed = fakeFeed();
  const handler = createFeedHandler({ memoMs: 0 });
  const fetcher = (input, { method, redirect }) => {
    assert.equal(redirect, 'error');
    return handler(new Request(input, { method }), feed.env);
  };
  const now = Date.now();
  const snapshot = { version: 1, verifiedAt: now, item: null };
  const save = () => feed.keys.set(INSTAGRAM_FEED_KEY, JSON.stringify(snapshot));
  save();
  await checkFeed(url, 'hidden', fetcher);
  feed.keys.set(BANNER_ENABLED_KEY, 'true');
  await checkFeed(url, 'empty', fetcher);
  await assert.rejects(checkFeed(url, 'visible', fetcher), /No item/);
  snapshot.item = { id: '42', kind: 'reel', publicSince: now, permalink: 'https://www.instagram.com/reel/Test/' };
  save();
  await checkFeed(url, 'visible', fetcher);
  snapshot.verifiedAt = snapshot.item.publicSince = now - INSTAGRAM_FEED_MAX_AGE_MS;
  save();
  await assert.rejects(checkFeed(url, 'visible', fetcher), /No item/);
  feed.keys.set(BANNER_ENABLED_KEY, 'false');
  await checkFeed(url, 'hidden', fetcher);
});

test('probe rejects wrong paths, credentials, cacheable responses and service errors', async () => {
  const fail = () => assert.fail('unexpected request');
  for (const input of [url + '?token=abc', url.replace('vedansh.', 'user@vedansh.'), url.replace('https:', 'http:')]) {
    await assert.rejects(checkFeed(input, 'visible', fail), /Usage/);
  }
  await assert.rejects(checkFeed(url, 'hidden', () => new Response(null, { status: 204 })), /no-store/);
  await assert.rejects(checkFeed(url, 'visible', () => new Response(null, { status: 503 })), /503/);
});

test('the Worker cron syncs Instagram into the same KV namespace it serves from', async () => {
  const feed = fakeFeed();
  const env = { ...feed.env, INSTAGRAM_ACCOUNT_ID: '999', INSTAGRAM_API_VERSION: 'v26.0', INSTAGRAM_ACCESS_TOKEN: 'fixture' };
  let calls = 0;
  let status = 200;
  const published = new Date(Date.now() - 60_000).toISOString();
  const sync = createSyncHandler(async (target, options) => {
    calls += 1;
    assert.equal(target.origin, 'https://graph.instagram.com');
    assert.equal(options.headers.Authorization, 'Bearer fixture');
    if (status !== 200) return new Response(null, { status });
    return Response.json(target.pathname.endsWith('/me') ? { id: '999', username: 'vedansh.app' } : { data: [{
      id: '100', media_type: 'IMAGE', timestamp: published, permalink: 'https://www.instagram.com/p/publicPost/',
    }] });
  });

  await sync({}, env);
  assert.equal(calls, 0);
  assert.equal(feed.keys.has(INSTAGRAM_FEED_KEY), false);

  feed.keys.set(BANNER_ENABLED_KEY, 'true');
  await sync({}, env);
  assert.equal(calls, 2);
  assert.equal(parseInstagramSnapshot(feed.keys.get(INSTAGRAM_FEED_KEY))?.item?.id, '100');
  assert.equal((await createFeedHandler({ memoMs: 0 })(new Request(url), feed.env)).status, 200);

  // The 25-minute reservation written by the first run defers the second.
  await sync({}, env);
  assert.equal(calls, 2);

  feed.keys.delete('instagram-meta-next-sync-v1');
  assert.equal(parseInstagramSnapshot(feed.keys.get(INSTAGRAM_FEED_KEY))?.item?.id, '100');
  status = 500;
  await assert.rejects(sync({}, env), error => error.message === 'Instagram API returned HTTP 500');
  const read = async () => (await createFeedHandler({ memoMs: 0 })(new Request(url), feed.env)).text();
  assert.equal(parseInstagramSnapshot(await read())?.item, null);
  for (const code of [200, 429, 200, 401]) {
    feed.keys.delete('instagram-meta-next-sync-v1');
    status = code;
    if (code === 401) await assert.rejects(sync({}, env), /HTTP 401/);
    else await sync({}, env);
    const json = await read();
    assert.equal(parseInstagramSnapshot(json)?.item?.id, code === 200 ? '100' : undefined);
    assert.doesNotMatch(json, /fixture|access_token|authorization/i);
  }
  assert.equal(typeof worker.scheduled, 'function');
});

test('gallery pages retain older public posts but isolate trials, secrets, old generations and holdouts', async () => {
  const feed = fakeFeed();
  const env = { ...feed.env, INSTAGRAM_GALLERY: '1', INSTAGRAM_ACCOUNT_ID: '999', INSTAGRAM_API_VERSION: 'v26.0',
    INSTAGRAM_ACCESS_TOKEN: 'private', INSTAGRAM_REEL_VISIBILITY: 'verified-account-media' };
  const data = Array.from({ length: 22 }, (_, i) => ({
    id: String(100 + i), media_type: i < 2 ? 'VIDEO' : 'IMAGE', is_shared_to_feed: i !== 0,
    permalink: 'https://www.instagram.com/' + (i < 2 ? 'reel/' : 'p/') + 'post' + i + '/',
    media_url: 'https://scontent.cdninstagram.com/path?access_token=private',
    timestamp: new Date(Date.now() - (i + 5) * 86400000).toISOString(),
  }));
  feed.keys.set(BANNER_ENABLED_KEY, 'true');
  await createSyncHandler(async target => {
    if (target.pathname.endsWith('/me')) return Response.json({ id: '999', username: 'vedansh.app' });
    assert.equal(target.searchParams.has('since'), false);
    return Response.json(target.searchParams.has('after') ? { data: data.slice(12) }
      : { data: data.slice(0, 12), paging: { next: 'private', cursors: { after: 'private' } } });
  })({}, env);
  const handle = createFeedHandler({ memoMs: 0 });
  const get = (suffix = '') => handle(new Request(url + suffix), env);
  assert.equal((await (await get()).json()).item, null);
  const first = await (await get('?gallery=0')).json();
  assert.equal(first.items.length, 18);
  assert.equal(first.items[0].id, '101');
  assert.equal(first.more, true);
  assert.doesNotMatch(JSON.stringify(first), /private|access_token/);
  assert.equal((await (await get('?gallery=1')).json()).items.length, 3);
  const probe = (input, init) => handle(new Request(input, init), env);
  assert.deepEqual(await checkFeed(url, 'gallery', probe), { pages: 2, reels: 1, posts: 20 });
  await assert.rejects(checkFeed(url, 'gallery', async () =>
    Response.json({ ...first, items: first.items.slice(0, 1), more: false },
      { headers: { 'cache-control': 'no-store' } })), /only one item/);
  for (const [defect, pattern] of [
    [{ verifiedAt: first.verifiedAt - 1 }, /changed/],
    [{ truncated: true }, /finish/],
    [{ items: [first.items[0]] }, /Duplicate/],
  ]) {
    await assert.rejects(checkFeed(url, 'gallery', async (input, init) => {
      const res = await probe(input, init);
      if (init.method !== 'GET' || !input.endsWith('=1')) return res;
      return Response.json({ ...await res.json(), ...defect }, { headers: res.headers });
    }), pattern);
  }
  await assert.rejects(checkFeed(url, 'gallery', (input, init) =>
    input.endsWith('=1') ? new Response(null, { status: 404 }) : probe(input, init)), /404/);
  await assert.rejects(checkFeed(url, 'gallery', async input =>
    input.includes('?gallery=') ? new Response(null, { status: 404 }) : get()), /404/);
  assert.equal((await get('?gallery=2')).status, 503);
  assert.equal((await get('?gallery=-1')).status, 400);
  feed.keys.set(HOLDOUT_KEY, '1000000000-3000000000');
  assert.equal((await get('?gallery=0')).status, 204);
  feed.keys.delete(HOLDOUT_KEY);
  feed.keys.set(INSTAGRAM_FEED_KEY, reelSnapshot(first.verifiedAt + 1));
  assert.equal((await get('?gallery=0')).status, 503);
  feed.keys.delete('instagram-gallery-v2:0');
  assert.equal((await get('?gallery=0')).status, 404);
  feed.keys.set(INSTAGRAM_FEED_KEY, 'invalid');
  assert.equal((await get('?gallery=0')).status, 503);
  feed.keys.set(INSTAGRAM_FEED_KEY, JSON.stringify({ version: 1, verifiedAt: Date.now(), item: null }));
  assert.equal((await get('?gallery=0')).status, 204);
});
