import crypto from "crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { BodyTooLargeError, readJsonBody } from "@/lib/request-validation";
import { parseEventsBatch, summariseRejections } from "@/lib/eventTaxonomy";

function credentialsMatch(provided: string, expected: string): boolean {
  const providedHash = crypto.createHash("sha256").update(provided).digest();
  const expectedHash = crypto.createHash("sha256").update(expected).digest();
  return crypto.timingSafeEqual(providedHash, expectedHash);
}

export async function POST(req: Request) {
  const configuredKey = process.env.DEVICE_REGISTRATION_API_KEY;
  if (!configuredKey) {
    return NextResponse.json(
      { error: "Event ingest is not configured" },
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

  const parsed = parseEventsBatch(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  if (parsed.rows.length > 0) {
    await prisma.appEvent.createMany({
      data: parsed.rows.map((row) => ({
        installId: row.installId,
        eventName: row.eventName,
        screen: row.screen,
        tab: row.tab,
        params: row.params ?? undefined,
        appVersion: row.appVersion,
        platform: row.platform,
        dayKey: row.dayKey,
        eventAt: row.eventAt,
      })),
    });
  }

  // A fully valid batch keeps the original 204 contract. A batch with skipped
  // events returns a 200 receipt accounting for every input position so the
  // client can advance without replaying already accepted siblings.
  if (parsed.rejected.length === 0) {
    return new NextResponse(null, { status: 204 });
  }

  // Aggregate only: reason + identifier-shaped event name counts, no install id.
  console.warn(
    `[events] skipped ${parsed.rejected.length}/${parsed.rows.length + parsed.rejected.length} events: ${summariseRejections(parsed.rejected)}`
  );
  return NextResponse.json(
    { accepted: parsed.rows.length, rejected: parsed.rejected },
    { status: 200 }
  );
}
