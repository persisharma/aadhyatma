import crypto from "crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { BodyTooLargeError, readJsonBody } from "@/lib/request-validation";

const MAX_INSTALL_ID_LENGTH = 255;
const MAX_APP_VERSION_LENGTH = 64;
const MAX_ALARM_COUNT = 10_000;
const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f]/;
const DAY_KEY = /^\d{4}-\d{2}-\d{2}$/;
const PLATFORMS = new Set(["ios", "android"]);
const NOTIFICATION_PERMISSIONS = new Set([
  "granted",
  "denied",
  "undetermined",
]);

type HeartbeatBody = {
  installId?: unknown;
  androidAlias?: unknown;
  platform?: unknown;
  appVersion?: unknown;
  notifPermission?: unknown;
  notifCanAskAgain?: unknown;
  alarmEnabled?: unknown;
  alarmCount?: unknown;
  dayKey?: unknown;
};

function credentialsMatch(provided: string, expected: string): boolean {
  const providedHash = crypto.createHash("sha256").update(provided).digest();
  const expectedHash = crypto.createHash("sha256").update(expected).digest();
  return crypto.timingSafeEqual(providedHash, expectedHash);
}

function isPrintableString(value: unknown, maxLength: number): value is string {
  return (
    typeof value === "string" &&
    value.length > 0 &&
    value.length <= maxLength &&
    !CONTROL_CHARACTERS.test(value)
  );
}

function isValidDayKey(value: unknown): value is string {
  if (typeof value !== "string" || !DAY_KEY.test(value)) return false;

  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export async function POST(req: Request) {
  const configuredKey = process.env.DEVICE_REGISTRATION_API_KEY;
  if (!configuredKey) {
    return NextResponse.json(
      { error: "Device heartbeat is not configured" },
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
      { error: "Request body must be an object" },
      { status: 400 }
    );
  }

  const heartbeat = body as HeartbeatBody;
  const installId =
    typeof heartbeat.installId === "string"
      ? heartbeat.installId.trim()
      : heartbeat.installId;
  const appVersion =
    typeof heartbeat.appVersion === "string"
      ? heartbeat.appVersion.trim()
      : heartbeat.appVersion;

  if (!isPrintableString(installId, MAX_INSTALL_ID_LENGTH)) {
    return NextResponse.json(
      { error: `installId must be 1-${MAX_INSTALL_ID_LENGTH} printable characters` },
      { status: 400 }
    );
  }
  if (typeof heartbeat.platform !== "string" || !PLATFORMS.has(heartbeat.platform)) {
    return NextResponse.json(
      { error: 'platform must be "ios" or "android"' },
      { status: 400 }
    );
  }
  if (!isPrintableString(appVersion, MAX_APP_VERSION_LENGTH)) {
    return NextResponse.json(
      { error: `appVersion must be 1-${MAX_APP_VERSION_LENGTH} printable characters` },
      { status: 400 }
    );
  }
  if (
    typeof heartbeat.notifPermission !== "string" ||
    !NOTIFICATION_PERMISSIONS.has(heartbeat.notifPermission)
  ) {
    return NextResponse.json(
      { error: 'notifPermission must be "granted", "denied", or "undetermined"' },
      { status: 400 }
    );
  }
  if (typeof heartbeat.notifCanAskAgain !== "boolean") {
    return NextResponse.json(
      { error: "notifCanAskAgain must be a boolean" },
      { status: 400 }
    );
  }
  if (typeof heartbeat.alarmEnabled !== "boolean") {
    return NextResponse.json(
      { error: "alarmEnabled must be a boolean" },
      { status: 400 }
    );
  }
  if (
    typeof heartbeat.alarmCount !== "number" ||
    !Number.isInteger(heartbeat.alarmCount) ||
    heartbeat.alarmCount < 0 ||
    heartbeat.alarmCount > MAX_ALARM_COUNT
  ) {
    return NextResponse.json(
      { error: `alarmCount must be an integer from 0-${MAX_ALARM_COUNT}` },
      { status: 400 }
    );
  }
  if (!isValidDayKey(heartbeat.dayKey)) {
    return NextResponse.json(
      { error: "dayKey must be a valid YYYY-MM-DD calendar date" },
      { status: 400 }
    );
  }

  const { androidAlias } = heartbeat;
  if (androidAlias !== undefined && (
    heartbeat.platform !== "android" || !installId.startsWith("vd-") ||
    installId.startsWith("vd-d-") || typeof androidAlias !== "string" ||
    !/^vd-d-[a-z0-9]{3,14}$/.test(androidAlias)
  )) {
    return NextResponse.json({ error: "Invalid Android alias" }, { status: 400 });
  }

  const snapshot = {
    platform: heartbeat.platform,
    appVersion,
    notifPermission: heartbeat.notifPermission,
    notifCanAskAgain: heartbeat.notifCanAskAgain,
    alarmEnabled: heartbeat.alarmEnabled,
    alarmCount: heartbeat.alarmCount,
  };

  const writeHeartbeat = prisma.deviceHeartbeat.upsert({
    where: {
      installId_dayKey: {
        installId,
        dayKey: heartbeat.dayKey,
      },
    },
    create: {
      installId,
      dayKey: heartbeat.dayKey,
      ...snapshot,
    },
    update: snapshot,
  });

  if (androidAlias) {
    await prisma.$transaction([
      writeHeartbeat,
      prisma.$executeRaw`
        INSERT INTO "AnalyticsInstall" ("installId", "platform", "firstDay", "androidAlias")
        VALUES (${installId}, 'android', ${heartbeat.dayKey}, ${androidAlias})
        ON CONFLICT ("installId", "platform") DO UPDATE
        SET "androidAlias" = EXCLUDED."androidAlias",
            "firstDay" = LEAST("AnalyticsInstall"."firstDay", EXCLUDED."firstDay")
        WHERE "AnalyticsInstall"."androidAlias" IS NULL
      `,
    ]);
  } else {
    await writeHeartbeat;
  }

  return new NextResponse(null, { status: 204 });
}
