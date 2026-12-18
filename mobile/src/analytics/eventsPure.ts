/**
 * Pure analytics helpers: the closed event taxonomy, param allowlist, queue
 * validation and batch-body building. No React, no storage, no network — so the
 * whole policy is pinned by tests.
 *
 * Keep the taxonomy in sync with the backend's `src/lib/eventTaxonomy.ts` and
 * `backend/docs/metrics/events.md`. The server is the hard gate; this layer is
 * client-side hygiene (drops anything off-allowlist so a mistake never ships
 * free-text / PII, and never loses a valid event).
 */

export const MAX_STRING_LENGTH = 64;
export const MAX_BATCH = 200;
export const RATING_REASONS = ['content', 'audio', 'navigation', 'performance', 'reminders', 'other'] as const;

const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f]/;

/** eventName → allowed param keys. `screen`/`tab` are top-level, not params. */
export const EVENT_PARAM_KEYS = {
  app_open: [],
  app_start: ['type'],
  app_foreground: [],
  screen_view: [],
  screen_dwell: ['ms_bucket'],
  tab_switch: ['from', 'to'],
  content_open: ['section', 'item_type'],
  play_audio: ['section'],
  share_tap: ['surface'],
  search_run: [],
  cta_tap: ['id'],
  home_social: ['action'],
  widget_promo_seen: ['surface'],
  widget_add_tap: [],
  widget_setup_opened: [],
  notif_prompt_seen: ['surface'],
  notif_prompt_result: ['result'],
  notif_settings_opened: [],
  rating_trigger_eligible: ['trigger'],
  rating_prompt_shown: [],
  in_app_sentiment: ['value', 'stars', 'used_default'],
  rating_feedback: ['stars', 'reason'],
  store_review_requested: [],
  js_error: ['name', 'code_hash'],
  unhandled_rejection: ['name'],
  slow_frame: ['ms_bucket'],
} as const satisfies Record<string, readonly string[]>;

export type AnalyticsEventName = keyof typeof EVENT_PARAM_KEYS;

export type ParamValue = string | number | boolean;

export type EventFields = {
  screen?: string;
  tab?: string;
  params?: Record<string, unknown>;
};

/** A sanitised event ready for the queue. `dayKey`/`at` are added by the bus. */
export type QueuedEvent = {
  name: AnalyticsEventName;
  screen?: string;
  tab?: string;
  params?: Record<string, ParamValue>;
  dayKey: string;
  at: number;
};

export function isAnalyticsEventName(name: string): name is AnalyticsEventName {
  return Object.prototype.hasOwnProperty.call(EVENT_PARAM_KEYS, name);
}

function cleanString(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (trimmed.length === 0 || trimmed.length > MAX_STRING_LENGTH) return undefined;
  if (CONTROL_CHARACTERS.test(trimmed)) return undefined;
  return trimmed;
}

function cleanParamValue(value: unknown): ParamValue | undefined {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return Number.isInteger(value) ? value : undefined;
  return cleanString(value);
}

/**
 * Normalise an emit into a sanitised event, or `null` if the name is unknown.
 * Disallowed param keys and bad values are **dropped**, never thrown on — a
 * client-side mistake must not lose the event or crash the caller.
 */
export function sanitizeEvent(
  name: string,
  fields: EventFields,
  dayKey: string,
  at: number
): QueuedEvent | null {
  if (!isAnalyticsEventName(name)) return null;

  const allowedKeys = EVENT_PARAM_KEYS[name];
  const out: QueuedEvent = { name, dayKey, at };

  const screen = cleanString(fields.screen);
  if (screen) out.screen = screen;
  const tab = cleanString(fields.tab);
  if (tab) out.tab = tab;

  if (fields.params && typeof fields.params === 'object') {
    const params: Record<string, ParamValue> = {};
    for (const [key, value] of Object.entries(fields.params)) {
      if (!(allowedKeys as readonly string[]).includes(key)) continue;
      const cleaned = cleanParamValue(value);
      if (cleaned !== undefined) params[key] = cleaned;
    }
    if (Object.keys(params).length > 0) out.params = params;
  }

  if (name === 'rating_feedback') {
    const { stars, reason } = out.params ?? {};
    if (typeof stars !== 'number' || stars < 1 || stars > 3 ||
        !RATING_REASONS.some(id => id === reason)) return null;
  }
  return out;
}

export type EventsBatchBody = {
  installId: string;
  platform: string;
  appVersion: string;
  events: Array<{
    name: AnalyticsEventName;
    screen?: string;
    tab?: string;
    params?: Record<string, ParamValue>;
    dayKey: string;
    at: number;
  }>;
};

export function buildBatchBody(
  installId: string,
  platform: string,
  appVersion: string,
  events: readonly QueuedEvent[]
): EventsBatchBody {
  return { installId, platform, appVersion, events: events.map((e) => ({ ...e })) };
}
