import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';
import {
  getVisibleInstagramItem, INSTAGRAM_FEED_KEY, INSTAGRAM_FEED_PATH, INSTAGRAM_ITEM_MAX_AGE_MS,
  parseInstagramSnapshot,
} from '../../mobile/src/social/instagramFeedContract.ts';
import { BANNER_ENABLED_KEY, encodeSnapshot, makeSnapshot, readAccountMedia, readConfirmedReels, runPublisher } from './publish.mjs';
import { MAX_META_REQUESTS_PER_SYNC, MetaCooldown, metaCooldownUntil, syncWithMetaCooldown } from './metaRateLimit.mjs';

const now = Date.parse('2026-12-13T06:00:00Z');
const minute = 60_000;
const photo = {
  id: '100', media_type: 'IMAGE', timestamp: new Date(now - 10 * minute).toISOString(),
  permalink: 'https://www.instagram.com/p/publicPost/?igsh=example',
  media_url: 'https://scontent.cdninstagram.com/path/photo.jpg?test=1',
};
const reel = {
  id: '101', media_type: 'VIDEO', timestamp: new Date(now - 5 * minute).toISOString(),
  permalink: 'https://www.instagram.com/reel/publicReel/',
  thumbnail_url: 'https://scontent.cdninstagram.com/path/reel.jpg',
};
const selection = { now, confirmations: new Map(), reelVisibility: 'verified-account-media' };

test('latest eligible media wins even when an older pinned item arrives first', () => {
  const older = { ...photo, id: '90', timestamp: new Date(now - INSTAGRAM_ITEM_MAX_AGE_MS).toISOString() };
  const result = makeSnapshot([older, reel, photo], selection);
  assert.equal(result.item?.id, reel.id);
  const syncAgain = makeSnapshot([photo, reel], { ...selection, now: now + 30 * minute });
  assert.equal(syncAgain.item?.id, result.item?.id);
  assert.equal(syncAgain.item?.publicSince, result.item?.publicSince);
  assert.equal(syncAgain.verifiedAt, now + 30 * minute);
  const newerPost = { ...photo, timestamp: new Date(now).toISOString() };
  assert.equal(makeSnapshot([reel, newerPost], selection).item?.id, photo.id);
});

test('confirmed-only skips unverified video and accepts owner-confirmed public time', () => {
  const legacyVideo = { ...reel, permalink: 'https://www.instagram.com/p/legacyVideo/' };
  const defaultSelection = { ...selection, reelVisibility: 'confirmed-only' };
  assert.equal(makeSnapshot([legacyVideo, photo], defaultSelection).item?.id, photo.id);
  const trial = { ...reel, timestamp: new Date(now - 2 * INSTAGRAM_ITEM_MAX_AGE_MS).toISOString() };
  const confirmations = readConfirmedReels(JSON.stringify({ [trial.id]: new Date(now - minute).toISOString() }));
  const { item } = makeSnapshot([trial, photo], { ...defaultSelection, confirmations });
  assert.equal(item?.kind, 'reel');
  assert.equal(item?.publicSince, now - minute);
});

test('invalid or expired entries are skipped and oversized covers are optional', () => {
  const future = { ...reel, timestamp: new Date(now + 1).toISOString() };
  const external = { ...photo, permalink: 'https://www.instagram.com.example.com/p/example/' };
  const old = { ...photo, timestamp: new Date(now - INSTAGRAM_ITEM_MAX_AGE_MS).toISOString() };
  assert.deepEqual(makeSnapshot([future, external, old], selection), { version: 1, verifiedAt: now, item: null });
  const cover = 'https://scontent.cdninstagram.com/' + 'x'.repeat(955);
  const raw = makeSnapshot([{ ...photo, media_url: cover }], selection);
  assert.equal(raw.item?.thumbnailUrl, cover);
  const compact = parseInstagramSnapshot(encodeSnapshot(raw));
  assert.equal(compact?.item?.thumbnailUrl, undefined);
  assert.equal(compact?.item?.permalink, 'https://www.instagram.com/p/publicPost/');
  assert.equal(getVisibleInstagramItem(compact, new Map(), now)?.id, photo.id);
});

test('Graph paging stays on the official origin and confirms a promoted trial outside the creation window', async () => {
  const urls = [];
  const data = [
    { user_id: '999', username: 'vedansh.app' },
    { data: [photo], paging: { next: 'https://example.test/outside', cursors: { after: 'safe-cursor' } } },
    { data: [] },
    { ...reel, username: 'vedansh.app' },
  ];
  const found = await readAccountMedia({
    fetcher: async (url, options) => {
      urls.push(url);
      assert.equal(options.headers.Authorization, 'Bearer fixture-token');
      assert.equal(url.origin, 'https://graph.instagram.com');
      assert.equal(url.searchParams.has('access_token'), false);
      return Response.json(data.shift());
    },
    accountId: '999', version: 'v26.0', token: 'fixture-token', now,
    confirmations: new Map([[reel.id, now - minute]]),
  });
  assert.equal(urls[2].searchParams.get('after'), 'safe-cursor');
  assert.equal(urls[3].pathname, '/v26.0/101');
  assert.deepEqual(found.map(item => item.id), ['100', '101']);
});

test('account mismatch or upstream error fails sync without a replacement snapshot', async () => {
  const options = { accountId: '999', version: 'v26.0', token: 'fixture-token', now, confirmations: new Map() };
  await assert.rejects(readAccountMedia({
    ...options, fetcher: async () => Response.json({ user_id: '999', username: 'other' }),
  }), /does not match/);
  await assert.rejects(readAccountMedia({
    ...options, fetcher: async () => new Response(null, { status: 429 }),
  }), MetaCooldown);
});

test('media paging and missing reel confirmations share a hard five-call budget', async () => {
  let requests = 0;
  const pending = new Map([['500', now - minute], ['501', now - minute], ['502', now - minute]]);
  await assert.rejects(readAccountMedia({
    fetcher: async url => {
      requests += 1;
      if (url.pathname.endsWith('/me')) return Response.json({ id: '999', username: 'vedansh.app' });
      if (url.pathname.endsWith('/media')) return Response.json({ data: [] });
      return Response.json({ error: { code: 100, error_subcode: 33 } }, { status: 400 });
    },
    accountId: '999', version: 'v26.0', token: 'fixture-token', now,
    confirmations: new Map([...pending, ['503', now - minute]]),
  }), /request budget/);
  assert.equal(requests, MAX_META_REQUESTS_PER_SYNC);
});

test('Meta pressure and retry instructions extend a persisted cooldown across runs', async () => {
  assert.equal(metaCooldownUntil(new Response(null, {
    headers: { 'x-business-use-case-usage': JSON.stringify({ '999': [{ call_count: 79 }] }) },
  }), null, now), undefined);

  const overBudget = new Response(null, {
    headers: {
      'x-business-use-case-usage': JSON.stringify({ '999': [{
        call_count: 88, estimated_time_to_regain_access: 90,
      }] }),
    },
  });
  assert.equal(metaCooldownUntil(overBudget, null, now), now + 90 * minute);
  const rejected = new Response(null, { status: 429, headers: { 'retry-after': '7200' } });
  assert.equal(metaCooldownUntil(rejected, null, now), now + 120 * minute);
  assert.equal(metaCooldownUntil(new Response(null, { status: 400 }), { error: { code: 613 } }, now), now + 60 * minute);

  let until = 0;
  let calls = 0;
  const store = { readNextMetaSync: () => until, writeNextMetaSync: next => { until = next; } };
  const sync = async () => { calls += 1; throw new MetaCooldown(now + 90 * minute); };
  assert.deepEqual(await syncWithMetaCooldown(store, sync, () => now), { nextSyncAt: now + 90 * minute });
  assert.deepEqual(await syncWithMetaCooldown(store, sync, () => now + 30 * minute), { nextSyncAt: now + 90 * minute });
  assert.equal(calls, 1);
});

test('reserves 25 minutes before calling Meta and does not call if the guard is unavailable', async () => {
  let until = 0;
  let calls = 0;
  const store = { readNextMetaSync: () => until, writeNextMetaSync: next => { until = next; } };
  const sync = async () => { calls += 1; return 'fresh'; };
  assert.deepEqual(await syncWithMetaCooldown(store, sync, () => now), { snapshot: 'fresh' });
  assert.deepEqual(await syncWithMetaCooldown(store, sync, () => now + minute), { nextSyncAt: now + 25 * minute });
  await assert.rejects(syncWithMetaCooldown({
    ...store, writeNextMetaSync: () => { throw new Error('guard unavailable'); },
  }, sync, () => now + 26 * minute), /guard unavailable/);
  assert.equal(calls, 1);
});

test('one operator key gates Meta calls and does not reset the cooldown or block manual clearing', async () => {
  let enabled;
  let calls = 0;
  let writes = 0;
  let reservedUntil = 0;
  const store = {
    get(key) {
      assert.equal(key, BANNER_ENABLED_KEY);
      return enabled;
    },
    readNextMetaSync: () => reservedUntil,
    writeNextMetaSync: until => { reservedUntil = until; },
    publish: () => { writes += 1; },
  };
  const env = { INSTAGRAM_ACCOUNT_ID: '999', INSTAGRAM_API_VERSION: 'v26.0', INSTAGRAM_ACCESS_TOKEN: 'fixture' };
  const fetcher = async url => {
    calls += 1;
    return Response.json(url.pathname.endsWith('/me') ? { id: '999', username: 'vedansh.app' } : { data: [] });
  };
  for (enabled of [undefined, 'false', 'TRUE', '1']) await runPublisher(store, env, fetcher);
  assert.deepEqual([calls, writes, reservedUntil], [0, 0, 0]);
  await runPublisher(store, { INSTAGRAM_SYNC_MODE: 'clear' }, fetcher);
  assert.deepEqual([calls, writes], [0, 1]);
  enabled = 'true';
  await runPublisher(store, env, fetcher);
  assert.deepEqual([calls, writes], [2, 2]);
  enabled = 'false';
  await runPublisher(store, env, fetcher);
  enabled = 'true';
  await runPublisher(store, env, fetcher);
  assert.deepEqual([calls, writes], [2, 2]);
});

test('CloudFront serves the contract, with separate absence and error responses', async () => {
  const source = readFileSync(new URL('./cloudfront-function.js', import.meta.url), 'utf8')
    .replace("import cf from 'cloudfront';", '');
  const snapshot = encodeSnapshot(makeSnapshot([reel], selection));
  let enabled;
  let available = true;
  let snapshotReads = 0;
  let calendar;
  let fail = false;
  const handler = vm.runInNewContext(source + '\nhandler', {
    Date: { now: () => now },
    cf: { kvs: () => ({
      exists: async key => {
        if (fail) throw new Error('read unavailable');
        if (key === 'home-social-holdouts-v1') return calendar !== undefined;
        if (key === BANNER_ENABLED_KEY) return enabled !== undefined;
        assert.equal(key, INSTAGRAM_FEED_KEY);
        snapshotReads += 1;
        return available;
      },
      get: async key => {
        if (key === 'home-social-holdouts-v1') return calendar;
        if (key === BANNER_ENABLED_KEY) return enabled;
        assert.equal(key, INSTAGRAM_FEED_KEY);
        return snapshot;
      },
    }) },
  });
  const call = method => handler({ request: { method, uri: INSTAGRAM_FEED_PATH } });
  for (enabled of [undefined, 'false', 'TRUE', '1']) {
    for (const method of ['GET', 'HEAD']) {
      const hidden = await call(method);
      assert.equal(hidden.statusCode, 204);
      assert.equal(hidden.body, undefined);
      assert.equal(hidden.headers['cache-control'].value, 'no-store');
    }
  }
  assert.equal(snapshotReads, 0);
  enabled = 'true';
  const get = await call('GET');
  assert.equal(get.headers['cache-control'].value, 'no-store');
  assert.equal(get.statusCode, 200);
  assert.equal(parseInstagramSnapshot(get.body.data)?.item?.id, reel.id);
  assert.equal((await call('HEAD')).body, undefined);
  assert.equal((await call('DELETE')).statusCode, 405);
  enabled = 'false';
  assert.equal((await call('GET')).statusCode, 204);
  enabled = 'true';
  assert.equal((await call('GET')).statusCode, 200);
  const epoch = now / 1000;
  calendar = epoch + '-' + (epoch + 3600);
  assert.equal((await call('GET')).statusCode, 204);
  assert.equal((await call('HEAD')).statusCode, 204);
  calendar = (epoch - 3600) + '-' + epoch;
  assert.equal((await call('GET')).statusCode, 200);
  enabled = 'false';
  assert.equal((await call('GET')).statusCode, 204);
  enabled = 'true';
  calendar = 'invalid';
  assert.equal((await call('GET')).statusCode, 204);
  calendar = undefined;
  available = false;
  assert.equal((await call('GET')).statusCode, 204);
  fail = true;
  assert.equal((await call('GET')).statusCode, 503);
  const other = { uri: '/other', method: 'GET' };
  assert.equal(await handler({ request: other }), other);
});
