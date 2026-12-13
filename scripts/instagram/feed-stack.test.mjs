import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import { INSTAGRAM_FEED_KEY, INSTAGRAM_FEED_PATH, INSTAGRAM_FEED_MAX_AGE_MS } from '../../mobile/src/social/instagramFeedContract.ts';
import { checkFeed } from './check-feed.mjs';
import { BANNER_ENABLED_KEY } from './publish.mjs';

const stack = readFileSync(new URL('./feed-stack.yaml', import.meta.url), 'utf8');
const source = stack.split('      FunctionCode: |\n')[1].split('\n  Distribution:')[0]
  .replace(/^        /gm, '');
const url = 'https://test.cloudfront.net' + INSTAGRAM_FEED_PATH;

test('uploaded function follows the shared reader and denies all other paths', async () => {
  const reader = readFileSync(new URL('./cloudfront-function.js', import.meta.url), 'utf8');
  assert.equal(source, reader.trimEnd().replace('return request;', 'return { statusCode: 404 };'));
  assert.ok(Buffer.byteLength(source) < 10240);
  assert.ok(stack.includes('https://${Distribution.DomainName}' + INSTAGRAM_FEED_PATH));
  assert.doesNotMatch(stack, /INSTAGRAM_ACCESS_TOKEN|secrets\.|Action: ['"]?\*/);
});

test('stack responds hidden → empty → visible → hidden and rejects stale data', async () => {
  const keys = new Map();
  const handler = vm.runInNewContext(source.replace("import cf from 'cloudfront';", '') + '\nhandler', {
    cf: { kvs: () => ({ exists: key => keys.has(key), get: key => keys.get(key) }) },
  });
  assert.equal((await handler({ request: { method: 'GET', uri: '/' } })).statusCode, 404);
  const fetcher = async (input, { method, redirect }) => {
    assert.equal(redirect, 'error');
    const result = await handler({ request: { method, uri: new URL(input).pathname } });
    if (method === 'HEAD') assert.equal(result.body, undefined);
    return new Response(result.body?.data, {
      status: result.statusCode,
      headers: Object.fromEntries(Object.entries(result.headers).map(([key, value]) => [key, value.value])),
    });
  };
  const now = Date.now();
  const snapshot = { version: 1, verifiedAt: now, item: null };
  const save = () => keys.set(INSTAGRAM_FEED_KEY, JSON.stringify(snapshot));
  save();
  await checkFeed(url, 'hidden', fetcher);
  keys.set(BANNER_ENABLED_KEY, 'true');
  await checkFeed(url, 'empty', fetcher);
  await assert.rejects(checkFeed(url, 'visible', fetcher), /No item/);
  snapshot.item = { id: '42', kind: 'reel', publicSince: now, permalink: 'https://www.instagram.com/reel/Test/' };
  save();
  await checkFeed(url, 'visible', fetcher);
  snapshot.verifiedAt = snapshot.item.publicSince = now - INSTAGRAM_FEED_MAX_AGE_MS;
  save();
  await assert.rejects(checkFeed(url, 'visible', fetcher), /No item/);
  keys.set(BANNER_ENABLED_KEY, 'false');
  await checkFeed(url, 'hidden', fetcher);
});

test('probe rejects wrong paths, credentials, cacheable responses and service errors', async () => {
  const fail = () => assert.fail('unexpected request');
  for (const input of [url + '?token=abc', url.replace('test.', 'user@test.'), url.replace('https:', 'http:')]) {
    await assert.rejects(checkFeed(input, 'visible', fail), /Usage/);
  }
  await assert.rejects(checkFeed(url, 'hidden', () => new Response(null, { status: 204 })), /no-store/);
  await assert.rejects(checkFeed(url, 'visible', () => new Response(null, { status: 503 })), /503/);
});
