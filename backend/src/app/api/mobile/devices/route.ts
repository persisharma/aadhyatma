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
  const result = await prisma.deviceRegistration.createMany({
    data: uniqueIds.map((deviceId) => ({ deviceId })),
    skipDuplicates: true,
  });

  // Additive: link the anonymous install to its push token so we can push-target
  // by behaviour. Old behaviour is unchanged; this only writes the new Install
  // table when the client includes installId. Never fails the request.
  const rawInstallId = (body as { installId?: unknown }).installId;
  const installId =
    typeof rawInstallId === "string" ? rawInstallId.trim() : undefined;
  if (installId && installId.length > 0 && installId.length <= MAX_DEVICE_ID_LENGTH) {
    const rawPlatform = (body as { platform?: unknown }).platform;
    const platform =
      rawPlatform === "ios" || rawPlatform === "android" ? rawPlatform : null;
    const rawPushToken = (body as { pushToken?: unknown }).pushToken;
    const pushToken =
      typeof rawPushToken === "string" && rawPushToken.trim().length > 0
        ? rawPushToken.trim()
        : uniqueIds[0] ?? null;
    try {
      await prisma.install.upsert({
        where: { installId },
        create: { installId, pushToken, platform },
        update: { pushToken, platform },
      });
    } catch {
      // Never let the identity link break device registration.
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
