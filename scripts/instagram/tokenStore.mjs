import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

// A long-lived Instagram token lasts 60 days and renewing it returns a new
// token. The publisher renews weekly and keeps the newest one encrypted in the
// feed's KV namespace, so the GitHub secret only has to seed the first run.
const REFRESH_URL = 'https://graph.instagram.com/refresh_access_token';
export const TOKEN_REFRESH_MS = 7 * 24 * 60 * 60 * 1000;

function readKey(text) {
  const key = Buffer.from(text ?? '', 'base64');
  if (key.length !== 32) throw new Error('INSTAGRAM_TOKEN_KEY must be 32 random bytes in base64');
  return key;
}

const fingerprint = token => createHash('sha256').update(token).digest('hex').slice(0, 16);

export function sealToken(record, keyText) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', readKey(keyText), iv);
  const body = Buffer.concat([cipher.update(JSON.stringify(record), 'utf8'), cipher.final(), cipher.getAuthTag()]);
  return `v1.${iv.toString('base64url')}.${body.toString('base64url')}`;
}

// Returns undefined for a missing, tampered or differently keyed record.
export function openToken(value, keyText) {
  const key = readKey(keyText);
  const parts = typeof value === 'string' ? value.split('.') : [];
  if (parts.length !== 3 || parts[0] !== 'v1') return undefined;
  try {
    const body = Buffer.from(parts[2], 'base64url');
    const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(parts[1], 'base64url'));
    decipher.setAuthTag(body.subarray(-16));
    const record = JSON.parse(Buffer.concat([decipher.update(body.subarray(0, -16)), decipher.final()]).toString('utf8'));
    if (typeof record?.token === 'string' && record.token && Number.isSafeInteger(record.refreshedAt) &&
        typeof record.seed === 'string') return record;
  } catch {
    // Fall through: an unreadable record is treated as absent.
  }
  return undefined;
}

async function renew(fetcher, token) {
  const url = new URL(REFRESH_URL);
  // Meta accepts this token only as a query parameter. Never log this URL.
  url.search = new URLSearchParams({ grant_type: 'ig_refresh_token', access_token: token });
  try {
    const response = await fetcher(url, { redirect: 'error', signal: AbortSignal.timeout(12000) });
    if (!response.ok) return undefined;
    const body = await response.json();
    return typeof body?.access_token === 'string' && body.access_token ? body.access_token : undefined;
  } catch {
    return undefined;
  }
}

// Without INSTAGRAM_TOKEN_KEY the GitHub secret is used unchanged.
export async function resolveInstagramToken({ store, env, fetcher = fetch, now }) {
  const seed = env.INSTAGRAM_ACCESS_TOKEN;
  if (!env.INSTAGRAM_TOKEN_KEY || !seed) return seed;
  const saved = openToken(await store.readToken(), env.INSTAGRAM_TOKEN_KEY);
  // A replaced GitHub secret wins over the stored renewal.
  const current = saved?.seed === fingerprint(seed) ? saved : { token: seed, refreshedAt: 0 };
  if (now - current.refreshedAt < TOKEN_REFRESH_MS) return current.token;
  const renewed = await renew(fetcher, current.token);
  if (!renewed) {
    console.log('Instagram token renewal failed. Using the current token and retrying next run.');
    return current.token;
  }
  await store.writeToken(sealToken({ token: renewed, refreshedAt: now, seed: fingerprint(seed) }, env.INSTAGRAM_TOKEN_KEY));
  console.log('Instagram token renewed');
  return renewed;
}
