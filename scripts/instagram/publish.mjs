import { pathToFileURL } from 'node:url';
import { MAX_META_REQUESTS_PER_SYNC, MetaCooldown, metaCooldownUntil, syncWithMetaCooldown } from './metaRateLimit.mjs';
import { resolveInstagramToken } from './tokenStore.mjs';
import {
  GALLERY_PAGE_SIZE,
  INSTAGRAM_FEED_KEY,
  INSTAGRAM_FEED_MAX_BYTES,
  INSTAGRAM_ITEM_MAX_AGE_MS,
  INSTAGRAM_TITLE_MAX_CHARS,
  isInstagramId,
  isInstagramPermalink,
  isInstagramThumbnail,
  isInstagramTitle,
} from '../../mobile/src/social/instagramFeedContract.ts';

const ACCOUNT_HANDLE = 'vedansh.app';
const GRAPH = 'https://graph.instagram.com';
const MEDIA_FIELDS = 'id,media_type,permalink,media_url,thumbnail_url,timestamp,username,is_shared_to_feed,caption';
const MAX_MEDIA_PAGES = 3;
const MAX_CONFIRMED_REELS = 20;
const PAGE_SIZE = 50;
export const GALLERY_KEY = 'instagram-gallery-v2:';
export const BANNER_ENABLED_KEY = 'home-social-banner-enabled';
const RATE_KEY = 'instagram-meta-next-sync-v1';
const TOKEN_KEY = 'instagram-token-v1';

function canonicalPermalink(raw) {
  if (typeof raw !== 'string') return undefined;
  const match = /^https:\/\/(?:www\.)?instagram\.com\/(p|reel)\/([\w-]{1,64})\/?(?:\?[^#]*)?$/i.exec(raw);
  if (!match) return undefined;
  const url = `https://www.instagram.com/${match[1].toLowerCase()}/${match[2]}/`;
  if (isInstagramPermalink(url)) return url;
}

export function readConfirmedReels(value) {
  const confirmations = new Map();
  if (!value) return confirmations;
  let parsed;
  try {
    parsed = JSON.parse(value);
  } catch {
    throw new Error('INSTAGRAM_PUBLIC_REELS must contain valid JSON');
  }
  if (!parsed || Array.isArray(parsed) || typeof parsed !== 'object' ||
      Object.keys(parsed).length > MAX_CONFIRMED_REELS) {
    throw new Error('INSTAGRAM_PUBLIC_REELS must map at most 20 media IDs to times');
  }
  for (const [id, timestamp] of Object.entries(parsed)) {
    const ms = typeof timestamp === 'string' && timestamp.endsWith('Z') ? Date.parse(timestamp) : NaN;
    if (!isInstagramId(id) || !Number.isSafeInteger(ms) || ms <= 0) {
      throw new Error('INSTAGRAM_PUBLIC_REELS entries require numeric media IDs and UTC ISO times');
    }
    confirmations.set(id, ms);
  }
  return confirmations;
}

const PICTOGRAPHS = /[\p{Extended_Pictographic}\u{FE0F}\u{200D}]+/u;
const shorten = (words) => `${words.join(' ').replace(/[\s,:;·|-]+$/u, '')}…`;

// Captions open with "Search keyword | date <emoji> hook <emoji> series", sometimes
// under a line about the app. The card wants the hook: the first question in the
// caption's own script, else its first statement that is not a date.
export function captionTitle(caption) {
  if (typeof caption !== 'string') return undefined;
  const line = caption.split(/\r?\n/).map(text => text.trim())
    .find(text => text && !/^📲|vedansh\.app|लिंक बायो/iu.test(text));
  const parts = (line ?? '').split(/\s*\|\s*/u).flatMap(part => part.split(PICTOGRAPHS))
    .map(part => part.replace(/\s+/gu, ' ').trim()).filter(Boolean);
  if (!parts.length) return undefined;
  const native = parts.filter(part => /\p{Script=Devanagari}/u.test(part));
  const pool = native.length ? native : parts;
  const question = pool.map(part => /^[^?]+\?/u.exec(part)?.[0]).find(Boolean);
  const statement = (pool.find(part => !/^\d/u.test(part)) ?? pool[0]).split(/\s*[।!]/u)[0];
  let title = question ?? statement;
  if (title.length > INSTAGRAM_TITLE_MAX_CHARS) {
    const words = title.slice(0, INSTAGRAM_TITLE_MAX_CHARS).split(' ');
    title = shorten(words.slice(0, -1));
  }
  return isInstagramTitle(title) ? title : undefined;
}

export function makeSnapshot(media, { now, confirmations, reelVisibility, archive = false }) {
  let item = null;
  for (const record of media) {
    const { id, media_type, media_url, thumbnail_url, timestamp, is_shared_to_feed } = record ?? {};
    const permalink = canonicalPermalink(record?.permalink);
    if (!isInstagramId(id) || !permalink) continue;
    // A video with a post-style permalink is conservatively treated as a reel.
    // Some media surfaces have used /p/ links for reels.
    const isReel = permalink.startsWith('https://www.instagram.com/reel/') || media_type === 'VIDEO';
    if (!isReel && media_type !== 'IMAGE' && media_type !== 'CAROUSEL_ALBUM') continue;
    const confirmedAt = confirmations.get(id);
    // A trial reel is listed with the account's media but is not shared to the
    // profile. Without an owner confirmation, only a profile reel is public.
    if (isReel && confirmedAt === undefined &&
        (reelVisibility !== 'verified-account-media' || is_shared_to_feed !== true)) continue;
    const mediaTimestamp = typeof timestamp === 'string' ? Date.parse(timestamp) : NaN;
    const publicSince = isReel && confirmedAt !== undefined ? confirmedAt : mediaTimestamp;
    if (!Number.isSafeInteger(publicSince) || publicSince > now || (!archive && now - publicSince >= INSTAGRAM_ITEM_MAX_AGE_MS)) continue;
    if (item && (item.publicSince > publicSince || (item.publicSince === publicSince && item.id >= id))) continue;
    const thumbnail = isReel ? thumbnail_url : media_url;
    const title = captionTitle(record.caption);
    item = {
      id, kind: isReel ? 'reel' : 'post', permalink, publicSince,
      ...(isInstagramThumbnail(thumbnail) ? { thumbnailUrl: thumbnail } : {}),
      ...(title ? { title } : {}),
    };
  }
  return { version: 1, verifiedAt: now, item };
}

// Released apps reject a feed over the limit. A long title is cut at a word to
// fit beside the cover, then dropped. The cover goes last.
export function encodeSnapshot(snapshot) {
  const fits = value => Buffer.byteLength(value) <= INSTAGRAM_FEED_MAX_BYTES;
  const encode = item => JSON.stringify({ ...snapshot, item });
  const value = JSON.stringify(snapshot);
  if (fits(value)) return value;
  const { title, ...item } = snapshot.item;
  for (let words = (title ?? '').split(' ').slice(0, -1); words.length >= 3; words = words.slice(0, -1)) {
    const shorter = encode({ ...item, title: shorten(words) });
    if (fits(shorter)) return shorter;
  }
  if (fits(encode(item))) return encode(item);
  const { thumbnailUrl: _unused, ...compact } = item;
  if (!fits(encode(compact))) throw new Error('Snapshot exceeds the feed value limit');
  return encode(compact);
}

async function queryGraph({ fetcher, version, token, requestBudget }, path, params, { allowRemoved = false } = {}) {
  if (requestBudget.left === 0) throw new Error('Instagram sync exceeded its request budget');
  requestBudget.left -= 1;
  const url = new URL(`/${version}/${path}`, GRAPH);
  url.search = new URLSearchParams(params);
  let response;
  try {
    response = await fetcher(url, {
      headers: { Authorization: `Bearer ${token}` },
      redirect: 'error',
      signal: AbortSignal.timeout(12000),
    });
  } catch {
    throw new Error('Instagram API request failed');
  }
  const cooldown = metaCooldownUntil(response);
  if (cooldown !== undefined) throw new MetaCooldown(cooldown);
  if (!response.ok) {
    const failure = await response.json().catch(() => null);
    const rateError = metaCooldownUntil(response, failure);
    if (rateError !== undefined) throw new MetaCooldown(rateError);
    if (allowRemoved && response.status === 400) {
      if (failure?.error?.code === 100 && failure.error.error_subcode === 33) return undefined;
    }
    throw new Error(`Instagram API returned HTTP ${response.status}`);
  }
  return response.json().catch(() => { throw new Error('Instagram API returned invalid JSON'); });
}

export async function readAccountMedia({
  fetcher = fetch, accountId, token, version, now, confirmations, reelVisibility = 'confirmed-only', gallery,
}) {
  if (!isInstagramId(accountId) || !/^v\d{1,3}\.0$/.test(version) || !token) {
    throw new Error('Set a valid Instagram API version, account ID, and access token');
  }
  const connection = { fetcher, version, token, requestBudget: { left: MAX_META_REQUESTS_PER_SYNC } };
  const account = await queryGraph(connection, 'me', { fields: 'user_id,username' });
  if ((account?.username ?? '').toLowerCase() !== ACCOUNT_HANDLE ||
      ![account?.id, account?.user_id].some(id => String(id) === accountId)) {
    throw new Error('The connected Instagram account does not match @vedansh.app');
  }

  const records = new Map();
  const since = String(Math.floor((now - INSTAGRAM_ITEM_MAX_AGE_MS) / 1000));
  let after;
  for (let page = 1; page <= MAX_MEDIA_PAGES; page += 1) {
    const result = await queryGraph(connection, `${accountId}/media`, {
      fields: MEDIA_FIELDS, ...(gallery ? { limit: '100' } : { since, limit: String(PAGE_SIZE) }), ...(after ? { after } : {}),
    });
    if (!Array.isArray(result?.data)) throw new Error('Instagram media response is missing its data array');
    for (const media of result.data) {
      if (isInstagramId(media?.id)) records.set(media.id, media);
    }
    if (!result.paging?.next) break;
    if (gallery && page === MAX_MEDIA_PAGES) {
      gallery.truncated = true;
      break;
    }
    const cursor = result.paging.cursors?.after;
    if (page === MAX_MEDIA_PAGES || typeof cursor !== 'string' || !cursor || cursor === after) {
      throw new Error('Instagram media pagination did not finish within the sync limit');
    }
    after = cursor;
  }

  // A trial can be made public more than 48h after its original creation.
  // Fetch explicitly confirmed recent IDs outside the account's creation window.
  const knownTime = makeSnapshot(records.values(), { now, confirmations, reelVisibility }).item?.publicSince ?? 0;
  const latestConfirmations = [...confirmations].sort((a, b) => b[1] - a[1] || b[0].localeCompare(a[0]));
  for (const [id, publicSince] of latestConfirmations) {
    if (publicSince < knownTime) break;
    if (records.has(id) || publicSince > now || now - publicSince >= INSTAGRAM_ITEM_MAX_AGE_MS) continue;
    const media = await queryGraph(connection, id, { fields: MEDIA_FIELDS }, { allowRemoved: true });
    if (media?.id === id && media.username?.toLowerCase() === ACCOUNT_HANDLE &&
        makeSnapshot([media], { now, confirmations, reelVisibility }).item?.kind === 'reel') {
      records.set(id, media);
      break;
    }
  }
  return [...records.values()];
}

// The publisher's view of the feed namespace, over any `get` (undefined when
// the key is absent) and `put`. Runs are serialized, so the last write wins.
export function createFeedStore({ get, put }) {
  return {
    get,
    async readNextMetaSync() {
      const raw = await get(RATE_KEY);
      if (raw === undefined) return 0;
      const value = Number(raw);
      if (!Number.isSafeInteger(value) || value <= 0 || value > 8_640_000_000_000_000) {
        throw new Error('Cloudflare Meta rate state is invalid');
      }
      return value;
    },
    writeNextMetaSync: until => put(RATE_KEY, String(until)),
    readToken: () => get(TOKEN_KEY),
    writeToken: sealed => put(TOKEN_KEY, sealed),
    async publish({ gallery, ...snapshot }) {
      // Write children first. A generation mismatch forces a retry, never mixed pages.
      if (gallery) {
        const { items, truncated } = gallery;
        for (let page = Math.ceil(items.length / GALLERY_PAGE_SIZE) - 1; page >= 0; page--) {
          const start = page * GALLERY_PAGE_SIZE;
          await put(GALLERY_KEY + page, JSON.stringify({
            version: 2, verifiedAt: snapshot.verifiedAt, page, truncated,
            items: items.slice(start, start + GALLERY_PAGE_SIZE),
            more: start + GALLERY_PAGE_SIZE < items.length,
          }));
        }
      }
      await put(INSTAGRAM_FEED_KEY, encodeSnapshot(snapshot));
    },
  };
}

// Cloudflare KV through its REST API, for manual runs from GitHub Actions.
export function createCloudflareStore({ accountId, namespaceId, token, fetcher = fetch }) {
  if (!/^[0-9a-f]{32}$/.test(accountId ?? '') || !/^[0-9a-f]{32}$/.test(namespaceId ?? '') || !token) {
    throw new Error('Set the Cloudflare account ID, KV namespace ID and API token');
  }
  const values = `https://api.cloudflare.com/client/v4/accounts/${accountId}/storage/kv/namespaces/${namespaceId}/values/`;
  const call = async (key, init = {}) => {
    try {
      return await fetcher(values + encodeURIComponent(key), {
        ...init,
        headers: { Authorization: `Bearer ${token}`, ...init.headers },
        redirect: 'error',
        signal: AbortSignal.timeout(20000),
      });
    } catch {
      throw new Error('Cloudflare KV request failed');
    }
  };

  const get = async key => {
    const response = await call(key);
    if (response.status === 404) return undefined;
    if (!response.ok) throw new Error(`Cloudflare KV read returned HTTP ${response.status}`);
    return response.text();
  };

  const put = async (key, value) => {
    const response = await call(key, { method: 'PUT', headers: { 'Content-Type': 'text/plain' }, body: value });
    if (!response.ok) throw new Error(`Cloudflare KV write returned HTTP ${response.status}`);
  };

  return createFeedStore({ get, put });
}

async function syncFeed(store, env, fetcher, now) {
  const confirmations = readConfirmedReels(env.INSTAGRAM_PUBLIC_REELS);
  const reelVisibility = env.INSTAGRAM_REEL_VISIBILITY || 'confirmed-only';
  if (!['confirmed-only', 'verified-account-media'].includes(reelVisibility)) {
    throw new Error('Invalid Instagram reel visibility mode');
  }
  return syncWithMetaCooldown(store, async () => {
    const token = await resolveInstagramToken({ store, env, fetcher, now });
    const gallery = (env.INSTAGRAM_GALLERY === '1' || (env.GITHUB_ACTIONS === 'true' && env.INSTAGRAM_GALLERY !== '0')) ? { truncated: false } : undefined;
    const records = await readAccountMedia({
      gallery,
      fetcher,
      accountId: env.INSTAGRAM_ACCOUNT_ID,
      version: env.INSTAGRAM_API_VERSION,
      token,
      now,
      confirmations,
      reelVisibility,
    });
    const options = { now, confirmations, reelVisibility };
    const latest = makeSnapshot(records, options);
    if (!gallery) return latest;
    const items = records.map(record => makeSnapshot([record], { ...options, archive: true }).item)
      .filter(Boolean).sort((a, b) => b.publicSince - a.publicSince || b.id.localeCompare(a.id));
    return { ...latest, gallery: { ...gallery, items } };
  });
}

export async function runPublisher(store, env, fetcher = fetch) {
  const now = Date.now();
  const mode = env.INSTAGRAM_SYNC_MODE || 'sync';
  let snapshot;
  if (mode === 'clear') {
    snapshot = { version: 1, verifiedAt: now, item: null };
  } else if (mode === 'sync') {
    // The operator owns this key. Sync and clear never overwrite it.
    if ((await store.get(BANNER_ENABLED_KEY)) !== 'true') {
      console.log('Home social banner disabled. Skipping Meta sync.');
      return;
    }
    let result;
    try {
      result = await syncFeed(store, env, fetcher, now);
    } catch (error) {
      // Revoke the previous item for both scheduled and manual runs. The
      // operator still needs to see a failed invocation, never a false success.
      await store.publish({ version: 1, verifiedAt: now, item: null });
      throw error;
    }
    if (result.nextSyncAt !== undefined) {
      console.log(`Meta sync deferred until ${new Date(result.nextSyncAt).toISOString()}`);
      // An early rerun made no API call. Only a new rate limit revokes the item.
      if (!result.rateLimited) return;
      snapshot = { version: 1, verifiedAt: now, item: null };
    } else {
      snapshot = result.snapshot;
    }
  } else {
    throw new Error('Invalid Instagram sync mode');
  }
  await store.publish(snapshot);
  console.log(snapshot.item ? `Synced latest Instagram ${snapshot.item.kind}` : 'Published empty Instagram snapshot');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const main = async () => runPublisher(createCloudflareStore({
    accountId: process.env.CLOUDFLARE_ACCOUNT_ID,
    namespaceId: process.env.INSTAGRAM_KV_NAMESPACE_ID,
    token: process.env.CLOUDFLARE_API_TOKEN,
  }), process.env);
  main().catch(error => {
    // Log only safe messages; Graph errors can carry credentials in request details.
    console.error(error instanceof Error ? error.message : 'Instagram sync failed');
    process.exitCode = 1;
  });
}
