import { pathToFileURL } from 'node:url';
import {
  INSTAGRAM_FEED_PATH, INSTAGRAM_FEED_MAX_BYTES, getVisibleInstagramItem,
  parseInstagramSnapshot,
} from '../../mobile/src/social/instagramFeedContract.ts';

// Public endpoint only. Neither Meta nor Cloudflare credentials are needed.
export async function checkFeed(url, expected, fetcher = fetch) {
  if (!['hidden', 'empty', 'visible'].includes(expected) ||
      !/^https:\/\/(?:[a-z\d-]+\.)+[a-z\d-]+$/i.test(url?.slice(0, -INSTAGRAM_FEED_PATH.length) ?? '') ||
      !url.endsWith(INSTAGRAM_FEED_PATH)) {
    throw new Error('Usage: node scripts/instagram/check-feed.mjs <HTTPS feed URL> hidden|empty|visible');
  }
  for (const method of ['HEAD', 'GET']) {
    const response = await fetcher(url, { method, redirect: 'error', signal: AbortSignal.timeout(8000) });
    if (response.status !== (expected === 'hidden' ? 204 : 200)) {
      throw new Error(method + ' returned HTTP ' + response.status + ' for ' + expected);
    }
    if (response.headers.get('cache-control') !== 'no-store') throw new Error('Missing no-store');
    if (expected === 'hidden' || method === 'HEAD') continue;
    if (!/^application\/json\b/i.test(response.headers.get('content-type') ?? '')) {
      throw new Error('Expected a JSON response');
    }
    const body = await response.text();
    const snapshot = Buffer.byteLength(body) <= INSTAGRAM_FEED_MAX_BYTES && parseInstagramSnapshot(body);
    if (!snapshot) throw new Error('Invalid feed snapshot');
    if (expected === 'empty') {
      if (snapshot.item !== null) throw new Error('Expected an empty snapshot');
    } else if (!getVisibleInstagramItem(snapshot, new Map(), Date.now())) {
      throw new Error('No item eligible for a new device');
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  checkFeed(process.argv[2], process.argv[3]).then(
    () => console.log('PASS: HEAD and GET matched ' + process.argv[3]),
    error => {
      console.error(error.message);
      process.exitCode = 1;
    },
  );
}
