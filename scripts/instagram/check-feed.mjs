import { pathToFileURL } from 'node:url';
import {
  INSTAGRAM_FEED_PATH, INSTAGRAM_FEED_MAX_BYTES, getVisibleInstagramItem,
  parseInstagramSnapshot, parseGalleryPage, GALLERY_MAX_BYTES,
} from '../../mobile/src/social/instagramFeedContract.ts';

// Public endpoint only. Neither Meta nor Cloudflare credentials are needed.
export async function checkFeed(url, expected, fetcher = fetch) {
  if (!['hidden', 'empty', 'visible', 'gallery'].includes(expected) ||
      !/^https:\/\/(?:[a-z\d-]+\.)+[a-z\d-]+$/i.test(url?.slice(0, -INSTAGRAM_FEED_PATH.length) ?? '') ||
      !url.endsWith(INSTAGRAM_FEED_PATH)) {
    throw new Error('Usage: node scripts/instagram/check-feed.mjs <HTTPS feed URL> hidden|empty|visible|gallery');
  }
  if (expected === 'gallery') {
    const ids = new Set();
    let verifiedAt;
    let reels = 0;
    for (let index = 0; index < 17; index++) {
      const body = await read(url + '?gallery=' + index, expected, fetcher);
      const page = Buffer.byteLength(body) <= GALLERY_MAX_BYTES && parseGalleryPage(body, index, Date.now());
      if (!page?.items.length) throw new Error('No verified gallery items on page ' + index);
      verifiedAt ??= page.verifiedAt;
      if (page.verifiedAt !== verifiedAt) throw new Error('Gallery changed during verification');
      if (page.truncated) throw new Error('Publisher did not finish reading the Instagram archive');
      for (const item of page.items) {
        if (ids.has(item.id)) throw new Error('Duplicate gallery item on page ' + index);
        ids.add(item.id);
        if (item.kind === 'reel') reels++;
      }
      if (!page.more) {
        if (!reels) throw new Error('No public reels in the gallery');
        if (ids.size < 2) throw new Error('Expected an archive, received only one item');
        return { pages: index + 1, reels, posts: ids.size - reels };
      }
    }
    throw new Error('Gallery exceeds the supported page count');
  }
  const body = await read(url, expected, fetcher);
  if (expected === 'hidden') return;
  const snapshot = Buffer.byteLength(body) <= INSTAGRAM_FEED_MAX_BYTES && parseInstagramSnapshot(body);
  if (!snapshot) throw new Error('Invalid feed snapshot');
  if (expected === 'empty') {
    if (snapshot.item !== null) throw new Error('Expected an empty snapshot');
  } else if (!getVisibleInstagramItem(snapshot, new Map(), Date.now())) {
    throw new Error('No item eligible for a new device');
  }
}

async function read(target, expected, fetcher) {
  for (const method of ['HEAD', 'GET']) {
    const response = await fetcher(target, { method, redirect: 'error', signal: AbortSignal.timeout(8000) });
    if (response.status !== (expected === 'hidden' ? 204 : 200)) {
      throw new Error(method + ' returned HTTP ' + response.status + ' for ' + expected);
    }
    if (response.headers.get('cache-control') !== 'no-store') throw new Error('Missing no-store');
    if (expected === 'hidden' || method === 'HEAD') continue;
    if (!/^application\/json\b/i.test(response.headers.get('content-type') ?? '')) {
      throw new Error('Expected a JSON response');
    }
    return response.text();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  checkFeed(process.argv[2], process.argv[3]).then(
    counts => console.log('PASS: HEAD and GET matched ' + process.argv[3], counts ?? ''),
    error => {
      console.error(error.message);
      process.exitCode = 1;
    },
  );
}
