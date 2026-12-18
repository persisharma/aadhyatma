// Legacy filename, deliberately no deletion mode. See retention.md.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { verifyContract, requireSafe, SafetyError } from './retention-contract.mjs';

export function pressure({ used, limit, age, complete } = {}) {
  if (
    complete !== true ||
    !Number.isFinite(age) ||
    age < 0 ||
    age > 60 ||
    ![used, limit].every((n) => typeof n === 'string' && /^[1-9]\d*$/.test(n))
  )
    return { level: 'UNKNOWN' };
  const reached = (percent) => BigInt(used) * 100n >= BigInt(limit) * BigInt(percent);
  const level = reached(90) ? 'CRITICAL' : reached(80) ? 'HIGH' : reached(70) ? 'WARNING' : 'NORMAL';
  return { level, used, limit };
}

async function measure(query, execute) {
  await execute('SAVEPOINT storage_estimate');
  try {
    const [sample] = await query(`WITH sizes AS MATERIALIZED (
      SELECT pg_database_size(oid) AS bytes FROM pg_database)
      SELECT sum(bytes)::text AS used, bool_and(bytes IS NOT NULL AND bytes > 0) AS complete,
        pg_size_bytes(current_setting('neon.max_cluster_size', true))::text AS "limit",
        extract(epoch FROM clock_timestamp()-transaction_timestamp())::float8 AS age FROM sizes`);
    return pressure(sample);
  } catch {
    await execute('ROLLBACK TO SAVEPOINT storage_estimate');
    return pressure();
  }
}

// Only cast after checking the components. Adding days to the first of a
// month avoids exceptions on legacy data such as February 30.
function invalid(column) {
  return `CASE WHEN ${column} COLLATE "C" ~ '^[0-9]{4}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$'
    AND left(${column},4) <> '0000' THEN
    to_char(make_date(left(${column},4)::int, substr(${column},6,2)::int,1)
      + (right(${column},2)::int-1),'YYYY-MM-DD') <> ${column}
    ELSE true END`;
}

const candidates = `WITH bounds AS (
    SELECT $1::text COLLATE "C" AS today, to_char($1::date-30,'YYYY-MM-DD') COLLATE "C" AS cutoff
  ), raw AS (
    SELECT "installId",platform,"dayKey" COLLATE "C" AS day, true AS event FROM public."AppEvent"
    UNION ALL SELECT "installId",platform,"dayKey" COLLATE "C",false FROM public."DeviceHeartbeat"
  ), eligible AS (
    SELECT "installId",platform,min(day) AS "firstDay",bool_or(day BETWEEN cutoff AND today) AS later
    FROM raw CROSS JOIN bounds GROUP BY "installId",platform,cutoff HAVING min(day)<cutoff
  )`;

export async function inspectDays(query, day) {
  const [counts] = await query(`SELECT
    (SELECT count(*)::int FROM public."AppEvent" WHERE ${invalid('"dayKey"')}) events,
    (SELECT count(*)::int FROM public."DeviceHeartbeat" WHERE ${invalid('"dayKey"')}) heartbeats,
    (SELECT count(*)::int FROM public."AnalyticsInstall" WHERE ${invalid('"firstDay"')}) archive`);
  if (Object.values(counts).some(Boolean))
    throw Object.assign(new SafetyError('invalid_calendar'), { invalid: counts });
  const [result] = await query(
    `${candidates}
    SELECT (SELECT cutoff FROM bounds) cutoff, min(e."firstDay") oldest,
      (SELECT bit_xor(hash_record_extended(t,0))::text FROM public."AppEvent" t) AS "eventSnapshot",
      (SELECT bit_xor(hash_record_extended(t,0))::text FROM public."DeviceHeartbeat" t) AS "heartbeatSnapshot",
      (SELECT count(*)::int FROM raw,bounds WHERE event AND day<cutoff) events,
      (SELECT count(*)::int FROM raw,bounds WHERE NOT event AND day<cutoff) heartbeats,
      (SELECT count(*)::int FROM raw,bounds WHERE day>today) future,
      (SELECT count(*)::int FROM public."AppEvent" WHERE "receivedAt"
        BETWEEN now()-interval '24 hours' AND now()) intake,
      count(*)::int pairs, count(*) FILTER (WHERE NOT later)::int AS "withoutLater",
      count(*) FILTER (WHERE a."firstDay" IS NULL OR a."firstDay" COLLATE "C">e."firstDay")::int missing
    FROM eligible e LEFT JOIN public."AnalyticsInstall" a USING ("installId",platform)`,
    day,
  );
  return result;
}

export async function archive(query, execute, day, budget) {
  const [size] = await query(`SELECT sum(pg_total_relation_size(relid))::text bytes
    FROM pg_stat_user_tables WHERE schemaname='public'
    AND relname IN ('AppEvent','DeviceHeartbeat','AnalyticsInstall') HAVING count(*)=3`);
  requireSafe(size, 'schema_unavailable');
  requireSafe(
    Number.isSafeInteger(budget) && BigInt(size.bytes) > 0n && BigInt(size.bytes) * 8n <= BigInt(budget),
    'temp_capacity',
  );
  for (const table of ['AppEvent', 'DeviceHeartbeat', 'AnalyticsInstall'])
    await execute(`CREATE TEMP TABLE "prior${table}" ON COMMIT DROP AS TABLE public."${table}"`);
  await execute(
    `CREATE TEMP TABLE minima ON COMMIT DROP AS ${candidates}
    SELECT "installId",platform,"firstDay" FROM eligible`,
    day,
  );
  await execute(`CREATE TEMP TABLE expected ON COMMIT DROP AS
    SELECT "installId",platform,least(a."firstDay" COLLATE "C",m."firstDay") AS "firstDay",a."androidAlias"
    FROM pg_temp."priorAnalyticsInstall" a FULL JOIN pg_temp.minima m USING ("installId",platform)`);
  await execute(`INSERT INTO public."AnalyticsInstall" ("installId",platform,"firstDay")
    SELECT * FROM pg_temp.minima ORDER BY "installId",platform
    ON CONFLICT ("installId",platform) DO UPDATE SET "firstDay"=excluded."firstDay"
    WHERE excluded."firstDay" COLLATE "C" < "AnalyticsInstall"."firstDay"`);
  for (const table of ['AppEvent', 'DeviceHeartbeat', 'AnalyticsInstall']) {
    const before = table === 'AnalyticsInstall' ? 'pg_temp.expected' : `pg_temp."prior${table}"`;
    const after = `public."${table}"`;
    const [{ ok }] = await query(`SELECT NOT EXISTS (
      (TABLE ${before} EXCEPT ALL TABLE ${after}) UNION ALL
      (TABLE ${after} EXCEPT ALL TABLE ${before})) AS ok`);
    requireSafe(ok, 'reconciliation');
  }
}

export async function transaction(client, mode, policy) {
  const write = mode === 'archive';
  requireSafe(
    (!write && mode === 'check') ||
      (write && policy.kind === 'archive' && policy.drained === true && policy.expires > Date.now()),
    'authorization',
  );
  return client.$transaction(
    async (tx) => {
      const query = (sql, ...args) => tx.$queryRawUnsafe(sql, ...args);
      const execute = (sql, ...args) => tx.$executeRawUnsafe(sql, ...args);
      const [initial] = await query('SHOW transaction_read_only');
      const [defaults] = await query('SHOW default_transaction_read_only');
      if (!write) await execute('SET TRANSACTION READ ONLY');
      const [actual] = await query('SHOW transaction_read_only');
      requireSafe(
        initial.transaction_read_only === 'off' &&
          defaults.default_transaction_read_only === 'off' &&
          actual.transaction_read_only === (write ? 'off' : 'on'),
        'read_only',
      );
      await execute(write ? "SET LOCAL statement_timeout='20s'" : "SET LOCAL statement_timeout='8s'");
      await execute("SET LOCAL idle_in_transaction_session_timeout='10s'");
      await execute("SET LOCAL lock_timeout='1s'");
      await execute("SET LOCAL TIME ZONE 'UTC'");
      const [settings] = await query('SHOW search_path');
      requireSafe(['public', '"public"'].includes(settings.search_path), 'search_path');
      await execute('SET LOCAL search_path = pg_catalog, public');
      if (write)
        requireSafe((await query('SELECT pg_try_advisory_xact_lock(671342019) AS ok'))[0].ok, 'busy');
      const [{ day }] = await query(`SELECT to_char(current_date,'YYYY-MM-DD') AS day`);
      await verifyContract(query, policy);
      let coverage = await inspectDays(query, day);
      if (write) {
        await archive(query, execute, day, policy.tempBytes);
        const after = await inspectDays(query, day);
        requireSafe(after.missing === 0 && policy.expires > Date.now(), 'reconciliation');
        coverage = after;
      }
      const storage = write ? undefined : await measure(query, execute);
      requireSafe((await query('SELECT clock_timestamp()::date=current_date AS ok'))[0].ok, 'rollover');
      return { ready: true, role: policy.kind, day, coverage, storage };
    },
    { isolationLevel: 'RepeatableRead', maxWait: 3000, timeout: 30000 },
  );
}

export function connectionRole(policy, address) {
  const url = new URL(address);
  const kind = decodeURIComponent(url.username) === policy.runtime ? 'runtime' : 'archive';
  requireSafe(
    url.protocol === 'postgresql:' &&
      url.hostname === policy.endpoint &&
      url.pathname === '/' + policy.database &&
      (!url.port || url.port === '5432') &&
      decodeURIComponent(url.username) === policy[kind] &&
      policy.runtime !== policy.archive &&
      url.searchParams.get('schema') === 'public' &&
      url.searchParams.get('sslmode') === 'require' &&
      url.searchParams.get('sslaccept') === 'strict' &&
      url.searchParams.get('connect_timeout') === '3' &&
      [...url.searchParams].length === 4,
    'connection',
  );
  return kind;
}

export async function configuredRun(mode, read = readFileSync, address = process.env.DATABASE_URL) {
  const policy = JSON.parse(read('/etc/vedansh/target.json', 'utf8'));
  const kind = connectionRole(policy, address);
  const permit = mode === 'archive' ? JSON.parse(read('/run/vedansh/archive.json', 'utf8')) : {};
  requireSafe(
    mode !== 'archive' || (kind === 'archive' && policy.id && permit.target === policy.id),
    'target',
  );
  const { PrismaClient } = await import('@prisma/client');
  const client = new PrismaClient({ datasourceUrl: address, log: [] });
  try {
    return await transaction(client, mode, {
      ...policy,
      kind,
      drained: permit.drained,
      expires: permit.expires,
    });
  } finally {
    await client.$disconnect();
  }
}

export async function cli(args, run = configuredRun) {
  if (args.length > 1 || (args.length && !['check', 'archive'].includes(args[0])))
    return { ready: false, reason: 'invalid_mode' };
  try {
    return await run(args[0] ?? 'check');
  } catch (error) {
    return {
      ready: false,
      coverage: null,
      reason: error instanceof SafetyError ? error.reason : 'check_failed',
      ...(error instanceof SafetyError && error.invalid
        ? { reason: 'invalid_calendar', invalid: error.invalid }
        : {}),
    };
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const result = await cli(process.argv.slice(2));
  process.stdout.write(JSON.stringify(result) + '\n');
  if (!result.ready) process.exitCode = 1;
}
