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
    ["too many events", batch(Array.from({ length: 201 }, () => validEvent))],
    ["unknown event name", batch([{ name: "evil_event", dayKey: "2026-12-07" }])],
    ["disallowed param key", batch([{ name: "screen_view", dayKey: "2026-12-07", params: { email: "a@b.c" } }])],
    ["free-text param value", batch([{ name: "cta_tap", dayKey: "2026-12-07", params: { id: "x".repeat(65) } }])],
    ["object param value", batch([{ name: "cta_tap", dayKey: "2026-12-07", params: { id: { nested: 1 } } }])],
    ["bad dayKey", batch([{ name: "app_open", dayKey: "07-12-2026" }])],
    ["impossible dayKey", batch([{ name: "app_open", dayKey: "2026-02-30" }])],
    ["control char in screen", batch([{ name: "screen_view", screen: "bad\nscreen", dayKey: "2026-12-07" }])],
    ["timestamp too old", batch([{ name: "app_open", dayKey: "2026-12-07", at: 100 }])],
    ["array body", []],
  ])("rejects %s", (_label, input) => {
    const result = parseEventsBatch(input, NOW);
    expect(result.ok).toBe(false);
  });
});
