import crypto from "crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { BodyTooLargeError, readJsonBody } from "@/lib/request-validation";

const MAX_DEVICE_IDS = 100;
const MAX_DEVICE_ID_LENGTH = 255;
const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f]/;

function credentialsMatch(provided: string, expected: string): boolean {
  const providedHash = crypto.createHash("sha256").update(provided).digest();
  const expectedHash = crypto.createHash("sha256").update(expected).digest();
  return crypto.timingSafeEqual(providedHash, expectedHash);
}

export async function POST(req: Request) {
  const configuredKey = process.env.DEVICE_REGISTRATION_API_KEY;
  if (!configuredKey) {
    return NextResponse.json(
      { error: "Device registration is not configured" },
      { status: 503 }
    );
  }

  const authorization = req.headers.get("authorization");
  const providedKey = authorization?.startsWith("Bearer ")
    ? authorization.slice("Bearer ".length)
    : "";
  if (!providedKey || !credentialsMatch(providedKey, configuredKey)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await readJsonBody(req);
  } catch (error) {
    if (error instanceof BodyTooLargeError) {
      return NextResponse.json(
        { error: "Request body too large. Maximum size is 1 MB." },
        { status: 413 }
      );
    }
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json(
      { error: "Request body must be an object containing deviceIds" },
      { status: 400 }
    );
  }

  const deviceIds = (body as { deviceIds?: unknown }).deviceIds;
  if (!Array.isArray(deviceIds) || deviceIds.length === 0) {
    return NextResponse.json(
      { error: "deviceIds must be a non-empty array" },
      { status: 400 }
    );
  }
  if (deviceIds.length > MAX_DEVICE_IDS) {
    return NextResponse.json(
      { error: `A maximum of ${MAX_DEVICE_IDS} device IDs may be submitted at once` },
      { status: 400 }
    );
  }

  const normalizedIds: string[] = [];
  for (const value of deviceIds) {
    if (typeof value !== "string") {
      return NextResponse.json(
        { error: "Every device ID must be a string" },
        { status: 400 }
      );
    }

    const deviceId = value.trim();
    if (
      deviceId.length === 0 ||
      deviceId.length > MAX_DEVICE_ID_LENGTH ||
      CONTROL_CHARACTERS.test(deviceId)
    ) {
      return NextResponse.json(
        {
          error: `Every device ID must be 1-${MAX_DEVICE_ID_LENGTH} printable characters`,
        },
        { status: 400 }
      );
    }
    normalizedIds.push(deviceId);
  }

  const uniqueIds = [...new Set(normalizedIds)];
  const requireLink = req.headers.get("x-vedansh-install-link") === "required";
  const registration = body as { installId?: unknown; platform?: unknown; pushToken?: unknown };
  const installId = typeof registration.installId === "string" ? registration.installId.trim() : "";
  const explicitToken =
    typeof registration.pushToken === "string" ? registration.pushToken.trim() : "";
  const hasInstallId = installId.length > 0 && installId.length <= MAX_DEVICE_ID_LENGTH;
  if (requireLink && (
    !hasInstallId || CONTROL_CHARACTERS.test(installId) || !uniqueIds.includes(explicitToken)
  )) {
    return NextResponse.json(
      { error: "A linked registration needs an installId and a pushToken in deviceIds" },
      { status: 400 }
    );
  }

  const result = await prisma.deviceRegistration.createMany({
    data: uniqueIds.map((deviceId) => ({ deviceId })),
    skipDuplicates: true,
  });

  if (hasInstallId) {
    const rawPlatform = registration.platform;
    const platform =
      rawPlatform === "ios" || rawPlatform === "android" ? rawPlatform : null;
    const pushToken = explicitToken || uniqueIds[0];
    try {
      await prisma.install.upsert({
        select: { installId: true },
        where: { installId },
        create: { installId, pushToken, platform },
        update: { pushToken, platform },
      });
    } catch {
      // Released clients acknowledge only DeviceRegistration. Opted-in callers can
      // safely replay the same token after the legacy insert has committed.
      if (requireLink) {
        return NextResponse.json({ error: "Install link unavailable" }, { status: 503 });
      }
    }
  }

  return NextResponse.json({
    ok: true,
    submitted: deviceIds.length,
    accepted: uniqueIds.length,
    created: result.count,
    duplicatesInRequest: deviceIds.length - uniqueIds.length,
    alreadyRegistered: uniqueIds.length - result.count,
  });
}
