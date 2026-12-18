import { parseEventsBatch } from "@/lib/eventTaxonomy";

const NOW = Date.UTC(2026, 11, 7, 12, 0, 0); // 2026-12-07T12:00:00Z

function batch(events: unknown[], overrides: Record<string, unknown> = {}) {
  return {
    installId: "vd-install-1",
    platform: "ios",
    appVersion: "1.5.7",
    events,
    ...overrides,
  };
}

const validEvent = {
  name: "screen_view",
  screen: "GitaReader",
  tab: "library",
  dayKey: "2026-12-07",
};

describe("parseEventsBatch", () => {
  it("accepts a valid batch and normalises rows", () => {
    const result = parseEventsBatch(batch([validEvent]), NOW);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.rows).toHaveLength(1);
    expect(result.rows[0]).toMatchObject({
      installId: "vd-install-1",
      eventName: "screen_view",
      screen: "GitaReader",
      tab: "library",
      appVersion: "1.5.7",
      platform: "ios",
      dayKey: "2026-12-07",
      params: null,
    });
    expect(result.rows[0].eventAt).toBeInstanceOf(Date);
  });

  it("keeps allowlisted params and uses the client timestamp", () => {
    const result = parseEventsBatch(
      batch([{ name: "notif_prompt_result", dayKey: "2026-12-07", at: NOW, params: { result: "granted" } }]),
      NOW
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.rows[0].params).toEqual({ result: "granted" });
    expect(result.rows[0].eventAt.getTime()).toBe(NOW);
  });

  it.each([
    ["missing installId", batch([validEvent], { installId: "  " })],
    ["bad platform", batch([validEvent], { platform: "web" })],
    ["missing appVersion", batch([validEvent], { appVersion: "" })],
    ["empty events", batch([])],
    ["non-array events", batch([], { events: "nope" })],
    ["too many events", batch(Array.from({ length: 201 }, () => validEvent))],
    ["array body", []],
    ["null body", null],
  ])("rejects the whole request for %s", (_label, input) => {
    const result = parseEventsBatch(input, NOW);
    expect(result.ok).toBe(false);
  });

  it.each([
    ["unknown event name", { name: "evil_event", dayKey: "2026-12-07" }, "unknown_event"],
    ["non-object event", "app_open", "invalid_event"],
    ["disallowed param key", { name: "screen_view", dayKey: "2026-12-07", params: { email: "a@b.c" } }, "param_not_allowed"],
    ["free-text param value", { name: "cta_tap", dayKey: "2026-12-07", params: { id: "x".repeat(65) } }, "invalid_param_value"],
    ["object param value", { name: "cta_tap", dayKey: "2026-12-07", params: { id: { nested: 1 } } }, "invalid_param_value"],
    ["array params", { name: "cta_tap", dayKey: "2026-12-07", params: ["id"] }, "invalid_params"],
    ["bad dayKey", { name: "app_open", dayKey: "07-12-2026" }, "invalid_day_key"],
    ["impossible dayKey", { name: "app_open", dayKey: "2026-02-30" }, "invalid_day_key"],
    ["control char in screen", { name: "screen_view", screen: "bad\nscreen", dayKey: "2026-12-07" }, "invalid_screen"],
    ["bad tab", { name: "screen_view", tab: "", dayKey: "2026-12-07" }, "invalid_tab"],
    ["timestamp too old", { name: "app_open", dayKey: "2026-12-07", at: 100 }, "invalid_timestamp"],
    ["timestamp too far ahead", { name: "app_open", dayKey: "2026-12-07", at: NOW + 49 * 3600 * 1000 }, "invalid_timestamp"],
  ])("skips only the event with %s", (_label, bad, reason) => {
    const result = parseEventsBatch(batch([validEvent, bad, { name: "app_open", dayKey: "2026-12-07" }]), NOW);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.rows.map((row) => row.eventName)).toEqual(["screen_view", "app_open"]);
    expect(result.rejected).toEqual([
      { index: 1, name: typeof bad === "object" ? bad.name : null, reason },
    ]);
  });

  it("reports a non-identifier event name as null so client text is never echoed", () => {
    const result = parseEventsBatch(batch([{ name: "a@b.c phone 99999", dayKey: "2026-12-07" }]), NOW);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.rows).toEqual([]);
    expect(result.rejected).toEqual([{ index: 0, name: null, reason: "unknown_event" }]);
  });

  it("returns no rejections for a fully valid batch", () => {
    const result = parseEventsBatch(batch([validEvent]), NOW);
    expect(result.ok && result.rejected).toEqual([]);
  });
});

it("accepts fixed Home banner actions and rejects identifiers and invented conversions", () => {
  const actions = ["banner_view", "gallery_tap", "gallery_view", "instagram_reported_new", "facebook_reported_existing", "facebook_later", "dismiss", "instagram_view", "facebook_view",
    ...["instagram", "facebook", "media", "facebook_media"].flatMap(target =>
      ["tap", "opened", "failed"].map(action => target + "_" + action))];
  const social = { name: "home_social", dayKey: "2026-12-07", screen: "Home" };
  const parsed = parseEventsBatch(batch([
    ...actions.map(action => ({ ...social, params: { action } })),
    { ...social, params: { action: "instagram_followed" } },
    { ...social, params: { action: "banner_view", mediaId: "123" } },
    { ...social, params: { action: "someone@example.org" } },
    social,
  ]), NOW);
  expect(parsed.ok).toBe(true);
  if (!parsed.ok) return;
  expect(parsed.rows.map(row => row.params?.action)).toEqual(actions);
  expect(parsed.rejected).toHaveLength(4);
});

it("accepts legacy sentiment, exact stars and only predefined low-rating reasons", () => {
  const dayKey = "2026-12-07";
  const sentiment = (value: string, stars?: number) =>
    ({ name: "in_app_sentiment", dayKey, params: stars === undefined ? { value } : { value, stars } });
  const feedback = (reason: string, stars: number) => ({ name: "rating_feedback", dayKey, params: { reason, stars } });
  const withDefault = (stars: number, used_default: unknown) =>
    ({ name: "in_app_sentiment", dayKey, params: { stars, value: "positive", used_default } });
  const accepted = [withDefault(5, true), withDefault(5, false), sentiment("positive"), sentiment("positive", 4), sentiment("negative", 3),
    ...["content", "audio", "navigation", "performance", "reminders", "other"].map(r => feedback(r, 2))];
  const invalid = [withDefault(4, true), withDefault(5, "true"), feedback("personal message", 1), feedback("audio", 4), feedback("other", 0),
    feedback("audio", 1.5), { name: "rating_feedback", dayKey }, sentiment("negative", 5),
    sentiment("positive", 6), sentiment("unknown", 1)];
  const result = parseEventsBatch(batch([...accepted, ...invalid]), NOW);
  expect(result.ok).toBe(true);
  if (!result.ok) return;
  expect(result.rows.map(row => row.params)).toEqual(accepted.map(e => e.params));
  expect(result.rejected).toHaveLength(invalid.length);
});
