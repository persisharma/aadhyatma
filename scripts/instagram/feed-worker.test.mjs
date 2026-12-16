import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  INSTAGRAM_FEED_KEY, INSTAGRAM_FEED_MAX_AGE_MS, INSTAGRAM_FEED_PATH, parseInstagramSnapshot,
} from '../../mobile/src/social/instagramFeedContract.ts';
import { checkFeed } from './check-feed.mjs';
import worker, { createFeedHandler } from './feed-worker.mjs';
import { BANNER_ENABLED_KEY } from './publish.mjs';

const HOLDOUT_KEY = 'home-social-holdouts-v1';
const url = 'https://vedansh.app' + INSTAGRAM_FEED_PATH;
const start = Date.parse('2026-12-13T06:00:00Z');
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
