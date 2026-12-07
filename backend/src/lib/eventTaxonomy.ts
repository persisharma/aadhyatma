/**
 * Closed event taxonomy + param allowlist for the analytics pipeline.
 *
 * Privacy/data-scope: anonymous `installId` only. Event params pass a strict
 * allowlist — a value may only be a bounded printable string, a boolean, or an
 * integer. This keeps out free-text / PII by construction (no stack strings, no
 * names, no message bodies). Keep this list in sync with the mobile client's
 * `analytics/events.ts` and `backend/docs/metrics/events.md`.
 */

export const MAX_EVENTS_PER_BATCH = 200;
export const MAX_STRING_LENGTH = 64;
export const MAX_INSTALL_ID_LENGTH = 255;
export const MAX_APP_VERSION_LENGTH = 64;

const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f]/;
const DAY_KEY = /^\d{4}-\d{2}-\d{2}$/;
const PLATFORMS = new Set(["ios", "android"]);

// A reasonable epoch window so a bad clock can't store absurd timestamps.
const MIN_EVENT_AT = Date.UTC(2026, 0, 1); // 2026-01-01
const MAX_EVENT_AT_SKEW_MS = 48 * 60 * 60 * 1000; // allow 48h future skew

/** eventName → allowed param keys. `screen`/`tab` are top-level, not params. */
export const EVENT_PARAM_KEYS: Record<string, readonly string[]> = {
  // Navigation / retention
  app_open: [],
  app_start: ["type"],
  app_foreground: [],
  screen_view: [],
  screen_dwell: ["ms_bucket"],
  tab_switch: ["from", "to"],
  // Key taps
  content_open: ["section", "item_type"],
  play_audio: ["section"],
  share_tap: ["surface"],
  search_run: [],
  cta_tap: ["id"],
  // Widget funnel
  widget_promo_seen: ["surface"],
  widget_add_tap: [],
  widget_setup_opened: [],
  // Notification funnel
  notif_prompt_seen: ["surface"],
  notif_prompt_result: ["result"],
  notif_settings_opened: [],
  // Rating funnel
  rating_trigger_eligible: ["trigger"],
  rating_prompt_shown: [],
  in_app_sentiment: ["value"],
  store_review_requested: [],
  // Reliability (crashless / ANR bar)
  js_error: ["name", "code_hash"],
  unhandled_rejection: ["name"],
  slow_frame: ["ms_bucket"],
};

export const EVENT_NAMES: ReadonlySet<string> = new Set(
  Object.keys(EVENT_PARAM_KEYS)
);

export type AppEventRow = {
  installId: string;
  eventName: string;
  screen: string | null;
  tab: string | null;
  params: Record<string, string | number | boolean> | null;
  appVersion: string;
  platform: string;
  dayKey: string;
  eventAt: Date;
};

export type ParseResult =
  | { ok: true; rows: AppEventRow[] }
  | { ok: false; error: string };

function isPrintableString(value: unknown, maxLength: number): value is string {
  return (
    typeof value === "string" &&
    value.length > 0 &&
    value.length <= maxLength &&
    !CONTROL_CHARACTERS.test(value)
  );
}

function isValidDayKey(value: unknown): value is string {
  if (typeof value !== "string" || !DAY_KEY.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
  );
}

/** A param value may only be a bounded printable string, a boolean, or an integer. */
function isAllowedParamValue(value: unknown): value is string | number | boolean {
  if (typeof value === "boolean") return true;
  if (typeof value === "number") return Number.isInteger(value);
  return isPrintableString(value, MAX_STRING_LENGTH);
}

/**
 * Validate and normalise a batch upload into AppEvent rows.
 *
 * Shape: `{ installId, platform, appVersion, events: [{ name, screen?, tab?,
 * params?, dayKey, at? }] }`. installId/platform/appVersion are shared across
 * the batch. Returns an error string on the first problem (the whole batch is
 * rejected — the client retries).
 */
export function parseEventsBatch(body: unknown, now: number = Date.now()): ParseResult {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, error: "Request body must be an object" };
  }
  const b = body as {
    installId?: unknown;
    platform?: unknown;
    appVersion?: unknown;
    events?: unknown;
  };

  const installId =
    typeof b.installId === "string" ? b.installId.trim() : b.installId;
  if (!isPrintableString(installId, MAX_INSTALL_ID_LENGTH)) {
    return { ok: false, error: "installId must be 1-255 printable characters" };
  }
  if (typeof b.platform !== "string" || !PLATFORMS.has(b.platform)) {
    return { ok: false, error: 'platform must be "ios" or "android"' };
  }
  const appVersion =
    typeof b.appVersion === "string" ? b.appVersion.trim() : b.appVersion;
  if (!isPrintableString(appVersion, MAX_APP_VERSION_LENGTH)) {
    return { ok: false, error: "appVersion must be 1-64 printable characters" };
  }
  if (!Array.isArray(b.events) || b.events.length === 0) {
    return { ok: false, error: "events must be a non-empty array" };
  }
  if (b.events.length > MAX_EVENTS_PER_BATCH) {
    return {
      ok: false,
      error: `A maximum of ${MAX_EVENTS_PER_BATCH} events may be submitted at once`,
    };
  }

  const maxEventAt = now + MAX_EVENT_AT_SKEW_MS;
  const rows: AppEventRow[] = [];

  for (const raw of b.events) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      return { ok: false, error: "Every event must be an object" };
    }
    const e = raw as {
      name?: unknown;
      screen?: unknown;
      tab?: unknown;
      params?: unknown;
      dayKey?: unknown;
      at?: unknown;
    };

    if (typeof e.name !== "string" || !EVENT_NAMES.has(e.name)) {
      return { ok: false, error: `Unknown event name: ${String(e.name)}` };
    }
    if (e.screen !== undefined && !isPrintableString(e.screen, MAX_STRING_LENGTH)) {
      return { ok: false, error: `Invalid screen for ${e.name}` };
    }
    if (e.tab !== undefined && !isPrintableString(e.tab, MAX_STRING_LENGTH)) {
      return { ok: false, error: `Invalid tab for ${e.name}` };
    }
    if (!isValidDayKey(e.dayKey)) {
      return { ok: false, error: `dayKey must be a valid YYYY-MM-DD for ${e.name}` };
    }

    let eventAt = now;
    if (e.at !== undefined) {
      if (
        typeof e.at !== "number" ||
        !Number.isFinite(e.at) ||
        e.at < MIN_EVENT_AT ||
        e.at > maxEventAt
      ) {
        return { ok: false, error: `Invalid timestamp for ${e.name}` };
      }
      eventAt = e.at;
    }

    let params: Record<string, string | number | boolean> | null = null;
    if (e.params !== undefined && e.params !== null) {
      if (typeof e.params !== "object" || Array.isArray(e.params)) {
        return { ok: false, error: `params must be an object for ${e.name}` };
      }
      const allowedKeys = EVENT_PARAM_KEYS[e.name];
      const entries = Object.entries(e.params as Record<string, unknown>);
      for (const [key, value] of entries) {
        if (!allowedKeys.includes(key)) {
          return { ok: false, error: `Param "${key}" not allowed for ${e.name}` };
        }
        if (!isAllowedParamValue(value)) {
          return { ok: false, error: `Param "${key}" has a disallowed value for ${e.name}` };
        }
      }
      params = entries.length > 0 ? (Object.fromEntries(entries) as Record<string, string | number | boolean>) : null;
    }

    rows.push({
      installId,
      eventName: e.name,
      screen: typeof e.screen === "string" ? e.screen : null,
      tab: typeof e.tab === "string" ? e.tab : null,
      params,
      appVersion,
      platform: b.platform,
      dayKey: e.dayKey,
      eventAt: new Date(eventAt),
    });
  }

  return { ok: true, rows };
}
