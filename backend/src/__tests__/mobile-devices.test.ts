import v1 from "../../contract/v1-payloads.json";

const mockCreateMany = jest.fn();
const mockUpsert = jest.fn();

jest.mock("@/lib/prisma", () => ({
  prisma: {
    install: { upsert: (...args: unknown[]) => mockUpsert(...args) },
    deviceRegistration: {
      createMany: (...args: unknown[]) => mockCreateMany(...args),
    },
  },
}));

import { POST } from "@/app/api/mobile/devices/route";

function makeRequest(body: string, apiKey = "test-device-registration-key"): Request {
  return new Request("http://localhost/api/mobile/devices", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${apiKey}`,
    },
    body,
  });
}

describe("POST /api/mobile/devices", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    process.env.DEVICE_REGISTRATION_API_KEY = "test-device-registration-key";
    mockCreateMany.mockResolvedValue({ count: 0 });
  });

  afterAll(() => {
    delete process.env.DEVICE_REGISTRATION_API_KEY;
  });

  it("fails closed when the service API key is not configured", async () => {
    delete process.env.DEVICE_REGISTRATION_API_KEY;
    const response = await POST(makeRequest(JSON.stringify({ deviceIds: ["device-1"] })));
    expect(response.status).toBe(503);
    expect(mockCreateMany).not.toHaveBeenCalled();
  });

  it("requires the configured static API key", async () => {
    const noKey = new Request("http://localhost/api/mobile/devices", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ deviceIds: ["device-1"] }),
    });
    expect((await POST(noKey)).status).toBe(401);
    expect(
      (await POST(makeRequest(JSON.stringify({ deviceIds: ["device-1"] }), "wrong-key"))).status
    ).toBe(401);
    expect(mockCreateMany).not.toHaveBeenCalled();
  });

  it("rejects invalid JSON and oversized bodies", async () => {
    expect((await POST(makeRequest("{"))).status).toBe(400);
    expect(
      (await POST(makeRequest(JSON.stringify({ deviceIds: ["x".repeat(1024 * 1024)] })))).status
    ).toBe(413);
    expect(mockCreateMany).not.toHaveBeenCalled();
  });

  it("requires a non-empty deviceIds array", async () => {
    for (const payload of [{}, { deviceIds: [] }, { deviceIds: "device-1" }]) {
      expect((await POST(makeRequest(JSON.stringify(payload)))).status).toBe(400);
    }
    expect(mockCreateMany).not.toHaveBeenCalled();
  });

  it("rejects more than 100 device IDs", async () => {
    const response = await POST(
      makeRequest(
        JSON.stringify({ deviceIds: Array.from({ length: 101 }, (_, index) => `device-${index}`) })
      )
    );
    expect(response.status).toBe(400);
    expect(mockCreateMany).not.toHaveBeenCalled();
  });

  it("rejects invalid device ID values", async () => {
    for (const deviceIds of [["valid", 123], ["   "], ["bad\nvalue"], ["x".repeat(256)]]) {
      expect((await POST(makeRequest(JSON.stringify({ deviceIds })))).status).toBe(400);
    }
    expect(mockCreateMany).not.toHaveBeenCalled();
  });

  it("normalizes and deduplicates IDs before inserting", async () => {
    mockCreateMany.mockResolvedValue({ count: 2 });
    const response = await POST(
      makeRequest(JSON.stringify({ deviceIds: [" device-1 ", "device-1", "device-2"] }))
    );
    expect(mockCreateMany).toHaveBeenCalledWith({
      data: [{ deviceId: "device-1" }, { deviceId: "device-2" }],
      skipDuplicates: true,
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      ok: true,
      submitted: 3,
      accepted: 2,
      created: 2,
      duplicatesInRequest: 1,
      alreadyRegistered: 0,
    });
  });

  it("keeps the frozen v1 acknowledgement when the install link fails", async () => {
    mockUpsert.mockRejectedValueOnce(new Error("synthetic link outage"));
    const response = await POST(makeRequest(JSON.stringify(v1.devices)));
    expect(mockUpsert).toHaveBeenCalledTimes(1);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      ok: true, submitted: 1, accepted: 1, created: 0, duplicatesInRequest: 0, alreadyRegistered: 1,
    });
  });

  it("returns a retryable status only for an explicitly required link that failed", async () => {
    mockUpsert.mockRejectedValueOnce(new Error("synthetic link outage"));
    const request = makeRequest(JSON.stringify(v1.devices));
    request.headers.set("x-vedansh-install-link", "required");
    expect((await POST(request)).status).toBe(503);
    expect(mockCreateMany).toHaveBeenCalledTimes(1);
    expect(mockUpsert).toHaveBeenCalledTimes(1);
  });

  it("requires a usable installId and a registered token for the opted-in link", async () => {
    for (const overrides of [
      { installId: "" },
      { installId: "a".repeat(256) },
      { installId: "a\nb" },
      { pushToken: undefined },
      { pushToken: "unregistered" },
    ]) {
      const request = makeRequest(JSON.stringify({ ...v1.devices, ...overrides }));
      request.headers.set("x-vedansh-install-link", "required");
      expect((await POST(request)).status).toBe(400);
    }
    expect(mockCreateMany).not.toHaveBeenCalled();
    expect(mockUpsert).not.toHaveBeenCalled();
  });

  it("is idempotent when IDs already exist", async () => {
    const response = await POST(
      makeRequest(JSON.stringify({ deviceIds: ["device-1", "device-2"] }))
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      ok: true,
      submitted: 2,
      accepted: 2,
      created: 0,
      duplicatesInRequest: 0,
      alreadyRegistered: 2,
    });
  });
});
