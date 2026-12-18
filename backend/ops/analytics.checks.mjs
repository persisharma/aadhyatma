import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
// Historical regression only. This file runs exclusively against in-memory PGlite.
const KEEP_DAYS = 30;

const pruneSql = `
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

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const reports = read('./analytics.sql');

test('pruning preserves first observations and reports Android aliases once', async () => {
  const db = new PGlite();
  try {
    for (const migration of [
      '20261026120000_add_device_heartbeat',
      '20261208000000_add_app_event_and_install',
      '20261214000000_add_analytics_install',
    ]) {
      await db.exec(read('../prisma/migrations/' + migration + '/migration.sql'));
    }
    const event = (id, age) => db.query(`
      INSERT INTO "AppEvent" ("installId", "platform", "eventName", "appVersion", "dayKey", "eventAt")
      VALUES ($1, 'android', 'app_open', 'test', to_char(CURRENT_DATE - $2::int, 'YYYY-MM-DD'), now())
    `, [id, age]);
    const heartbeat = (id, age) => db.query(`
      INSERT INTO "DeviceHeartbeat" ("installId", "dayKey", "platform", "appVersion",
        "notifPermission", "notifCanAskAgain", "alarmEnabled", "alarmCount", "updatedAt")
      VALUES ($1, to_char(CURRENT_DATE - $2::int, 'YYYY-MM-DD'), 'android', 'test',
        'denied', false, false, 0, now())
    `, [id, age]);
    await event('vd-old', 40);
    await heartbeat('vd-old', 35);
    await event('vd-events-only', 30);
    await heartbeat('vd-heartbeat-only', 31);
    await event('vd-recent', 29);
    await event('vd-recent', 28);
    await event('vd-recent', 22);
    await db.exec(`INSERT INTO "AnalyticsInstall" VALUES
      ('vd-old', 'android', to_char(CURRENT_DATE - 35, 'YYYY-MM-DD'), 'vd-d-123456')`);
    const prune = async () => (await db.query(pruneSql, [KEEP_DAYS])).rows[0];
    const counts = await prune();
    assert.equal(Number(counts.events), 2);
    assert.equal(Number(counts.heartbeats), 2);
    assert.equal(Number((await prune()).events), 0);
    await event('vd-old', 0);
    await event('vd-d-123456', 0);
    await heartbeat('vd-old', 0);
    await heartbeat('vd-d-123456', 0);
    await heartbeat('vd-heartbeat-only', 0);
    await event('vd-events-only', 0);
    const results = await db.exec(reports);
    const report = name => results.find(result => result.fields.some(field => field.name === name)).rows;
    assert.equal(Number(report('daily_active_installs')[0].daily_active_installs), 2);
    assert.equal(Number(report('dau')[0].dau), 2);
    assert.equal(Number(report('dau')[0].mau), 3);
    const firstDays = report('first_seen_installs');
    assert.equal(firstDays.length, 4);
    const { rows: dates } = await db.query(`
      SELECT to_char(CURRENT_DATE - age, 'YYYY-MM-DD') AS day FROM unnest(ARRAY[29,30,31,40]) age
    `);
    assert.deepEqual(firstDays.map(row => row.dayKey), dates.map(row => row.day));
    const cohorts = report('cohort_size');
    assert.equal(cohorts.length, 1);
    assert.equal(Number(cohorts[0].cohort_size), 1);
    assert.equal(Number(cohorts[0].day1), 1);
    assert.equal(Number(cohorts[0].day7), 1);
    await event('late', 60);
    await db.exec(`ALTER TABLE "AnalyticsInstall" ADD CONSTRAINT fail_archive CHECK ("installId" <> 'late')`);
    await assert.rejects(prune(), /fail_archive/);
    assert.equal((await db.query(`SELECT 1 FROM "AppEvent" WHERE "installId" = 'late'`)).rows.length, 1);
  } finally {
    await db.close();
  }
});
