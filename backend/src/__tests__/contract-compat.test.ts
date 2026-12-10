/**
 * API backward-compatibility gate.
 *
 * Replays the frozen v1 request payloads (what released app builds send) against
 * the live route handlers and asserts each is still ACCEPTED (non-4xx). If a
 * change tightens validation, removes a field, or renames something so an old
 * client's request would now be rejected, this fails — and the change must ship
 * as `/api/mobile/v2/...` instead, leaving v1 intact.
 */
const mockPrisma = {
  deviceHeartbeat: { upsert: jest.fn() },
  deviceRegistration: { createMany: jest.fn() },
  install: { upsert: jest.fn() },
  appEvent: { createMany: jest.fn() },
};

jest.mock("@/lib/prisma", () => ({ prisma: mockPrisma }));

import { POST as heartbeatPOST } from "@/app/api/mobile/heartbeat/route";
import { POST as devicesPOST } from "@/app/api/mobile/devices/route";
import { POST as eventsPOST } from "@/app/api/mobile/events/route";
import v1 from "../../contract/v1-payloads.json";

const KEY = "test-key";

function request(body: unknown): Request {
  return new Request("http://localhost/x", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${KEY}` },
    body: JSON.stringify(body),
  });
}

describe("v1 contract compatibility", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    process.env.DEVICE_REGISTRATION_API_KEY = KEY;
    mockPrisma.deviceHeartbeat.upsert.mockResolvedValue({});
    mockPrisma.deviceRegistration.createMany.mockResolvedValue({ count: 1 });
    mockPrisma.install.upsert.mockResolvedValue({});
    mockPrisma.appEvent.createMany.mockResolvedValue({ count: 2 });
  });

  afterAll(() => {
    delete process.env.DEVICE_REGISTRATION_API_KEY;
  });

  it("still accepts the frozen v1 heartbeat payload", async () => {
    const res = await heartbeatPOST(request(v1.heartbeat));
    expect(res.status).toBeLessThan(400);
    expect(mockPrisma.deviceHeartbeat.upsert).toHaveBeenCalled();
  });

  it("still accepts the frozen v1 devices payload", async () => {
    const res = await devicesPOST(request(v1.devices));
    expect(res.status).toBeLessThan(400);
    expect(mockPrisma.deviceRegistration.createMany).toHaveBeenCalled();
  });

  it("still accepts the frozen v1 events payload", async () => {
    const res = await eventsPOST(request(v1.events));
    expect(res.status).toBeLessThan(400);
    expect(mockPrisma.appEvent.createMany).toHaveBeenCalled();
  });

  it("never 4xxs a batch over a bad event: keeps the valid ones (partial acceptance)", async () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    const res = await eventsPOST(request(v1.events_partial));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ accepted: 2, rejected: [{ index: 1 }, { index: 2 }] });
    expect(mockPrisma.appEvent.createMany.mock.calls[0][0].data).toHaveLength(2);
    warn.mockRestore();
  });
});
