const assert = require('node:assert/strict');
const fs = require('node:fs');
const { PrismaClient } = require('@prisma/client');
const socket = process.argv[2];
assert.match(socket, /^\/.*\/vr\.[A-Za-z0-9]+$/);
assert.ok(fs.existsSync(socket + '/db/postmaster.pid'));
const clients = [];
function connect(user) {
  const datasourceUrl = `postgresql://${user}@localhost:55874/postgres?host=${encodeURIComponent(socket)}&schema=public&connection_limit=1`;
  const client = new PrismaClient({ datasourceUrl, log: [] });
  clients.push(client);
  return client;
}
const admin = connect('fixture');
const exec = (sql) => admin.$executeRawUnsafe(sql);
const read = (sql) => admin.$queryRawUnsafe(sql);
const runtime = connect('ingest');
const maintenance = connect('keeper');
const policy = {
  database: 'postgres',
  project: 'project_fixture',
  branch: 'branch_fixture',
  runtime: 'ingest',
  archive: 'keeper',
  drained: true,
  expires: Date.now() + 120000,
  tempBytes: 100000000,
};
async function initialize() {
  await exec("SET TIME ZONE 'UTC'");
  for (const m of fs
    .readdirSync('prisma/migrations')
    .filter((n) => /^\d/.test(n))
    .sort()) {
    const sql = fs.readFileSync(`prisma/migrations/${m}/migration.sql`, 'utf8').replace(/--.*/g, '');
    for (const statement of sql.split(';')) if (statement.trim()) await exec(statement);
  }
  for (const sql of [
    'CREATE ROLE ingest LOGIN',
    'CREATE ROLE keeper LOGIN',
    'GRANT TEMP ON DATABASE postgres TO keeper',
    'GRANT USAGE,SELECT ON SEQUENCE "AppEvent_id_seq" TO ingest',
    'GRANT INSERT ("deviceId","createdAt") ON "DeviceRegistration" TO ingest',
    'GRANT INSERT ("installId","eventName",screen,tab,params,"appVersion",platform,"dayKey","eventAt","receivedAt") ON "AppEvent" TO ingest',
    'GRANT SELECT ON "AppEvent","DeviceHeartbeat","AnalyticsInstall" TO ingest,keeper',
    'GRANT INSERT, UPDATE ("firstDay","androidAlias") ON "AnalyticsInstall" TO ingest',
    'GRANT INSERT ("installId",platform,"firstDay"), UPDATE ("firstDay") ON "AnalyticsInstall" TO keeper',
    'GRANT INSERT ("installId","dayKey",platform,"appVersion","notifPermission","notifCanAskAgain","alarmEnabled","alarmCount","createdAt","updatedAt"), UPDATE (platform,"appVersion","notifPermission","notifCanAskAgain","alarmEnabled","alarmCount","updatedAt") ON "DeviceHeartbeat" TO ingest',
    'GRANT SELECT ("installId"), INSERT ("installId","pushToken",platform,"createdAt","updatedAt"), UPDATE ("pushToken",platform,"updatedAt") ON "Install" TO ingest',
  ])
    await exec(sql);
  policy.tables = Object.fromEntries(
    (
      await read(`SELECT relname,oid::text id FROM pg_class
    WHERE relnamespace='public'::regnamespace AND relkind='r'`)
    ).map((r) => [r.relname, r.id]),
  );
}

async function main() {
  const { transaction, cli } = await import('./prune-analytics.mjs');
  await initialize();
  const check = (client = runtime, mode = 'check') =>
    transaction(client, mode, { ...policy, kind: client === maintenance ? 'archive' : 'runtime' });
  const archive = () => check(maintenance, 'archive');
  const sequence = () => read('SELECT * FROM "AppEvent_id_seq"');
  const start = await sequence();
  assert.ok((await check()).ready);
  assert.deepEqual(await sequence(), start);
  assert.ok((await check(maintenance)).ready);
  for (const client of [runtime, maintenance]) {
    for (const table of ['AppEvent', 'DeviceHeartbeat'])
      for (const op of ['DELETE FROM', 'TRUNCATE'])
        await assert.rejects(client.$executeRawUnsafe(`${op} "${table}"`));
    await assert.rejects(client.$executeRawUnsafe('SET ROLE fixture'));
  }
  await assert.rejects(maintenance.$executeRawUnsafe('UPDATE "AnalyticsInstall" SET "androidAlias"=null'));
  await assert.rejects(maintenance.$queryRawUnsafe('SELECT * FROM "Install"'));
  await exec(`INSERT INTO "AppEvent" ("installId","dayKey",platform,"appVersion","eventName","eventAt")
    SELECT i::text,to_char(current_date-31,'YYYY-MM-DD'),'android','1','app_open',now() FROM generate_series(1,226) i`);
  await exec(`INSERT INTO "DeviceHeartbeat" SELECT i::text,to_char(current_date-30,'YYYY-MM-DD'),
    'android','1','granted',false,false,0,now(),now() FROM generate_series(97,311) i`);
  const { coverage: c } = await check();
  assert.deepEqual([c.events, c.heartbeats, c.withoutLater, c.missing], [226, 0, 96, 226]);
  await admin.$transaction(async (tx) => {
    await tx.$queryRawUnsafe('SELECT pg_try_advisory_xact_lock(671342019) AS ok');
    await assert.rejects(archive(), /busy/);
  });
  // Keep real Prisma transactions. Inject failure at a precise statement
  // boundary without granting any extra access to either application role.
  function intercept(client, hook) {
    return {
      $transaction: (work, options) =>
        client.$transaction(
          (tx) =>
            work({
              $queryRawUnsafe: (sql, ...args) => hook(sql, () => tx.$queryRawUnsafe(sql, ...args)),
              $executeRawUnsafe: (sql, ...args) => hook(sql, () => tx.$executeRawUnsafe(sql, ...args)),
            }),
          options,
        ),
    };
  }
  const simulate = (hook) =>
    transaction(intercept(maintenance, hook), 'archive', { ...policy, kind: 'archive' });
  await assert.rejects(
    simulate(async (sql, run) => {
      const result = await run();
      if (sql.includes('ON CONFLICT')) throw new Error('mid-archive');
      return result;
    }),
    /mid-archive/,
  );
  assert.equal((await check()).coverage.missing, 226);
  await assert.rejects(
    simulate((sql, run) => (sql.includes('clock_timestamp()::date') ? [{ ok: false }] : run())),
    /rollover/,
  );
  assert.equal((await check()).coverage.missing, 226);
  const storageFailure = await check(
    intercept(runtime, (sql, run) => {
      if (sql.includes('pg_database_size')) throw new Error('unavailable');
      return run();
    }),
  );
  assert.equal(storageFailure.storage.level, 'UNKNOWN');
  await assert.rejects(
    check(
      intercept(runtime, async (sql, run) => {
        const rows = await run();
        if (sql.includes('pg_is_in_recovery')) rows[0].safe = false;
        return rows;
      }),
    ),
    /target_or_role/,
  );
  await admin.$transaction(async (tx) => {
    await tx.$executeRawUnsafe('LOCK TABLE "AppEvent" IN ACCESS EXCLUSIVE MODE');
    await assert.rejects(check(), /lock timeout/);
  });
  assert.equal((await archive()).coverage.missing, 0);
  assert.equal((await archive()).coverage.missing, 0);
  assert.deepEqual(
    await read('SELECT (SELECT count(*) FROM "AppEvent")+(SELECT count(*) FROM "DeviceHeartbeat") n'),
    [{ n: 441n }],
  );
  console.log('PASS 441 retained, 226 eligible, 96 without later evidence, replay and lock contention');
  // A writer that committed after the snapshot is outside that archive. The
  // next fresh diagnostic must see the gap and prevent release on old evidence.
  let raced = false;
  await simulate(async (sql, run) => {
    const result = await run();
    if (!raced && sql.includes('ON CONFLICT')) {
      raced = true;
      await runtime.appEvent.createMany({
        data: [
          {
            installId: 'late',
            dayKey: '0001-01-01',
            platform: 'ios',
            appVersion: '1',
            eventName: 'app_open',
            eventAt: new Date(),
          },
        ],
      });
      const data = {
        installId: 'late',
        dayKey: '0001-01-01',
        platform: 'ios',
        appVersion: '1',
        notifPermission: 'granted',
        notifCanAskAgain: false,
        alarmEnabled: false,
        alarmCount: 0,
      };
      for (const alarmCount of [0, 1])
        await runtime.deviceHeartbeat.upsert({
          where: { installId_dayKey: { installId: data.installId, dayKey: data.dayKey } },
          create: data,
          update: { alarmCount },
        });
    }
    return result;
  });
  assert.ok(raced);
  assert.equal((await check()).coverage.missing, 1);
  assert.equal((await archive()).coverage.missing, 0);
  const concurrent = await check(
    intercept(runtime, async (sql, run) => {
      const result = await run();
      if (sql.includes('max(id)'))
        await connect('ingest').appEvent.createMany({
          data: [
            {
              installId: 'late',
              dayKey: '0001-01-01',
              platform: 'ios',
              appVersion: '1',
              eventName: 'app_open',
              eventAt: new Date(),
            },
          ],
        });
      return result;
    }),
  );
  assert.equal(concurrent.ready, true);
  console.log('PASS fresh recheck sees late events and upserts, concurrent allocation is safe');
  await testRoutes();
  await drift(check, archive, sequence, cli);
}
main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => Promise.all(clients.map((c) => c.$disconnect())));

async function testRoutes() {
  require('ts-node/register/transpile-only');
  const Module = require('node:module');
  const load = Module._load;
  let deny = true;
  const guarded = new Proxy(runtime, {
    get(target, key) {
      assert.ok(!deny, 'invalid payload touched database');
      return target[key];
    },
  });
  Module._load = function (id, ...args) {
    if (id === '@/lib/prisma') return { prisma: guarded };
    return load.call(this, id.startsWith('@/') ? process.cwd() + '/src/' + id.slice(2) : id, ...args);
  };
  const routes = Object.fromEntries(
    ['events', 'heartbeat', 'devices'].map((p) => [
      p,
      require('../src/app/api/mobile/' + p + '/route.ts').POST,
    ]),
  );
  Module._load = load;
  const post = (path, body, key = 'fixture', link = 'required') =>
    routes[path](
      new Request('http://localhost/', {
        method: 'POST',
        body: typeof body === 'string' ? body : JSON.stringify(body),
        headers: { authorization: 'Bearer ' + key, 'x-vedansh-install-link': link },
      }),
    );
  for (const path of Object.keys(routes)) {
    delete process.env.DEVICE_REGISTRATION_API_KEY;
    assert.equal((await post(path, '{')).status, 503);
    process.env.DEVICE_REGISTRATION_API_KEY = 'fixture';
    assert.equal((await post(path, '{', 'wrong')).status, 401);
    const response = await post(path, '{');
    assert.equal(response.status, 400);
    assert.deepEqual(await response.json(), { error: 'Invalid JSON' });
  }
  const shared = { installId: 'vd-abc', platform: 'android', appVersion: '1' };
  const heartbeat = {
    ...shared,
    androidAlias: 'vd-d-test',
    notifPermission: 'granted',
    notifCanAskAgain: true,
    alarmEnabled: true,
    alarmCount: 1,
  };
  const bad = ['0000-01-01', '2023-02-29', '2024-04-31'];
  const good = ['0001-01-01', '9999-12-31', '2024-02-29'];
  for (const dayKey of bad) assert.equal((await post('heartbeat', { ...heartbeat, dayKey })).status, 400);
  deny = false;
  for (const dayKey of [...good, good[0]])
    assert.equal((await post('heartbeat', { ...heartbeat, dayKey })).status, 204);
  const result = await (
    await post('events', {
      ...shared,
      events: [...good, ...bad].map((dayKey) => ({ name: 'app_open', dayKey })),
    })
  ).json();
  assert.equal(result.accepted, 3);
  assert.deepEqual(
    result.rejected.map((r) => r.reason),
    bad.map(() => 'invalid_day_key'),
  );
  for (const table of ['AppEvent', 'DeviceHeartbeat']) {
    const rows = await read(`SELECT "dayKey" FROM "${table}" WHERE "installId"='vd-abc'`);
    assert.deepEqual(rows.map((r) => r.dayKey).sort(), good.slice().sort());
  }
  assert.deepEqual(
    await read(`SELECT "firstDay","androidAlias" FROM "AnalyticsInstall" WHERE "installId"='vd-abc'`),
    [{ firstDay: good[0], androidAlias: 'vd-d-test' }],
  );
  assert.equal((await post('devices', { deviceIds: ['first'] }, 'fixture', '')).status, 200);
  const register = (pushToken) => post('devices', { ...shared, deviceIds: [pushToken], pushToken });
  for (const token of ['first', 'first', 'second']) assert.equal((await register(token)).status, 200);
  await exec('REVOKE UPDATE ("pushToken") ON "Install" FROM ingest');
  assert.equal((await register('third')).status, 503);
  await exec('GRANT UPDATE ("pushToken") ON "Install" TO ingest');
  assert.equal((await register('third')).status, 200);
  assert.deepEqual(await read('SELECT "pushToken" FROM "Install"'), [{ pushToken: 'third' }]);
  console.log('PASS actual devices, heartbeat, alias and event handlers under restricted grants');
}

async function drift(check, archive, sequence, cli) {
  const blocked = async (before, after, attempt = check) => {
    await exec(before);
    try {
      await assert.rejects(attempt(), undefined, before);
    } finally {
      await exec(after);
    }
  };
  for (const [table, col] of [
    ['AppEvent', 'receivedAt'],
    ['DeviceHeartbeat', 'createdAt'],
    ['Install', 'createdAt'],
    ['DeviceRegistration', 'createdAt'],
  ]) {
    const alter = `ALTER TABLE "${table}" ALTER COLUMN "${col}" `;
    await blocked(alter + 'DROP DEFAULT', alter + 'SET DEFAULT CURRENT_TIMESTAMP');
  }
  for (const grant of [
    'SELECT ON SEQUENCE "AppEvent_id_seq"',
    'USAGE ON SEQUENCE "AppEvent_id_seq"',
    'INSERT ("deviceId","createdAt") ON "DeviceRegistration"',
    'INSERT ("dayKey") ON "AppEvent"',
    'SELECT ON "DeviceHeartbeat"',
    'UPDATE ("androidAlias") ON "AnalyticsInstall"',
    'INSERT ("installId") ON "Install"',
    'SELECT ("installId") ON "Install"',
    'UPDATE ("pushToken") ON "Install"',
    'UPDATE ("alarmCount") ON "DeviceHeartbeat"',
  ]) {
    await blocked('REVOKE ' + grant + ' FROM ingest', 'GRANT ' + grant + ' TO ingest');
  }
  await exec('CREATE SCHEMA sibling');
  await exec('CREATE TABLE sibling.private_data (id bigserial PRIMARY KEY, details text)');
  await exec('GRANT USAGE ON SCHEMA sibling TO PUBLIC');
  const [{ modern }] = await read("SELECT current_setting('server_version_num')::int >= 170000 AS modern");
  for (const [role, probe] of [
    ['keeper', archive],
    ['ingest', check],
  ]) {
    for (const access of [
      ...(modern ? ['MAINTAIN ON sibling.private_data', 'MAINTAIN ON "AppEvent"'] : []),
      'DELETE ON sibling.private_data',
      'TRUNCATE ON sibling.private_data',
      'SELECT (details) ON sibling.private_data',
      'UPDATE (details) ON sibling.private_data',
      'USAGE ON SEQUENCE sibling.private_data_id_seq',
    ]) {
      await blocked('GRANT ' + access + ' TO ' + role, 'REVOKE ' + access + ' FROM ' + role, probe);
    }
  }
  await blocked(
    'GRANT DELETE ON sibling.private_data TO PUBLIC',
    'REVOKE DELETE ON sibling.private_data FROM PUBLIC',
  );
  assert.ok((await check()).ready);
  await exec('CREATE VIEW indirect AS SELECT * FROM "AppEvent"');
  await exec('CREATE VIEW nested AS SELECT * FROM indirect');
  await blocked('GRANT DELETE ON nested TO keeper', 'REVOKE DELETE ON nested FROM keeper', archive);
  await blocked(
    'GRANT UPDATE ("dayKey") ON indirect TO ingest',
    'REVOKE UPDATE ("dayKey") ON indirect FROM ingest',
  );
  await exec('DROP VIEW nested');
  await exec('DROP VIEW indirect');
  await blocked('GRANT DELETE ON "AppEvent" TO PUBLIC', 'REVOKE DELETE ON "AppEvent" FROM PUBLIC');
  await blocked('GRANT ingest TO keeper', 'REVOKE ingest FROM keeper', archive);
  await blocked(
    'GRANT UPDATE ("androidAlias") ON "AnalyticsInstall" TO keeper',
    'REVOKE UPDATE ("androidAlias") ON "AnalyticsInstall" FROM keeper',
    archive,
  );
  await blocked(
    'ALTER TABLE "AnalyticsInstall" RENAME TO gone',
    'ALTER TABLE gone RENAME TO "AnalyticsInstall"',
  );
  await blocked(
    'ALTER TABLE "AppEvent" ENABLE ROW LEVEL SECURITY',
    'ALTER TABLE "AppEvent" DISABLE ROW LEVEL SECURITY',
  );
  await blocked(
    'CREATE TABLE dependent(id bigint REFERENCES "AppEvent" ON DELETE CASCADE)',
    'DROP TABLE dependent',
    archive,
  );
  await blocked(
    'CREATE RULE unsafe AS ON INSERT TO "AppEvent" DO INSTEAD NOTHING',
    'DROP RULE unsafe ON "AppEvent"',
    archive,
  );
  await exec(`CREATE FUNCTION unsafe() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RETURN NEW; END $$`);
  await blocked(
    'CREATE TRIGGER unsafe BEFORE INSERT ON "AnalyticsInstall" FOR EACH ROW EXECUTE FUNCTION unsafe()',
    'DROP TRIGGER unsafe ON "AnalyticsInstall"',
    archive,
  );
  await exec('CREATE SEQUENCE wrong');
  await blocked(
    `ALTER TABLE "AppEvent" ALTER id SET DEFAULT nextval('wrong')`,
    `ALTER TABLE "AppEvent" ALTER id SET DEFAULT nextval('"AppEvent_id_seq"')`,
  );
  for (const [change, restore] of [
    ['OWNED BY NONE', 'OWNED BY "AppEvent".id'],
    ['CACHE 2', 'CACHE 1'],
    ['CYCLE', 'NO CYCLE'],
    ['INCREMENT 2', 'INCREMENT 1'],
  ]) {
    await blocked(
      'ALTER SEQUENCE "AppEvent_id_seq" ' + change,
      'ALTER SEQUENCE "AppEvent_id_seq" ' + restore,
    );
  }
  for (const n of [1n, 9223372036854775807n]) {
    await read(`SELECT setval('"AppEvent_id_seq"',${n},true)`);
    const state = await sequence();
    await assert.rejects(check(), /sequence_overlap/);
    assert.deepEqual(await sequence(), state);
  }
  await read(`SELECT setval('"AppEvent_id_seq"',1000,false)`);
  for (const setting of ['ROLE ingest', 'DATABASE postgres']) {
    await blocked(
      `ALTER ${setting} SET default_transaction_read_only=on`,
      `ALTER ${setting} RESET default_transaction_read_only`,
      () => check(connect('ingest')),
    );
  }
  await exec(`UPDATE "DeviceHeartbeat" SET "dayKey"='0000-01-01' WHERE "installId"='97'`);
  assert.deepEqual((await cli([], () => check())).invalid, { events: 0, heartbeats: 1, archive: 0 });
  await assert.rejects(archive(), /invalid_calendar/);
  await exec(`UPDATE "DeviceHeartbeat" SET "dayKey"='2024-02-29' WHERE "installId"='97'`);
  assert.equal((await check()).ready, true);
  console.log('PASS drift, invalid legacy keys, read-only defaults, privilege loss and unsafe sequences');
}
