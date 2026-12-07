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

  it("rejects a disallowed event or param without writing", async () => {
    expect(
      (await POST(makeRequest(JSON.stringify({ ...validBody, events: [{ name: "evil", dayKey: "2026-12-07" }] })))).status
    ).toBe(400);
    expect(
      (await POST(makeRequest(JSON.stringify({ ...validBody, events: [{ name: "screen_view", dayKey: "2026-12-07", params: { email: "a@b.c" } }] })))).status
    ).toBe(400);
    expect(mockCreateMany).not.toHaveBeenCalled();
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
