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

const KEEP_DAYS = 30;

for (const line of fs.readFileSync('/opt/maxify/.env', 'utf8').split('\n')) {
  const m = line.match(/^(DATABASE_URL|DIRECT_URL)=(.*)$/);
  if (m) {
    let v = m[2].trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    process.env[m[1]] = v;
  }
}

const { PrismaClient } = await import(
  '/opt/vedansh-metrics/current/backend/node_modules/@prisma/client/default.js'
);
const p = new PrismaClient();
const stamp = new Date().toISOString();
try {
  const ev = await p.$executeRawUnsafe(
    `DELETE FROM "AppEvent" WHERE "dayKey" < to_char(CURRENT_DATE - ${KEEP_DAYS}, 'YYYY-MM-DD')`
  );
  const hb = await p.$executeRawUnsafe(
    `DELETE FROM "DeviceHeartbeat" WHERE "dayKey" < to_char(CURRENT_DATE - ${KEEP_DAYS}, 'YYYY-MM-DD')`
  );
  console.log(`${stamp} prune keep=${KEEP_DAYS}d AppEvent_deleted=${ev} DeviceHeartbeat_deleted=${hb}`);
} catch (e) {
  console.error(`${stamp} prune ERROR ${e.message}`);
  process.exitCode = 1;
} finally {
  await p.$disconnect();
}
