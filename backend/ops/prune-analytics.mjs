// Nightly retention prune for Vedansh analytics.
//
// Keeps KEEP_DAYS of AppEvent + DeviceHeartbeat and deletes older rows. The
// analytics DB is a short-window funnel/debug store, not a long-term warehouse
// (owner decision 2026-12-13), and the Neon instance is shared with Maxify — so
// this caps growth. Own tables ONLY; it never touches Maxify data.
//
// Deployed on the Oracle VM at ~/vedansh-ops/prune-analytics.mjs and run by cron:
//   30 2 * * * /usr/bin/node /home/ubuntu/vedansh-ops/prune-analytics.mjs >> ~/vedansh-ops/prune-analytics.log 2>&1
// It reads DATABASE_URL from /opt/maxify/.env (same env the metrics service uses)
// and the generated Prisma client under /opt/vedansh-metrics/current/backend.
import fs from 'node:fs';

import { pathToFileURL } from 'node:url';

export const KEEP_DAYS = 30;

export const pruneSql = `
  WITH cutoff AS (
    SELECT to_char(CURRENT_DATE - ($1::integer - 1), 'YYYY-MM-DD') AS day
  ), events AS (
    DELETE FROM "AppEvent" WHERE "dayKey" < (SELECT day FROM cutoff)
    RETURNING "installId", "platform", "dayKey"
  ), heartbeats AS (
    DELETE FROM "DeviceHeartbeat" WHERE "dayKey" < (SELECT day FROM cutoff)
    RETURNING "installId", "platform", "dayKey"
  ), archived AS (
    INSERT INTO "AnalyticsInstall" ("installId", "platform", "firstDay")
    SELECT "installId", "platform", MIN("dayKey")
    FROM (SELECT * FROM events UNION ALL SELECT * FROM heartbeats) expired
    GROUP BY "installId", "platform"
    ORDER BY "installId", "platform"
    ON CONFLICT ("installId", "platform") DO UPDATE
      SET "firstDay" = EXCLUDED."firstDay"
      WHERE EXCLUDED."firstDay" < "AnalyticsInstall"."firstDay"
  )
  SELECT (SELECT COUNT(*) FROM events) AS events,
         (SELECT COUNT(*) FROM heartbeats) AS heartbeats
`;

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  for (const line of fs.readFileSync('/opt/maxify/.env', 'utf8').split('\n')) {
    const match = line.match(/^(DATABASE_URL|DIRECT_URL)=(.*)$/);
    if (match) {
      let value = match[2].trim();
      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
      process.env[match[1]] = value;
    }
  }

  const { PrismaClient } = await import(
    '/opt/vedansh-metrics/current/backend/node_modules/@prisma/client/default.js'
  );
  const prisma = new PrismaClient();
  const stamp = new Date().toISOString();
  try {
    const [counts] = await prisma.$queryRawUnsafe(pruneSql, KEEP_DAYS);
    console.log(`${stamp} prune keep=${KEEP_DAYS}d AppEvent_deleted=${counts.events} DeviceHeartbeat_deleted=${counts.heartbeats}`);
  } catch (error) {
    console.error(`${stamp} prune ERROR ${error.message}`);
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}
