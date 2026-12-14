import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { test } from 'node:test';
import { runPublisher } from './publish.mjs';
import { TOKEN_REFRESH_MS, openToken, resolveInstagramToken, sealToken } from './tokenStore.mjs';

const key = randomBytes(32).toString('base64');
const now = Date.parse('2026-12-14T06:00:00Z');
const day = 24 * 60 * 60 * 1000;

function fakeStore() {
  const state = { saved: undefined, writes: 0 };
  state.store = {
    readToken: async () => state.saved,
    writeToken: async value => { state.saved = value; state.writes += 1; },
  };
  return state;
}

// Meta's renewal endpoint: answers with the next token in the list.
function renewals(...tokens) {
  const calls = [];
  const fetcher = async (url, options) => {
    calls.push(url);
    assert.equal(url.origin + url.pathname, 'https://graph.instagram.com/refresh_access_token');
    assert.equal(url.searchParams.get('grant_type'), 'ig_refresh_token');
    assert.equal(options.redirect, 'error');
    const next = tokens.shift();
    if (next instanceof Error) throw next;
    return typeof next === 'number' ? new Response(null, { status: next }) : Response.json(next);
  };
  return { calls, fetcher };
}

test('a stored token is unreadable without the key and rejects tampering', () => {
  const record = { token: 'secret-token-value', refreshedAt: now, seed: 'abc' };
  const sealed = sealToken(record, key);
  assert.match(sealed, /^v1\.[\w-]+\.[\w-]+$/);
  assert.ok(!sealed.includes('secret-token-value'));
  assert.notEqual(sealed, sealToken(record, key));
  assert.deepEqual(openToken(sealed, key), record);
  assert.equal(openToken(sealed, randomBytes(32).toString('base64')), undefined);
  assert.equal(openToken(sealed.slice(0, -2) + (sealed.endsWith('AA') ? 'BB' : 'AA'), key), undefined);
  for (const junk of [undefined, '', 'v1.only', 'v2.a.b', sealToken({ token: '', refreshedAt: now, seed: 'abc' }, key)]) {
    assert.equal(openToken(junk, key), undefined);
  }
  assert.throws(() => sealToken(record, 'too-short'), /32 random bytes/);
  assert.throws(() => openToken(sealed, 'too-short'), /32 random bytes/);
});

test('without a key the GitHub secret is used as is and nothing is renewed or stored', async () => {
  const state = fakeStore();
  const { calls, fetcher } = renewals();
  const env = { INSTAGRAM_ACCESS_TOKEN: 'seed-token' };
  assert.equal(await resolveInstagramToken({ store: state.store, env, fetcher, now }), 'seed-token');
  assert.equal(await resolveInstagramToken({ store: state.store, env: { INSTAGRAM_TOKEN_KEY: key }, fetcher, now }), undefined);
  assert.deepEqual([calls.length, state.writes], [0, 0]);
});

test('the first run renews the secret, later runs reuse the stored token for a week', async () => {
  const state = fakeStore();
  const { calls, fetcher } = renewals({ access_token: 'token-2', expires_in: 5184000 }, { access_token: 'token-3' });
  const env = { INSTAGRAM_ACCESS_TOKEN: 'seed-token', INSTAGRAM_TOKEN_KEY: key };
  const resolve = at => resolveInstagramToken({ store: state.store, env, fetcher, now: at });

  assert.equal(await resolve(now), 'token-2');
  assert.equal(calls[0].searchParams.get('access_token'), 'seed-token');
  assert.ok(!state.saved.includes('token-2') && !state.saved.includes('seed-token'));
  assert.equal(openToken(state.saved, key).refreshedAt, now);

  assert.equal(await resolve(now + TOKEN_REFRESH_MS - 1), 'token-2');
  assert.deepEqual([calls.length, state.writes], [1, 1]);

  assert.equal(await resolve(now + TOKEN_REFRESH_MS), 'token-3');
  assert.equal(calls[1].searchParams.get('access_token'), 'token-2');
  assert.deepEqual([calls.length, state.writes], [2, 2]);
});

test('a failed renewal keeps the current token and tries again on the next run', async () => {
  const state = fakeStore();
  const { calls, fetcher } = renewals(400, new Error('offline'), {}, { access_token: 42 }, { access_token: 'token-2' });
  const env = { INSTAGRAM_ACCESS_TOKEN: 'seed-token', INSTAGRAM_TOKEN_KEY: key };
  for (let run = 0; run < 4; run += 1) {
    assert.equal(await resolveInstagramToken({ store: state.store, env, fetcher, now: now + run }), 'seed-token');
  }
  assert.deepEqual([calls.length, state.writes], [4, 0]);
  assert.equal(await resolveInstagramToken({ store: state.store, env, fetcher, now: now + 5 }), 'token-2');
  assert.equal(state.writes, 1);
});

test('a replaced GitHub secret or an unreadable record starts again from the secret', async () => {
  const state = fakeStore();
  const { calls, fetcher } = renewals({ access_token: 'token-2' }, { access_token: 'token-b2' }, { access_token: 'token-b3' });
  const env = { INSTAGRAM_ACCESS_TOKEN: 'seed-token', INSTAGRAM_TOKEN_KEY: key };
  assert.equal(await resolveInstagramToken({ store: state.store, env, fetcher, now }), 'token-2');

  const replaced = { ...env, INSTAGRAM_ACCESS_TOKEN: 'seed-token-b' };
  assert.equal(await resolveInstagramToken({ store: state.store, env: replaced, fetcher, now: now + day }), 'token-b2');
  assert.equal(calls[1].searchParams.get('access_token'), 'seed-token-b');

  const newKey = { ...replaced, INSTAGRAM_TOKEN_KEY: randomBytes(32).toString('base64') };
  assert.equal(await resolveInstagramToken({ store: state.store, env: newKey, fetcher, now: now + 2 * day }), 'token-b3');
  assert.equal(calls[2].searchParams.get('access_token'), 'seed-token-b');
  await assert.rejects(resolveInstagramToken({
    store: state.store, env: { ...env, INSTAGRAM_TOKEN_KEY: 'bad' }, fetcher, now,
  }), /32 random bytes/);
});

test('the publisher reads media with the renewed token', async () => {
  const state = fakeStore();
  const seen = [];
  let published = 0;
  const store = {
    ...state.store,
    get: async () => 'true',
    readNextMetaSync: async () => 0,
    writeNextMetaSync: async () => {},
    publish: async () => { published += 1; },
  };
  const fetcher = async (url, options) => {
    if (url.pathname === '/refresh_access_token') return Response.json({ access_token: 'token-2' });
    seen.push(options.headers.Authorization);
    assert.equal(url.searchParams.has('access_token'), false);
    return Response.json(url.pathname.endsWith('/me') ? { id: '999', username: 'vedansh.app' } : { data: [] });
  };
  await runPublisher(store, {
    INSTAGRAM_ACCOUNT_ID: '999', INSTAGRAM_API_VERSION: 'v26.0',
    INSTAGRAM_ACCESS_TOKEN: 'seed-token', INSTAGRAM_TOKEN_KEY: key,
  }, fetcher);
  assert.deepEqual(seen, ['Bearer token-2', 'Bearer token-2']);
  assert.deepEqual([published, state.writes], [1, 1]);
});
