import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync, readdirSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { cli, pressure, inspectDays, archive, transaction, connectionRole } from './prune-analytics.mjs';

test('default and explicit check are read only, other arguments fail before connecting', async () => {
  const calls = [];
  const run = (mode) => {
    calls.push(mode);
    return { ready: true };
  };
  for (const args of [[], ['check'], ['archive']]) assert.ok((await cli(args, run)).ready);
  for (const args of [['prune'], ['--force'], ['archive', ''], ['check', '--days=1'], ['']])
    assert.equal((await cli(args, run)).ready, false);
  assert.deepEqual(calls, ['check', 'check', 'archive']);
  assert.doesNotMatch(
    JSON.stringify(
      await cli([], () => {
        throw Error('secret');
      }),
    ),
    /secret/,
  );
});

test('pressure uses exact bytes, never compute, and only fresh complete samples', () => {
  const sample = { used: '699', limit: '1000', complete: true, age: 0 };
  for (const [used, expected] of [
    [699, 'NORMAL'],
    [700, 'WARNING'],
    [799, 'WARNING'],
    [800, 'HIGH'],
    [899, 'HIGH'],
    [900, 'CRITICAL'],
    [1100, 'CRITICAL'],
  ])
    assert.equal(pressure({ ...sample, used: String(used) }).level, expected);
  for (const input of [
    {},
    { compute: 100 },
    ...[
      { age: 61 },
      { age: -1 },
      { complete: false },
      { limit: '0' },
      { used: null },
      { limit: '1e3' },
      { used: '-5' },
    ].map((item) => ({ ...sample, ...item })),
  ])
    assert.deepEqual(pressure(input), { level: 'UNKNOWN' });
});

test('mixed sources, duplicate keys, replay, exact boundaries and alias preservation', async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  const root = new URL('../prisma/migrations/', import.meta.url);
  for (const m of readdirSync(root)
    .filter((name) => /^\d/.test(name))
    .sort())
    await db.exec(readFileSync(new URL(m + '/migration.sql', root), 'utf8'));
  const query = async (sql, ...p) => (await db.query(sql, p)).rows;
  const execute = async (sql, ...p) => (p.length ? db.query(sql, p) : db.exec(sql));
  const day = '2026-12-17';
  await execute(`SET TIME ZONE 'Pacific/Kiritimati';
    INSERT INTO "AppEvent" ("installId","dayKey",platform,"appVersion","eventName","eventAt")
    SELECT i::text,'2026-11-16','android','1','app_open',now() FROM generate_series(1,226) i;
    INSERT INTO "DeviceHeartbeat" SELECT i::text,'2026-11-17','android','1','granted',false,false,0,now(),now()
      FROM generate_series(97,311) i;
    INSERT INTO "AnalyticsInstall" VALUES ('1','android','2026-12-01','alias'),('2','android','0001-01-01',null)`);
  const before = await inspectDays(query, day);
  assert.deepEqual(
    [before.events, before.heartbeats, before.pairs, before.withoutLater, before.missing],
    [226, 0, 226, 96, 225],
  );
  await execute(`INSERT INTO "DeviceHeartbeat" SELECT '1','2026-11-15','android','1','denied',false,false,0,now(),now();
    INSERT INTO "AppEvent" ("installId","dayKey",platform,"appVersion","eventName","eventAt")
    VALUES ('1','2026-11-16','ios','1','app_open',now()),('1','9999-12-31','android','1','app_open',now()),
    ('1','2026-11-18','ios','1','app_open',now())`);
  const expected = await inspectDays(query, day);
  assert.deepEqual(
    [expected.pairs, expected.future, expected.withoutLater, expected.oldest],
    [227, 1, 96, '2026-11-15'],
  );
  for (let i = 0; i < 2; i++) {
    await execute('BEGIN');
    await archive(query, execute, day, 100000000);
    await execute('COMMIT');
    assert.deepEqual(await inspectDays(query, day), { ...expected, missing: 0 });
  }
  assert.deepEqual(
    await query(`SELECT "firstDay","androidAlias" FROM "AnalyticsInstall"
    WHERE platform='android' AND "installId" IN ('1','2') ORDER BY "installId"`),
    [
      { firstDay: '2026-11-15', androidAlias: 'alias' },
      { firstDay: '0001-01-01', androidAlias: null },
    ],
  );
  await assert.rejects(archive(query, execute, day, 1));
  for (const mutation of [
    `UPDATE "AnalyticsInstall" SET "androidAlias"='bad'`,
    `UPDATE "DeviceHeartbeat" SET "alarmCount"=42`,
    `UPDATE "AppEvent" SET "eventName"='bad'`,
  ]) {
    await execute('BEGIN');
    await assert.rejects(
      archive(
        query,
        async (sql, ...p) => {
          await execute(sql, ...p);
          if (sql.includes('ON CONFLICT')) await execute(mutation);
        },
        day,
        100000000,
      ),
      /reconciliation/,
    );
    await execute('ROLLBACK');
  }
  for (const bad of ['0000-01-01', '2023-02-29', '2024-13-01', '1234-04-31', '2024-02-01\n']) {
    await execute('BEGIN');
    await query('UPDATE "AnalyticsInstall" SET "firstDay"=$1', bad);
    await assert.rejects(inspectDays(query, day), (e) => e.invalid?.archive === 227);
    await execute('ROLLBACK');
  }
});

test('target binding rejects overridden options, roles and schema', async () => {
  const policy = {
    database: 'fixture',
    endpoint: 'primary.example',
    runtime: 'runtime',
    archive: 'archive',
  };
  const url =
    'postgresql://runtime@primary.example/fixture?schema=public&sslmode=require&sslaccept=strict&connect_timeout=3';
  assert.equal(connectionRole(policy, url), 'runtime');
  assert.equal(connectionRole(policy, url.replace('runtime', 'archive')), 'archive');
  for (const changed of [
    url + '&options=bad',
    url.replace('primary', 'replica'),
    url.replace('public', 'other'),
    url.replace('runtime', 'owner'),
    url.replace('require', 'disable'),
    url.replace('sslaccept=strict&', ''),
    url.replace('strict', 'accept_invalid_certs'),
    url.replace('fixture', 'other'),
  ])
    assert.throws(() => connectionRole(policy, changed));
  await assert.rejects(
    transaction(null, 'archive', { kind: 'archive', drained: true, expires: 0 }),
    /authorization/,
  );
  assert.doesNotMatch(
    JSON.stringify(
      await cli([], () => {
        throw { reason: 'secret', invalid: 'secret' };
      }),
    ),
    /secret/,
  );
});

test('executable denies old commands and missing independent permit without a DB', async () => {
  const { spawnSync } = await import('node:child_process');
  const { fileURLToPath } = await import('node:url');
  const result = spawnSync(
    process.execPath,
    [fileURLToPath(new URL('./prune-analytics.mjs', import.meta.url)), 'prune'],
    { env: {}, encoding: 'utf8' },
  );
  assert.equal(result.status, 1);
  assert.deepEqual(JSON.parse(result.stdout), { ready: false, reason: 'invalid_mode' });
  const { configuredRun } = await import('./prune-analytics.mjs');
  const url =
    'postgresql://archive@primary.example/fixture?schema=public&sslmode=require&sslaccept=strict&connect_timeout=3';
  const policy = {
    id: 'target',
    database: 'fixture',
    endpoint: 'primary.example',
    runtime: 'runtime',
    archive: 'archive',
  };
  const read = (path) => JSON.stringify(path.includes('target.json') ? policy : { target: 'other' });
  await assert.rejects(configuredRun('archive', read, url), /target/);
  await assert.rejects(
    configuredRun('archive', () => JSON.stringify({ ...policy, target: 'target' }), url),
    /authorization/,
  );
});
