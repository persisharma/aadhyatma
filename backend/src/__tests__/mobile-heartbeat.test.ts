const mockUpsert = jest.fn();

jest.mock("@/lib/prisma", () => ({
  prisma: {
    deviceHeartbeat: {
      upsert: (...args: unknown[]) => mockUpsert(...args),
    },
  },
}));

import { POST } from "@/app/api/mobile/heartbeat/route";

const validHeartbeat = {
  installId: "vd-install-123",
  platform: "ios",
  appVersion: "1.5.7",
  notifPermission: "granted",
  notifCanAskAgain: true,
  alarmEnabled: true,
  alarmCount: 2,
  dayKey: "2026-12-07",
};

function makeRequest(body: string, apiKey = "test-device-registration-key"): Request {
  return new Request("http://localhost/api/mobile/heartbeat", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${apiKey}`,
    },
    body,
  });
}

describe("POST /api/mobile/heartbeat", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    process.env.DEVICE_REGISTRATION_API_KEY = "test-device-registration-key";
    mockUpsert.mockResolvedValue({});
  });

  afterAll(() => {
    delete process.env.DEVICE_REGISTRATION_API_KEY;
  });

  it("fails closed when the shared service key is not configured", async () => {
    delete process.env.DEVICE_REGISTRATION_API_KEY;
    const response = await POST(makeRequest(JSON.stringify(validHeartbeat)));
    expect(response.status).toBe(503);
    expect(mockUpsert).not.toHaveBeenCalled();
  });

  it("requires the configured static API key", async () => {
    const noKey = new Request("http://localhost/api/mobile/heartbeat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(validHeartbeat),
    });
    expect((await POST(noKey)).status).toBe(401);
    expect((await POST(makeRequest(JSON.stringify(validHeartbeat), "wrong"))).status)
      .toBe(401);
    expect(mockUpsert).not.toHaveBeenCalled();
  });

  it("rejects invalid JSON and oversized bodies", async () => {
    expect((await POST(makeRequest("{"))).status).toBe(400);
    expect(
      (await POST(makeRequest(JSON.stringify({ installId: "x".repeat(1024 * 1024) })))).status
    ).toBe(413);
    expect(mockUpsert).not.toHaveBeenCalled();
  });

  it.each([
    ["installId", { installId: " " }],
    ["installId control character", { installId: "bad\nvalue" }],
    ["installId length", { installId: "x".repeat(256) }],
    ["platform", { platform: "web" }],
    ["appVersion", { appVersion: " " }],
    ["notification permission", { notifPermission: "provisional" }],
    ["notifCanAskAgain", { notifCanAskAgain: "true" }],
    ["alarmEnabled", { alarmEnabled: 1 }],
    ["negative alarmCount", { alarmCount: -1 }],
    ["fractional alarmCount", { alarmCount: 1.5 }],
    ["excessive alarmCount", { alarmCount: 10_001 }],
    ["dayKey format", { dayKey: "07-12-2026" }],
    ["invalid calendar date", { dayKey: "2026-02-30" }],
  ])("rejects invalid %s", async (_label, override) => {
    const response = await POST(
      makeRequest(JSON.stringify({ ...validHeartbeat, ...override }))
    );
    expect(response.status).toBe(400);
    expect(mockUpsert).not.toHaveBeenCalled();
  });

  it("upserts by install and local day before acknowledging", async () => {
    const response = await POST(makeRequest(JSON.stringify(validHeartbeat)));
    expect(mockUpsert).toHaveBeenCalledWith({
      where: {
        installId_dayKey: {
          installId: "vd-install-123",
          dayKey: "2026-12-07",
        },
      },
      create: { ...validHeartbeat },
      update: {
        platform: "ios",
        appVersion: "1.5.7",
        notifPermission: "granted",
        notifCanAskAgain: true,
        alarmEnabled: true,
        alarmCount: 2,
      },
    });
    expect(response.status).toBe(204);
    expect(await response.text()).toBe("");
  });

  it("does not acknowledge a failed database write", async () => {
    mockUpsert.mockRejectedValueOnce(new Error("database unavailable"));
    await expect(POST(makeRequest(JSON.stringify(validHeartbeat))))
      .rejects.toThrow("database unavailable");
  });
});
