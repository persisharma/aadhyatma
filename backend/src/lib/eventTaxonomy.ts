import { isValidDayKey } from "@/lib/analyticsDay";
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
const RATING_REASONS = new Set(["content", "audio", "navigation", "performance", "reminders", "other"]);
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
  home_social: ["action"],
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
  in_app_sentiment: ["value", "stars", "used_default"],
  rating_feedback: ["stars", "reason"],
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

/** Why one event in an otherwise valid batch was skipped. */
export type EventRejectReason =
  | "invalid_event"
  | "unknown_event"
  | "invalid_screen"
  | "invalid_tab"
  | "invalid_day_key"
  | "invalid_timestamp"
  | "invalid_params"
  | "param_not_allowed"
  | "invalid_param_value";

/**
 * A skipped event. `name` is echoed only when it has the shape of an event
 * identifier (so a new OTA-shipped event name is visible in logs/responses), and
 * is `null` otherwise — arbitrary client text is never reflected or logged.
 */
export type RejectedEvent = {
  index: number;
  name: string | null;
  reason: EventRejectReason;
};

export type ParseResult =
  | { ok: true; rows: AppEventRow[]; rejected: RejectedEvent[] }
  | { ok: false; error: string };

const EVENT_NAME_SHAPE = /^[a-z][a-z0-9_]{0,63}$/;

function reportableName(value: unknown): string | null {
  return typeof value === "string" && EVENT_NAME_SHAPE.test(value) ? value : null;
}

function isPrintableString(value: unknown, maxLength: number): value is string {
  return (
    typeof value === "string" &&
    value.length > 0 &&
    value.length <= maxLength &&
    !CONTROL_CHARACTERS.test(value)
  );
}

/** A param value may only be a bounded printable string, a boolean, or an integer. */
function isAllowedParamValue(value: unknown): value is string | number | boolean {
  if (typeof value === "boolean") return true;
  if (typeof value === "number") return Number.isInteger(value);
  return isPrintableString(value, MAX_STRING_LENGTH);
}

type ParsedEvent =
  | { ok: true; row: AppEventRow }
  | { ok: false; reason: EventRejectReason };

function parseEvent(
  raw: unknown,
  shared: { installId: string; platform: string; appVersion: string },
  now: number
): ParsedEvent {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: false, reason: "invalid_event" };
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
    return { ok: false, reason: "unknown_event" };
  }
  if (e.screen !== undefined && !isPrintableString(e.screen, MAX_STRING_LENGTH)) {
    return { ok: false, reason: "invalid_screen" };
  }
  if (e.tab !== undefined && !isPrintableString(e.tab, MAX_STRING_LENGTH)) {
    return { ok: false, reason: "invalid_tab" };
  }
  if (!isValidDayKey(e.dayKey)) {
    return { ok: false, reason: "invalid_day_key" };
  }

  let eventAt = now;
  if (e.at !== undefined) {
    if (
      typeof e.at !== "number" ||
      !Number.isFinite(e.at) ||
      e.at < MIN_EVENT_AT ||
      e.at > now + MAX_EVENT_AT_SKEW_MS
    ) {
      return { ok: false, reason: "invalid_timestamp" };
    }
    eventAt = e.at;
  }

  let params: Record<string, string | number | boolean> | null = null;
  if (e.params !== undefined && e.params !== null) {
    if (typeof e.params !== "object" || Array.isArray(e.params)) {
      return { ok: false, reason: "invalid_params" };
    }
    const allowedKeys = EVENT_PARAM_KEYS[e.name];
    const entries = Object.entries(e.params as Record<string, unknown>);
    for (const [key, value] of entries) {
      if (!allowedKeys.includes(key)) {
        return { ok: false, reason: "param_not_allowed" };
      }
      if (!isAllowedParamValue(value)) {
        return { ok: false, reason: "invalid_param_value" };
      }
    }
    params = entries.length > 0 ? (Object.fromEntries(entries) as Record<string, string | number | boolean>) : null;
  }

  if (e.name === "rating_feedback") {
    const { stars, reason } = params ?? {};
    if (typeof stars !== "number" || stars < 1 || stars > 3 ||
        typeof reason !== "string" || !RATING_REASONS.has(reason)) {
      return { ok: false, reason: "invalid_param_value" };
    }
  }
  if (e.name === "in_app_sentiment") {
    // Older clients sent only the sentiment bucket.
    const { stars, value, used_default } = params ?? {};
    if ((value !== "positive" && value !== "negative") ||
        (used_default !== undefined && (typeof used_default !== "boolean" || stars === undefined ||
          (used_default && stars !== 5))) ||
        (stars !== undefined && (typeof stars !== "number" || stars < 1 || stars > 5 ||
          (stars >= 4) !== (value === "positive")))) {
      return { ok: false, reason: "invalid_param_value" };
    }
  }

  if (e.name === "home_social" && (typeof params?.action !== "string" ||
      !/^(?:banner_view|gallery_view|gallery_tap|dismiss|(?:instagram|facebook)_(?:reported_new|reported_existing|later)|(?:instagram|facebook)_view|(?:instagram|facebook|media|facebook_media)_(?:tap|opened|failed))$/.test(params.action))) {
    return { ok: false, reason: "invalid_param_value" };
  }

  return {
    ok: true,
    row: {
      ...shared,
      eventName: e.name,
      screen: typeof e.screen === "string" ? e.screen : null,
      tab: typeof e.tab === "string" ? e.tab : null,
      params,
      dayKey: e.dayKey,
      eventAt: new Date(eventAt),
    },
  };
}

/**
 * Validate and normalise a batch upload into AppEvent rows.
 *
 * Shape: `{ installId, platform, appVersion, events: [{ name, screen?, tab?,
 * params?, dayKey, at? }] }`. installId/platform/appVersion are shared across
 * the batch.
 *
 * Two levels of validation:
 * - A structurally invalid request (not an object, bad installId / platform /
 *   appVersion, `events` not a 1..200 array) returns `ok: false` and the route
 *   answers 400.
 * - Each event is then validated on its own. Valid events become `rows`; an
 *   invalid one (unknown name, bad timestamp, disallowed param, ...) is skipped
 *   and listed in `rejected` with its index and reason. The mobile client
 *   deletes a batch on any 2xx or 400, so one bad event must not cost the rest.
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

  const shared = { installId, platform: b.platform, appVersion };
  const rows: AppEventRow[] = [];
  const rejected: RejectedEvent[] = [];

  b.events.forEach((raw: unknown, index: number) => {
    const parsed = parseEvent(raw, shared, now);
    if (parsed.ok) {
      rows.push(parsed.row);
      return;
    }
    const name =
      raw && typeof raw === "object" ? (raw as { name?: unknown }).name : undefined;
    rejected.push({ index, name: reportableName(name), reason: parsed.reason });
  });

  return { ok: true, rows, rejected };
}

/**
 * One aggregate, PII-free summary of a batch's skipped events, e.g.
 * `unknown_event:brand_new_event=1 invalid_timestamp:app_open=2`.
 */
export function summariseRejections(rejected: readonly RejectedEvent[]): string {
  const counts = new Map<string, number>();
  for (const r of rejected) {
    const key = `${r.reason}:${r.name ?? "?"}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return Array.from(counts, ([key, count]) => `${key}=${count}`).join(" ");
}
