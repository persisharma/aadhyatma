export const INSTAGRAM_ITEM_MAX_AGE_MS = 48 * 60 * 60 * 1000;
export const INSTAGRAM_FEED_MAX_AGE_MS = 2 * 60 * 60 * 1000;
export const INSTAGRAM_FEED_CLOCK_SKEW_MS = 5 * 60 * 1000;
export const INSTAGRAM_FEED_MAX_BYTES = 1024;
export const INSTAGRAM_TITLE_MAX_CHARS = 80;
export const INSTAGRAM_FEED_PATH = '/mobile/social/instagram-latest.json';
export const INSTAGRAM_FEED_KEY = 'instagram-latest-v1';

export type InstagramItem = {
  id: string;
  kind: 'post' | 'reel';
  permalink: string;
  publicSince: number;
  thumbnailUrl?: string;
  /** The topic, taken from the caption by the publisher. Shown as written, in the caption's language. */
  title?: string;
};

export type InstagramSnapshot = {
  version: 1;
  verifiedAt: number;
  item: InstagramItem | null;
};

export function isInstagramId(value: unknown): value is string {
  return typeof value === 'string' && /^\d{1,32}$/.test(value);
}

export function isInstagramTimestamp(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
}

export function isInstagramPermalink(value: unknown): value is string {
  return typeof value === 'string' &&
    /^https:\/\/www\.instagram\.com\/(?:p|reel)\/[\w-]{1,64}\/$/.test(value);
}

export function isInstagramThumbnail(value: unknown): value is string {
  return typeof value === 'string' && value.length <= INSTAGRAM_FEED_MAX_BYTES &&
    !/[?&](?:access_token|appsecret_proof|token)=/i.test(value) &&
    /^https:\/\/(?:[a-z0-9-]+\.)*(?:cdninstagram\.com|fbcdn\.net)\/[a-z0-9_~.%!$&'()*+,;=:@/?-]+$/i.test(value);
}

export function isInstagramTitle(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= INSTAGRAM_TITLE_MAX_CHARS &&
    value.trim() === value && !/[\n\r\t\u2028\u2029]/.test(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readItem(value: unknown, verifiedAt: number): InstagramItem | undefined {
  if (!isRecord(value)) return undefined;
  const { id, kind, permalink, publicSince, thumbnailUrl, title } = value;
  if (!isInstagramId(id) || (kind !== 'post' && kind !== 'reel') ||
      !isInstagramPermalink(permalink) || !isInstagramTimestamp(publicSince) || publicSince > verifiedAt) {
    return undefined;
  }
  return {
    id, kind, permalink, publicSince,
    ...(isInstagramThumbnail(thumbnailUrl) ? { thumbnailUrl } : {}),
    ...(isInstagramTitle(title) ? { title } : {}),
  };
}

export function parseInstagramSnapshot(text: string | null): InstagramSnapshot | undefined {
  if (!text || text.length > INSTAGRAM_FEED_MAX_BYTES) return undefined;
  try {
    const value: unknown = JSON.parse(text);
    if (!isRecord(value) || value.version !== 1 || !isInstagramTimestamp(value.verifiedAt)) return undefined;
    const { verifiedAt } = value;
    const item = value.item === null ? null : readItem(value.item, verifiedAt);
    if (item === undefined) return undefined;
    return { version: 1, verifiedAt, item };
  } catch {
    return undefined;
  }
}

export function instagramExpiry(snapshot: InstagramSnapshot): number {
  return Math.min(
    snapshot.verifiedAt + INSTAGRAM_FEED_MAX_AGE_MS,
    (snapshot.item?.publicSince ?? snapshot.verifiedAt) + INSTAGRAM_ITEM_MAX_AGE_MS,
  );
}

export function getVisibleInstagramItem(
  snapshot: InstagramSnapshot | undefined,
  seen: ReadonlyMap<string, number>,
  now: number,
): InstagramItem | undefined {
  const item = snapshot?.item;
  if (!item || !snapshot || now < item.publicSince || snapshot.verifiedAt > now + INSTAGRAM_FEED_CLOCK_SKEW_MS ||
      now >= instagramExpiry(snapshot) || (seen.get(item.id) ?? 0) > now) return undefined;
  return item;
}

export function parseInstagramSeen(text: string | null, now: number): Map<string, number> {
  try {
    const parsed: unknown = text ? JSON.parse(text) : {};
    if (isRecord(parsed)) {
      return new Map(Object.entries(parsed).filter((entry): entry is [string, number] =>
        isInstagramId(entry[0]) && isInstagramTimestamp(entry[1]) && entry[1] > now));
    }
  } catch {
    // Ignore a previous unreadable record.
  }
  return new Map();
}

// The catalogue is a separate response. Older clients reject latest feeds over 1 KiB.
export const GALLERY_PAGE_SIZE = 18;
export const GALLERY_MAX_BYTES = 40_960;
export const GALLERY_CACHE_MAX_AGE_MS = 48 * 60 * 60 * 1000;
export type GalleryPage = {
  version: 2;
  verifiedAt: number;
  page: number;
  items: InstagramItem[];
  more: boolean;
  truncated: boolean;
};

export function parseGalleryPage(raw: string, page: number, now: number): GalleryPage | undefined {
  return validatedPage(raw, page, now, INSTAGRAM_FEED_MAX_AGE_MS);
}

// Disk replay is deliberately separate from live admission on the Worker and phone.
export function parseCachedGallery(raw: string, now: number): GalleryPage | undefined {
  return validatedPage(raw, 0, now, GALLERY_CACHE_MAX_AGE_MS);
}

function validatedPage(raw: string, page: number, now: number, maxAge: number): GalleryPage | undefined {
  if (!raw || raw.length > GALLERY_MAX_BYTES) return;
  try {
    const data: unknown = JSON.parse(raw);
    if (!isRecord(data) || data.version !== 2 || data.page !== page ||
        !isInstagramTimestamp(data.verifiedAt) || data.verifiedAt > now + INSTAGRAM_FEED_CLOCK_SKEW_MS ||
        now - data.verifiedAt >= maxAge ||
        !Array.isArray(data.items) || data.items.length > GALLERY_PAGE_SIZE ||
        typeof data.more !== 'boolean' || typeof data.truncated !== 'boolean') return;
    const items: InstagramItem[] = [];
    for (const value of data.items) {
      const item = readItem(value, data.verifiedAt);
      if (!item || item.publicSince > now || items.some(entry => entry.id === item.id)) return;
      items.push(item);
    }
    if (data.more && items.length !== GALLERY_PAGE_SIZE) return;
    return { version: 2, verifiedAt: data.verifiedAt, page, items, more: data.more, truncated: data.truncated };
  } catch {
    return;
  }
}
