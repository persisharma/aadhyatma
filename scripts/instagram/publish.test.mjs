import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  getVisibleInstagramItem, INSTAGRAM_FEED_KEY, INSTAGRAM_ITEM_MAX_AGE_MS,
  parseInstagramSnapshot,
} from '../../mobile/src/social/instagramFeedContract.ts';
import {
  BANNER_ENABLED_KEY, captionTitle, createCloudflareStore, encodeSnapshot, makeSnapshot, readAccountMedia,
  readConfirmedReels, runPublisher,
} from './publish.mjs';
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
  is_shared_to_feed: true,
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

test('verified-account-media shows a profile reel and keeps a trial reel out until it is shared or confirmed', () => {
  const trial = { ...reel, id: '102', timestamp: new Date(now - minute).toISOString(), is_shared_to_feed: false };
  const unmarked = { ...trial, id: '103', is_shared_to_feed: undefined };
  assert.equal(makeSnapshot([trial, unmarked, reel, photo], selection).item?.id, reel.id);
  assert.equal(makeSnapshot([trial, unmarked], selection).item, null);
  assert.equal(makeSnapshot([{ ...trial, is_shared_to_feed: true }, reel], selection).item?.id, trial.id);
  const confirmations = new Map([[trial.id, now - minute]]);
  assert.equal(makeSnapshot([trial, reel], { ...selection, confirmations }).item?.id, trial.id);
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

test('a topic title comes from the caption hook, not the keyword, date or app line', () => {
  const titles = [
    ['Urmila Ka Tyag | लक्ष्मण 14 साल क्यों नहीं सोए? उर्मिला का त्याग 🙏 उर्मिला की कथा (लोक-कथा)\nवाल्मीकि रामायण में…',
      'लक्ष्मण 14 साल क्यों नहीं सोए?'],
    ['Kharmas Ki Katha 2026 | 16 दिसंबर से 14 जनवरी तक 🙏 लोककथा: सूर्यदेव का रथ एक महीने तक गधों ने क्यों खींचा?',
      'लोककथा: सूर्यदेव का रथ एक महीने तक गधों ने क्यों खींचा?'],
    ['Kharmas 2026 Kab Se Kab Tak? | 16 दिसंबर से 14 जनवरी तक 🙏 खरमास में क्या करें, क्या न करें?',
      'खरमास में क्या करें, क्या न करें?'],
    ['📲 पूरी कथा Vedansh ऐप में मुफ़्त। लिंक बायो में 🙏\nSita Gauri Pujan | 14 दिसंबर 🙏 सीता जी का गौरी पूजन। जनकपुर की वाटिका',
      'सीता जी का गौरी पूजन'],
    ['Skanda Shashti | 15 दिसंबर 🔱 तारकासुर ने सेनापति को गेंद दी?! कार्तिकेय की कथा', 'तारकासुर ने सेनापति को गेंद दी?'],
    ['भगवद् गीता · श्लोक 16.18\n“अहङ्कारं बलं दर्पं…”', 'भगवद् गीता · श्लोक 16.18'],
    ['Why did Lakshmana stay awake? 🙏 A folk story', 'Why did Lakshmana stay awake?'],
    ['Ekadashi | 15 दिसंबर', '15 दिसंबर'],
  ];
  for (const [caption, title] of titles) assert.equal(captionTitle(caption), title);
  for (const caption of [undefined, 7, '', ' \n ', '📲 vedansh.app/get', '🙏🙏']) assert.equal(captionTitle(caption), undefined);
  const long = captionTitle(`Katha | ${'राम कथा '.repeat(30)}`);
  assert.ok(long.length <= 80 && long.endsWith('…') && !long.includes('  '));
});

test('the snapshot carries the title, and a long one gives way before the cover', () => {
  const caption = 'Urmila Ka Tyag | लक्ष्मण 14 साल क्यों नहीं सोए? 🙏';
  const raw = makeSnapshot([{ ...reel, caption }], selection);
  assert.equal(raw.item?.title, 'लक्ष्मण 14 साल क्यों नहीं सोए?');
  assert.equal(parseInstagramSnapshot(encodeSnapshot(raw))?.item?.title, raw.item.title);
  assert.equal(makeSnapshot([reel], selection).item?.title, undefined);

  const base = Buffer.byteLength(encodeSnapshot(makeSnapshot([reel], selection)));
  const cover = reel.thumbnail_url + '?' + 'x'.repeat(1024 - base - 120);
  const title = 'सात दिन का बालक देवताओं का सेनापति कैसे बना और तारकासुर का वध किसने किया?';
  const tight = makeSnapshot([{ ...reel, thumbnail_url: cover, caption: `Skanda | ${title}` }], selection);
  assert.equal(tight.item?.title, title);
  const encoded = encodeSnapshot(tight);
  assert.ok(Buffer.byteLength(encoded) <= 1024);
  const fitted = parseInstagramSnapshot(encoded)?.item;
  assert.equal(fitted?.thumbnailUrl, cover);
  assert.match(fitted?.title, /^सात दिन का बालक .+…$/);
  assert.ok(title.startsWith(fitted.title.slice(0, -1)));

  const full = reel.thumbnail_url + '?' + 'x'.repeat(1024 - base - 30);
  const noRoom = parseInstagramSnapshot(encodeSnapshot(
    makeSnapshot([{ ...reel, thumbnail_url: full, caption: `Skanda | ${title}` }], selection)))?.item;
  assert.equal(noRoom?.thumbnailUrl, full);
  assert.equal(noRoom?.title, undefined);
});

test('an unsafe title in a stored snapshot is ignored without hiding the item', () => {
  const snapshot = (title) => JSON.stringify({
    version: 1, verifiedAt: now,
    item: { id: '101', kind: 'reel', permalink: 'https://www.instagram.com/reel/publicReel/', publicSince: now - minute, title },
  });
  assert.equal(parseInstagramSnapshot(snapshot('उर्मिला का त्याग'))?.item?.title, 'उर्मिला का त्याग');
  for (const bad of ['', '   ', 'line\nbreak', 'x'.repeat(81), 42, null]) {
    const item = parseInstagramSnapshot(snapshot(bad))?.item;
    assert.equal(item?.id, '101');
    assert.equal(item?.title, undefined);
  }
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
  assert.match(urls[1].searchParams.get('fields'), /(?:^|,)caption(?:,|$)/);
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
  assert.deepEqual(await syncWithMetaCooldown(store, sync, () => now), { nextSyncAt: now + 90 * minute, rateLimited: true });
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

test('Cloudflare KV store reads, writes and reports failures without leaking the token', async () => {
  const account = 'a'.repeat(32);
  const namespace = 'b'.repeat(32);
  const values = new Map();
  let status;
  const fetcher = async (url, options) => {
    assert.equal(options.headers.Authorization, 'Bearer kv-fixture-token');
    assert.equal(options.redirect, 'error');
    const prefix = `https://api.cloudflare.com/client/v4/accounts/${account}/storage/kv/namespaces/${namespace}/values/`;
    assert.ok(url.startsWith(prefix));
    const key = decodeURIComponent(url.slice(prefix.length));
    if (status) return new Response(null, { status });
    if (options.method === 'PUT') {
      assert.equal(options.headers['Content-Type'], 'text/plain');
      values.set(key, options.body);
      return Response.json({ success: true });
    }
    return values.has(key) ? new Response(values.get(key)) : Response.json({ success: false }, { status: 404 });
  };
  const store = createCloudflareStore({ accountId: account, namespaceId: namespace, token: 'kv-fixture-token', fetcher });
  assert.equal(await store.get(BANNER_ENABLED_KEY), undefined);
  assert.equal(await store.readNextMetaSync(), 0);
  await store.writeNextMetaSync(now + minute);
  assert.equal(await store.readNextMetaSync(), now + minute);
  await store.publish(makeSnapshot([photo], selection));
  assert.equal(parseInstagramSnapshot(values.get(INSTAGRAM_FEED_KEY))?.item?.id, photo.id);
  assert.equal(await store.readToken(), undefined);
  await store.writeToken('v1.sealed.value');
  assert.equal(await store.readToken(), 'v1.sealed.value');
  assert.equal(values.get('instagram-token-v1'), 'v1.sealed.value');
  values.set('instagram-meta-next-sync-v1', 'soon');
  await assert.rejects(store.readNextMetaSync(), /rate state is invalid/);

  status = 403;
  for (const failed of [store.get(BANNER_ENABLED_KEY), store.publish(makeSnapshot([], selection))]) {
    await assert.rejects(failed, error => /HTTP 403/.test(error.message) && !error.message.includes('kv-fixture-token'));
  }
  const offline = createCloudflareStore({
    accountId: account, namespaceId: namespace, token: 'kv-fixture-token',
    fetcher: async () => { throw new Error('kv-fixture-token in a network error'); },
  });
  await assert.rejects(offline.get(BANNER_ENABLED_KEY), error => error.message === 'Cloudflare KV request failed');
  for (const invalid of [{}, { accountId: account, namespaceId: 'short', token: 't' }, { accountId: account, namespaceId: namespace }]) {
    assert.throws(() => createCloudflareStore(invalid), /Cloudflare account ID/);
  }
});

test('the publisher awaits an asynchronous store before deciding to call Meta', async () => {
  let calls = 0;
  let published = 0;
  const later = value => new Promise(resolve => setImmediate(() => resolve(value)));
  const store = {
    get: () => later('false'),
    readNextMetaSync: () => later(0),
    writeNextMetaSync: () => later(),
    publish: () => later().then(() => { published += 1; }),
  };
  const env = { INSTAGRAM_ACCOUNT_ID: '999', INSTAGRAM_API_VERSION: 'v26.0', INSTAGRAM_ACCESS_TOKEN: 'fixture' };
  const fetcher = async url => {
    calls += 1;
    return Response.json(url.pathname.endsWith('/me') ? { id: '999', username: 'vedansh.app' } : { data: [] });
  };
  await runPublisher(store, env, fetcher);
  assert.deepEqual([calls, published], [0, 0]);
  store.get = () => later('true');
  await runPublisher(store, env, fetcher);
  assert.deepEqual([calls, published], [2, 1]);
});
