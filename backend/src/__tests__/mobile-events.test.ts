const mockCreateMany = jest.fn();

jest.mock("@/lib/prisma", () => ({
  prisma: {
    appEvent: {
      createMany: (...args: unknown[]) => mockCreateMany(...args),
    },
  },
}));

import { POST } from "@/app/api/mobile/events/route";

const validBody = {
  installId: "vd-install-1",
  platform: "ios",
  appVersion: "1.5.7",
  events: [
    { name: "screen_view", screen: "GitaReader", tab: "library", dayKey: "2026-12-07" },
    { name: "app_open", dayKey: "2026-12-07" },
  ],
};

function makeRequest(body: string, apiKey = "test-key"): Request {
  return new Request("http://localhost/api/mobile/events", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${apiKey}` },
    body,
  });
}

describe("POST /api/mobile/events", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    process.env.DEVICE_REGISTRATION_API_KEY = "test-key";
    mockCreateMany.mockResolvedValue({ count: 2 });
  });

  afterAll(() => {
    delete process.env.DEVICE_REGISTRATION_API_KEY;
  });

  it("fails closed when the shared key is not configured", async () => {
    delete process.env.DEVICE_REGISTRATION_API_KEY;
    const res = await POST(makeRequest(JSON.stringify(validBody)));
    expect(res.status).toBe(503);
    expect(mockCreateMany).not.toHaveBeenCalled();
  });

  it("requires the configured API key", async () => {
    const noKey = new Request("http://localhost/api/mobile/events", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(validBody),
    });
    expect((await POST(noKey)).status).toBe(401);
    expect((await POST(makeRequest(JSON.stringify(validBody), "wrong"))).status).toBe(401);
    expect(mockCreateMany).not.toHaveBeenCalled();
  });

  it("rejects invalid JSON and oversized bodies", async () => {
    expect((await POST(makeRequest("{"))).status).toBe(400);
    const huge = JSON.stringify({ ...validBody, installId: "x".repeat(1024 * 1024) });
    expect((await POST(makeRequest(huge))).status).toBe(413);
    expect(mockCreateMany).not.toHaveBeenCalled();
  });

  it("still rejects a structurally invalid batch with 400 without writing", async () => {
    for (const bad of [
      [],
      { ...validBody, events: "nope" },
      { ...validBody, events: [] },
      { ...validBody, platform: "web" },
      { ...validBody, events: Array.from({ length: 201 }, () => validBody.events[1]) },
    ]) {
      expect((await POST(makeRequest(JSON.stringify(bad)))).status).toBe(400);
    }
    expect(mockCreateMany).not.toHaveBeenCalled();
  });

  it("keeps the valid events of a mixed batch and reports the rejected ones", async () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    const now = Date.now();
    const res = await POST(
      makeRequest(
        JSON.stringify({
          ...validBody,
          events: [
            { name: "screen_view", screen: "GitaReader", dayKey: "2026-12-07", at: now },
            { name: "brand_new_event", dayKey: "2026-12-07" },
            { name: "app_open", dayKey: "2026-12-07", at: 100 },
            { name: "app_open", dayKey: "2026-12-07", at: now + 72 * 3600 * 1000 },
            { name: "cta_tap", dayKey: "2026-12-07", params: { email: "a@b.c" } },
            { name: "app_open", dayKey: "2026-12-07", at: now },
          ],
        })
      )
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      accepted: 2,
      rejected: [
        { index: 1, name: "brand_new_event", reason: "unknown_event" },
        { index: 2, name: "app_open", reason: "invalid_timestamp" },
        { index: 3, name: "app_open", reason: "invalid_timestamp" },
        { index: 4, name: "cta_tap", reason: "param_not_allowed" },
      ],
    });
    expect(mockCreateMany).toHaveBeenCalledTimes(1);
    const rows = mockCreateMany.mock.calls[0][0].data;
    expect(rows.map((row: { eventName: string }) => row.eventName)).toEqual(["screen_view", "app_open"]);
    // One aggregate line: reason/name counts only, never the install id.
    expect(warn).toHaveBeenCalledTimes(1);
    const logged = warn.mock.calls[0].map(String).join(" ");
    expect(logged).toContain("unknown_event:brand_new_event=1");
    expect(logged).toContain("invalid_timestamp:app_open=2");
    expect(logged).not.toContain("vd-install-1");
    warn.mockRestore();
  });

  it("acknowledges a batch whose events are all invalid without writing", async () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    const res = await POST(
      makeRequest(JSON.stringify({ ...validBody, events: [{ name: "evil", dayKey: "2026-12-07" }] }))
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      accepted: 0,
      rejected: [{ index: 0, name: "evil", reason: "unknown_event" }],
    });
    expect(mockCreateMany).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it("batch-inserts valid events and returns 204", async () => {
    const res = await POST(makeRequest(JSON.stringify(validBody)));
    expect(mockCreateMany).toHaveBeenCalledTimes(1);
    const arg = mockCreateMany.mock.calls[0][0];
    expect(arg.data).toHaveLength(2);
    expect(arg.data[0]).toMatchObject({
      installId: "vd-install-1",
      eventName: "screen_view",
      screen: "GitaReader",
      tab: "library",
      platform: "ios",
      appVersion: "1.5.7",
      dayKey: "2026-12-07",
    });
    expect(res.status).toBe(204);
    expect(await res.text()).toBe("");
  });

  it("does not acknowledge a failed database write", async () => {
    mockCreateMany.mockRejectedValueOnce(new Error("db down"));
    await expect(POST(makeRequest(JSON.stringify(validBody)))).rejects.toThrow("db down");
  });
});
