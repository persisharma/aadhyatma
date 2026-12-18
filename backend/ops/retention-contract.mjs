// Deliberately independent of Prisma's partial schema. Only the four reviewed
// migrations define the allowable contract. No query inspects token values.
export class SafetyError extends Error {}

export function requireSafe(ok, reason) {
  if (!ok) throw Object.assign(new SafetyError(reason), { reason });
}

// Ordered columns. A question mark denotes nullable, @ a server timestamp.
const schema = {
  AppEvent: [
    'id installId eventName screen? tab? params? appVersion platform dayKey eventAt receivedAt@',
    'id',
    'eventName dayKey',
    'dayKey',
    'installId eventAt',
  ],
  DeviceHeartbeat: [
    'installId dayKey platform appVersion notifPermission notifCanAskAgain alarmEnabled alarmCount createdAt@ updatedAt',
    'installId dayKey',
    'dayKey',
  ],
  AnalyticsInstall: ['installId platform firstDay androidAlias?', 'installId platform'],
  DeviceRegistration: ['deviceId createdAt@', 'deviceId'],
  Install: ['installId pushToken? platform? phone? email? createdAt@ updatedAt', 'installId'],
};
const types = {
  id: 'bigint',
  params: 'jsonb',
  notifCanAskAgain: 'boolean',
  alarmEnabled: 'boolean',
  alarmCount: 'integer',
};
const updates = {
  AnalyticsInstall: ['firstDay', 'androidAlias'],
  DeviceHeartbeat: [
    'platform',
    'appVersion',
    'notifPermission',
    'notifCanAskAgain',
    'alarmEnabled',
    'alarmCount',
    'updatedAt',
  ],
  Install: ['pushToken', 'platform', 'updatedAt'],
};

function verifyColumn(row, field, runtime) {
  const { name, col } = row;
  const type = types[col] ?? (col.endsWith('At') ? 'timestamp(3) without time zone' : 'text');
  const initial =
    col === 'id'
      ? `nextval('"AppEvent_id_seq"'::regclass)`
      : field?.endsWith('@')
        ? 'CURRENT_TIMESTAMP'
        : null;
  requireSafe(
    field &&
      field.replace(/[?@]$/, '') === col &&
      row.type === type &&
      row.required === !field.endsWith('?') &&
      row.initial === initial &&
      row.plain,
    'column_contract',
  );
  const alias = name === 'AnalyticsInstall';
  const read = runtime
    ? name !== 'DeviceRegistration' && (name !== 'Install' || col === 'installId')
    : !['Install', 'DeviceRegistration'].includes(name);
  const insert = runtime ? !['id', 'email', 'phone'].includes(col) : alias && col !== 'androidAlias';
  const update = runtime ? !!updates[name]?.includes(col) : alias && col === 'firstDay';
  requireSafe(row.r === read && row.i === insert && row.u === update && !row.elevated, 'column_grants');
}

export async function verifyContract(query, target) {
  const runtime = target.kind === 'runtime';
  const [db] = await query(`SELECT current_database() AS db, current_user AS who,
    current_setting('neon.branch_id',true) AS branch, current_setting('neon.project_id',true) AS project,
    NOT pg_is_in_recovery() AND session_user=current_user AND NOT
      (rolsuper OR rolcreaterole OR rolcreatedb OR rolreplication OR rolbypassrls)
      AND NOT EXISTS (SELECT FROM pg_auth_members WHERE member=r.oid)
      AND NOT EXISTS (SELECT FROM pg_class WHERE relnamespace=pg_my_temp_schema())
      AND NOT EXISTS (SELECT FROM pg_class c WHERE c.relowner=r.oid AND c.relkind IN ('r','S','p','v','f'))
      AND NOT EXISTS (SELECT FROM pg_proc WHERE proowner=r.oid)
      AND NOT has_database_privilege(current_database(),'CREATE')
      AND NOT EXISTS (SELECT FROM pg_namespace WHERE has_schema_privilege(oid,'CREATE')
        AND nspname !~ '^pg_(toast_)?temp_')
      AND NOT EXISTS (SELECT FROM pg_proc p WHERE p.prosecdef
        AND has_schema_privilege(p.pronamespace,'USAGE') AND has_function_privilege(p.oid,'EXECUTE'))
      AND has_schema_privilege('public','USAGE') AS safe,
    has_database_privilege(current_database(),'TEMP') AS temp
    FROM pg_roles r WHERE rolname=current_user`);
  requireSafe(
    db.safe &&
      (runtime || db.temp) &&
      db.who === target[target.kind] &&
      db.db === target.database &&
      db.branch &&
      db.branch === target.branch &&
      db.project &&
      db.project === target.project,
    'target_or_role',
  );

  const tables = await query(
    `SELECT relname AS name, oid::text AS id FROM pg_class
    WHERE relnamespace='public'::regnamespace AND relname=ANY($1::text[])`,
    Object.keys(schema),
  );
  requireSafe(
    tables.length === 5 && tables.every((t) => target.tables[t.name] === t.id),
    'schema_unavailable',
  );
  // Acquire ACCESS SHARE in a consistent order. Neither role needs raw UPDATE.
  for (const name of ['AppEvent', 'DeviceHeartbeat', 'AnalyticsInstall'])
    await query(`SELECT 1 AS pin FROM public."${name}" LIMIT 0`);
  const ids = tables.map((t) => t.id);
  const [safety] = await query(
    `WITH chosen AS (SELECT * FROM pg_class WHERE oid=ANY($1::oid[])),
    forbidden AS (SELECT 'DELETE,TRUNCATE,TRIGGER,REFERENCES' ||
        CASE WHEN current_setting('server_version_num')::int >= 170000 THEN ',MAINTAIN' ELSE '' END AS acl),
    outside AS (
      SELECT c.oid,c.relkind FROM pg_class c JOIN pg_namespace n ON c.relnamespace=n.oid
      WHERE n.nspname <> 'information_schema' AND n.nspname !~ '^pg_'
        AND c.oid NOT IN (SELECT oid FROM chosen)
    )
    SELECT bool_and(relkind='r' AND relpersistence='p' AND NOT (relispartition OR relrowsecurity OR
      relforcerowsecurity OR
      has_table_privilege(oid,(SELECT acl FROM forbidden)) OR pg_has_role(relowner,'MEMBER')))
    AND NOT EXISTS(SELECT FROM outside d WHERE CASE WHEN d.relkind IN ('r','v','m','p','f')
      THEN (has_table_privilege(d.oid,'SELECT,INSERT,UPDATE,' || (SELECT acl FROM forbidden))
        OR has_any_column_privilege(d.oid,'SELECT,INSERT,UPDATE,REFERENCES')) ELSE false END)
    AND NOT EXISTS(SELECT FROM outside d WHERE CASE WHEN d.relkind='S'
      AND d.oid <> 'public."AppEvent_id_seq"'::regclass
      THEN has_sequence_privilege(d.oid,'USAGE,SELECT,UPDATE') ELSE false END)
    AND NOT EXISTS(SELECT FROM pg_inherits WHERE inhparent IN (SELECT oid FROM chosen) OR inhrelid IN (SELECT oid FROM chosen))
    AND NOT EXISTS(SELECT FROM pg_constraint WHERE confrelid IN (SELECT oid FROM chosen)
      OR (conrelid IN (SELECT oid FROM chosen) AND contype NOT IN ('p','n')))
    AND NOT EXISTS(SELECT FROM pg_trigger WHERE tgrelid IN (SELECT oid FROM chosen))
    AND NOT EXISTS(SELECT FROM pg_rewrite WHERE ev_class IN (SELECT oid FROM chosen)) AS ok FROM chosen`,
    ids,
  );
  requireSafe(safety.ok, 'unsafe_relation');
  const columns = await query(
    `SELECT relname AS name, attname AS col,
    format_type(atttypid,atttypmod) AS type, attnotnull AS required,
    pg_get_expr(adbin,adrelid) AS initial, NOT attisdropped AND attidentity='' AND attgenerated=''
      AND attcollation IN (0,'default'::regcollation) AS plain,
    has_column_privilege(c.oid,attnum,'SELECT') AS r,
    has_column_privilege(c.oid,attnum,'INSERT') AS i,
    has_column_privilege(c.oid,attnum,'UPDATE') AS u,
    has_column_privilege(c.oid,attnum,'REFERENCES,SELECT WITH GRANT OPTION,INSERT WITH GRANT OPTION,UPDATE WITH GRANT OPTION') AS elevated
    FROM pg_class c JOIN pg_attribute ON attrelid=c.oid AND attnum>0
    LEFT JOIN pg_attrdef ON adrelid=c.oid AND adnum=attnum
    WHERE c.oid=ANY($1::oid[]) ORDER BY attnum`,
    ids,
  );
  const indexes = await query(
    `SELECT t.relname AS name, i.relname AS idx,
    pg_get_indexdef(i.oid) AS def, indisprimary AS pk,
    indisvalid AND indisready AND indislive AND indimmediate AND indisunique=indisprimary AS ok
    FROM pg_index JOIN pg_class i ON indexrelid=i.oid JOIN pg_class t ON indrelid=t.oid
    WHERE indrelid=ANY($1::oid[])`,
    ids,
  );
  for (const [name, [fields, ...keys]] of Object.entries(schema)) {
    const cols = columns.filter((c) => c.name === name);
    const spec = fields.split(' ');
    requireSafe(spec.length === cols.length, 'column_count');
    cols.forEach((c, i) => verifyColumn(c, spec[i], runtime));
    const actual = indexes.filter((i) => i.name === name);
    requireSafe(keys.length === actual.length, 'index_count');
    keys.forEach((key, i) => {
      const idx = name + '_' + (i ? key.replaceAll(' ', '_') + '_idx' : 'pkey');
      const list = key
        .split(' ')
        .map((k) => (/[A-Z]/.test(k) ? `"${k}"` : k))
        .join(', ');
      const def = `CREATE ${i ? '' : 'UNIQUE '}INDEX "${idx}" ON public."${name}" USING btree (${list})`;
      requireSafe(
        actual.some((a) => a.ok && a.pk === (i === 0) && a.idx === idx && a.def === def),
        'index_contract',
      );
    });
  }
  const [seq] = await query(`SELECT seqtypid='int8'::regtype AND seqstart=1 AND seqincrement=1 AND
    seqmin=1 AND seqmax=9223372036854775807 AND seqcache=1 AND NOT seqcycle AND
    pg_get_serial_sequence('public."AppEvent"','id')::regclass=seqrelid AND
    NOT has_sequence_privilege(seqrelid,'UPDATE,USAGE WITH GRANT OPTION,SELECT WITH GRANT OPTION') AS ok,
    has_sequence_privilege(seqrelid,'USAGE') AS usage, has_sequence_privilege(seqrelid,'SELECT') AS readable
    FROM pg_sequence WHERE seqrelid='public."AppEvent_id_seq"'::regclass`);
  requireSafe(seq?.ok && seq.usage === runtime && seq.readable === runtime, 'sequence_contract');
  if (runtime) {
    const [{ max }] = await query('SELECT max(id) AS max FROM public."AppEvent"');
    const [{ last_value, is_called }] = await query(
      'SELECT last_value,is_called FROM public."AppEvent_id_seq"',
    );
    const next = last_value + (is_called ? 1n : 0n);
    requireSafe(
      next > 0n && next <= 9223372036854775807n && (max === null || next > max),
      'sequence_overlap',
    );
  }
}
