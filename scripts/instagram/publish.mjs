import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import {
  INSTAGRAM_FEED_KEY,
  INSTAGRAM_FEED_MAX_BYTES,
  INSTAGRAM_ITEM_MAX_AGE_MS,
  isInstagramId,
  isInstagramPermalink,
  isInstagramThumbnail,
} from '../../mobile/src/social/instagramFeedContract.ts';

const ACCOUNT_HANDLE = 'vedansh.app';
const GRAPH = 'https://graph.instagram.com';
const MEDIA_FIELDS = 'id,media_type,permalink,media_url,thumbnail_url,timestamp,username';
const MAX_MEDIA_PAGES = 4;
const MAX_CONFIRMED_REELS = 20;
const PAGE_SIZE = 50;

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

export function makeSnapshot(media, { now, confirmations, reelVisibility }) {
  let item = null;
  for (const record of media) {
    const { id, media_type, media_url, thumbnail_url, timestamp } = record ?? {};
    const permalink = canonicalPermalink(record?.permalink);
    if (!isInstagramId(id) || !permalink) continue;
    // A video with a post-style permalink is conservatively treated as a reel.
    // Some media surfaces have used /p/ links for reels.
    const isReel = permalink.startsWith('https://www.instagram.com/reel/') || media_type === 'VIDEO';
    if (!isReel && media_type !== 'IMAGE' && media_type !== 'CAROUSEL_ALBUM') continue;
    const confirmedAt = confirmations.get(id);
    if (isReel && confirmedAt === undefined && reelVisibility !== 'verified-account-media') continue;
    const mediaTimestamp = typeof timestamp === 'string' ? Date.parse(timestamp) : NaN;
    const publicSince = isReel && confirmedAt !== undefined ? confirmedAt : mediaTimestamp;
    if (!Number.isSafeInteger(publicSince) || publicSince > now || now - publicSince >= INSTAGRAM_ITEM_MAX_AGE_MS) continue;
    if (item && (item.publicSince > publicSince || (item.publicSince === publicSince && item.id >= id))) continue;
    const thumbnail = isReel ? thumbnail_url : media_url;
    item = {
      id, kind: isReel ? 'reel' : 'post', permalink, publicSince,
      ...(isInstagramThumbnail(thumbnail) ? { thumbnailUrl: thumbnail } : {}),
    };
  }
  return { version: 1, verifiedAt: now, item };
}

export function encodeSnapshot(snapshot) {
  const value = JSON.stringify(snapshot);
  if (Buffer.byteLength(value) <= INSTAGRAM_FEED_MAX_BYTES) return value;
  const { thumbnailUrl: _unused, ...item } = snapshot.item;
  const compact = JSON.stringify({ ...snapshot, item });
  if (Buffer.byteLength(compact) > INSTAGRAM_FEED_MAX_BYTES) throw new Error('Snapshot exceeds CloudFront value limit');
  return compact;
}

async function queryGraph({ fetcher, version, token }, path, params, { allowRemoved = false } = {}) {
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
  if (!response.ok) {
    if (allowRemoved && response.status === 400) {
      const failure = await response.json().catch(() => null);
      if (failure?.error?.code === 100 && failure.error.error_subcode === 33) return undefined;
    }
    throw new Error(`Instagram API returned HTTP ${response.status}`);
  }
  return response.json().catch(() => { throw new Error('Instagram API returned invalid JSON'); });
}

export async function readAccountMedia({
  fetcher = fetch, accountId, token, version, now, confirmations,
}) {
  if (!isInstagramId(accountId) || !/^v\d{1,3}\.0$/.test(version) || !token) {
    throw new Error('Set a valid Instagram API version, account ID, and access token');
  }
  const connection = { fetcher, version, token };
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
      fields: MEDIA_FIELDS, since, limit: String(PAGE_SIZE), ...(after ? { after } : {}),
    });
    if (!Array.isArray(result?.data)) throw new Error('Instagram media response is missing its data array');
    for (const media of result.data) {
      if (isInstagramId(media?.id)) records.set(media.id, media);
    }
    if (!result.paging?.next) break;
    const cursor = result.paging.cursors?.after;
    if (page === MAX_MEDIA_PAGES || typeof cursor !== 'string' || !cursor || cursor === after) {
      throw new Error('Instagram media pagination did not finish within the sync limit');
    }
    after = cursor;
  }

  // A trial can be made public more than 48h after its original creation.
  // Fetch explicitly confirmed recent IDs outside the account's creation window.
  for (const [id, publicSince] of confirmations) {
    if (records.has(id) || publicSince > now || now - publicSince >= INSTAGRAM_ITEM_MAX_AGE_MS) continue;
    const media = await queryGraph(connection, id, { fields: MEDIA_FIELDS }, { allowRemoved: true });
    if (media?.id === id && media.username?.toLowerCase() === ACCOUNT_HANDLE) records.set(id, media);
  }
  return [...records.values()];
}

function publishValue(arn, value) {
  if (!/^arn:aws:cloudfront::\d{12}:key-value-store\/[\w-]+$/.test(arn ?? '')) {
    throw new Error('Set a valid CloudFront KeyValueStore ARN');
  }
  const aws = (command, options) => execFileSync('aws', [
    'cloudfront-keyvaluestore', command, '--kvs-arn', arn, '--no-cli-pager', '--region', 'us-east-1', ...options,
  ], { encoding: 'utf8', timeout: 20000, stdio: ['ignore', 'pipe', 'pipe'] });

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const description = JSON.parse(aws('describe-key-value-store', ['--output', 'json']));
    if (typeof description.ETag !== 'string' || !description.ETag) throw new Error('CloudFront returned no ETag');
    try {
      aws('put-key', ['--if-match', description.ETag, '--key', INSTAGRAM_FEED_KEY, '--value', value]);
      return;
    } catch (error) {
      if (attempt === 2 || !/PreconditionFailed|ConflictException/.test(String(error.stderr))) {
        throw new Error('CloudFront snapshot update failed');
      }
    }
  }
}

async function main() {
  const now = Date.now();
  const mode = process.env.INSTAGRAM_SYNC_MODE || 'sync';
  let snapshot;
  if (mode === 'clear') {
    snapshot = { version: 1, verifiedAt: now, item: null };
  } else if (mode === 'sync') {
    const confirmations = readConfirmedReels(process.env.INSTAGRAM_PUBLIC_REELS);
    const reelVisibility = process.env.INSTAGRAM_REEL_VISIBILITY || 'confirmed-only';
    if (!['confirmed-only', 'verified-account-media'].includes(reelVisibility)) {
      throw new Error('Invalid Instagram reel visibility mode');
    }
    const records = await readAccountMedia({
      accountId: process.env.INSTAGRAM_ACCOUNT_ID,
      version: process.env.INSTAGRAM_API_VERSION,
      token: process.env.INSTAGRAM_ACCESS_TOKEN,
      now,
      confirmations,
    });
    snapshot = makeSnapshot(records, { now, confirmations, reelVisibility });
  } else {
    throw new Error('Invalid Instagram sync mode');
  }
  publishValue(process.env.INSTAGRAM_KVS_ARN, encodeSnapshot(snapshot));
  console.log(snapshot.item ? `Synced latest Instagram ${snapshot.item.kind}` : 'Published empty Instagram snapshot');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error => {
    // Log only safe messages; Graph errors can carry credentials in request details.
    console.error(error instanceof Error ? error.message : 'Instagram sync failed');
    process.exitCode = 1;
  });
}
