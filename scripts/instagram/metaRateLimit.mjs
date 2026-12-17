export const MAX_META_REQUESTS_PER_SYNC = 5;
const MIN_SYNC_SPACING_MS = 25 * 60 * 1000;
const DEFAULT_COOLDOWN_MS = 60 * 60 * 1000;
const USAGE_CEILING_PERCENT = 80;
const META_RATE_ERROR_CODES = new Set([4, 17, 32, 613, 80001, 80002, 80003, 80004, 80005, 80006]);

export class MetaCooldown extends Error {
  constructor(until) {
    super('Meta has limited Instagram API usage');
    this.until = until;
  }
}

function readUsageHeader(headers, name) {
  try {
    return JSON.parse(headers.get(name) ?? 'null');
  } catch {
    return null;
  }
}

export function metaCooldownUntil(response, body, now = Date.now()) {
  const usage = readUsageHeader(response.headers, 'x-app-usage');
  const business = readUsageHeader(response.headers, 'x-business-use-case-usage');
  const businessEntries = business && typeof business === 'object' ? Object.values(business).flat() : [];
  const entries = [usage, ...businessEntries].filter(entry => entry && typeof entry === 'object');
  const estimatedWaitMinutes = Math.max(0, ...entries.map(entry =>
    Number.isFinite(entry.estimated_time_to_regain_access) ? entry.estimated_time_to_regain_access : 0));
  const closeToLimit = entries.some(entry =>
    [entry.call_count, entry.total_cputime, entry.total_time].some(percent => percent >= USAGE_CEILING_PERCENT));
  if (response.status !== 429 && !META_RATE_ERROR_CODES.has(body?.error?.code) &&
      !closeToLimit && estimatedWaitMinutes === 0) return undefined;

  const hint = response.headers.get('retry-after');
  const wait = hint && /^\d+$/.test(hint) ? Number(hint) * 1000 : Date.parse(hint ?? '') - now;
  const cooldown = Math.max(DEFAULT_COOLDOWN_MS, estimatedWaitMinutes * 60_000, Number.isFinite(wait) ? wait : 0);
  return Math.min(now + cooldown, 8_640_000_000_000_000);
}

// Reserve the interval before touching Meta. The main-only Actions job serializes
// scheduled and manual runs, so re-runs also respect the last reservation.
export async function syncWithMetaCooldown(store, sync, clock = Date.now) {
  const now = clock();
  const reservedUntil = await store.readNextMetaSync();
  if (reservedUntil > now) return { nextSyncAt: reservedUntil };
  await store.writeNextMetaSync(now + MIN_SYNC_SPACING_MS);
  try {
    return { snapshot: await sync() };
  } catch (error) {
    if (!(error instanceof MetaCooldown)) throw error;
    await store.writeNextMetaSync(error.until);
    return { nextSyncAt: error.until, rateLimited: true };
  }
}
