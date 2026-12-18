# Oracle backend deployment

## Existing service application update

In GitHub **Actions → Backend deploy → Run workflow**, select protected `main`
and **application**. Only an explicit first dispatch can update this service.
The job uses the main-only `vedansh-production` environment. Keep the existing
`ORACLE_SSH_TARGET` and `ORACLE_SSH_KEY` in GitHub secrets and store the trusted
OpenSSH known-hosts entry with alias `vedansh-oracle` in the environment secret
`ORACLE_SSH_KNOWN_HOSTS`. Verify the host key independently before rotation.
Never add keys, host credentials or environment files to the repository.

The application job transfers the CI build, reuses a copy of the installed
dependencies only for identical lockfile and Prisma schema, and restarts the
existing metrics service. It leaves the unit, proxy, database and DNS alone.
Before confirming, it checks that all three public mobile routes on
`api.incardible.in` return 405 to GET and identify the exact tested commit in
`X-Vedansh-Release`. A failed probe, changed main or missing acknowledgement
triggers a switch back to the previous release while the host script is running.
After a host outage, verify the active release before trying again.

## Infrastructure cutover

The separate **approved-cutover** choice uses the controls below. Never use
the application job to migrate hosts or change runtime credentials. It refuses
a provisioned controller, a staged cutover configuration or enabled activation.
Retire the application job and previous credentials before cutover.

**Closed by default.** These files are templates for separate operator review
and installation. CI tests do not provision accounts, run migrations, install
the helper or change the host. No existing credentials should be reused.

## Prerequisites before merge or activation

* Suspend legacy deployments, cancel queued jobs and drain sessions, manual
  deploys and cron. Revoke the former general SSH deploy key and remove access
  to shared credentials. Confirm the independent read-only monitor still works.
  Protect main and restrict the vedansh-production environment to the reviewed
  main workflow. Leave VEDANSH_ACTIVATION unset until an operator verifies
  every prerequisite. Use new environment-only VEDANSH_RESTRICTED_TARGET,
  VEDANSH_RESTRICTED_KEY and VEDANSH_PINNED_HOSTS values. Pin host keys offline.
  Repository dispatch requires the tested main SHA in client_payload.sha.
* Verify `/usr/bin/python3` is 3.10 or newer so socket timeouts use
  `TimeoutError`. Use a dedicated vedansh-upload identity with no sudo and an authorized key
  restricted to `restrict,command="/usr/bin/python3 -I /usr/local/libexec/forced-command.py"`.
  No general shell, forwarding, SFTP, file writes or other keys. Install and enable the
  socket, controller template, boot barrier, watchdog and recovery units separately
  as root. Install `caddy.service.d/vedansh.conf` under `/etc/systemd/system/`.
  Verify that metrics and Caddy require the boot barrier and start after it.
  Check the effective Caddy condition in the independent preflight. On boot,
  an unresolved proxy restore leaves the root-owned `/run/vedansh/proxy-ready`
  marker absent. This prevents Caddy from starting with candidate routing,
  including for other virtual hosts. Alert on this outage. The watchdog can
  start an inactive Caddy after validating and restoring the prior configuration.
  Install activation.py as /usr/local/libexec/vedansh-control.py outside
  releases. Protect all files, ancestors and unit overrides. Provision
  /var/lib/vedansh-control root-only, /run/vedansh root-owned 0755 at boot,
  and /etc/vedansh with no unprivileged writes. Ensure the operator alert
  service is independently configured. Test systemd timeouts and boot order.
* Independently install two reviewed root-only checks under /usr/local/libexec.
  vedansh-preflight must verify legacy schedules/processes retired, SSH and
  secret isolation, monitor freshness, primary identity, freeze, free temp
  space, hard deadline and boot recovery. Return only READY on success.
  vedansh-drained must verify all direct and indirect writers fenced, no
  pending transactions and the legacy job absent. Return only DRAINED.
  Missing checks block activation. Never substitute constant responses.
* Build without secrets under an isolated non-sudo account. An operator must
  independently import an immutable expanded tree at
  /opt/vedansh-metrics/releases/<40-hex-commit>/backend and a self-contained
  /opt/vedansh-metrics/operations tree with its own generated client. Use
  unique staging, remove fixtures, materialize dependencies without links,
  then seal root-owned and non-writable. Keep a compatible prior release.
  No links inside either tree, hardlinks, archives, environment files or
  unmanaged additions. Only the current symlink points to the release root.
  Do not run build code as root. Constrain service accounts to their own
  workload. Never let a release install control software.

## Independent operator records

These files live under /etc/vedansh. Bind every digest to independently
approved bytes with lowercase SHA-256. Never trust a manifest from an upload.

* manifests/<sha>.json contains sha, contract retention-v1, files (all paths
  relative to release root mapped to hashes) and operations (all paths
  relative to the pinned operations root mapped to hashes). Include source,
  lockfile, generated code, build inputs and output, configuration templates
  and diagnostic. operations.json must equal the operations map.
* target.json contains a stable nonempty id, endpoint (direct primary),
  database, project, branch, runtime and archive login names, tables (five
  exact names mapped to decimal OID strings) and independently verified
  tempBytes. Make only this nonsecret record readable by both accounts.
  The provider must expose verifiable project and branch settings. If the
  database cannot verify them, keep activation closed.
* Separate root-only runtime.env and archive.env use the exact URL shape
  in env.production.example. No additional shared secrets. The app and
  candidate probe use vedansh-runtime. Operations use vedansh-archive.
  Both roles must be non-owners without inherited roles or schema creation.
  See the disposable fixtures for exact grants. Never apply fixture SQL to
  the shared database. Require reviewed least-privilege provisioning and
  non-advancing sequence checks. No role gets raw DELETE or TRUNCATE.
* probe.key contains the independently verified service key. routing.json
  contains ipv4 (approved address list), maxify_path (safe GET) and sha256
  of its stable response up to 1024 bytes. hold.Caddyfile is an independently
  validated copy preserving unrelated routing, returning 503 only for
  mobile POSTs on both hosts and preserving 405 for the GET checks.
* approval.json independently authorizes the approved window. Require sha,
  prior, expires (Unix seconds), operatorWait (30–120 seconds), first (boolean), manifest digest, hashes of
  runtime.env, archive.env, probe.key, routing.json and hold.Caddyfile, and
  verified isolated, legacyRetired and fenced booleans. Its binding includes
  target and ops (hashes of target.json and operations.json), contract
  retention-v1 and days 30. A change to any binding requires reauthorization.
  The first window includes archive rehearsal. Within the journal directory
  under /var/lib/vedansh-control/<generation> the operator must atomically
  supply a root-only enable record with generation, sha, binding and rehearsal
  (hash of the checked rehearsal file). No SSH request can create it.

See [cutover and recovery](../../ops/cutover.md) and
[retention](../../ops/retention.md). Live provisioning, rehearsal, evidence,
authorization and activation remain pending.

The 900-second controller cap covers staging and checks as well as any hold.
Treat it as a hard stop. Benchmark against a disposable copy before approving
a window. The SSH client allows 320 seconds for status and 1280 seconds total.
A refused socket after a rate limit requires operator investigation before
resetting the failed socket and restarting it. See the root-only failed-step
and unresolved records under the affected generation. Watchdog attempts stop
after three failures. Manual recovery remains available under the lock.

The database gate rejects effective access outside the five approved tables
and the event ID sequence, including column grants, independent application
relations and nested views. If shared privileges conflict, leave the gate
closed. Never change unrelated grants as part of deployment.

Recovery has a separate 540-second limit. The local startup GET retries refused
connections, resets and timeouts for up to ten attempts. Unexpected HTTP status
codes fail immediately. An untouched checkpoint closes without restarting the service.
A recorded mutation requires restoration unless a durable terminal decision
already exists. If final journal sync is interrupted, recovery completes that
decision under the host lock. A failed proxy validation keeps proxy activation
closed while allowing the verified prior backend to restart. Inspect
`last-diagnostic` inside the protected control directory for the last failed
database diagnostic. Only allowlisted reasons and aggregate invalid-day
counts are retained. The external runner verifies both public GET routes
on both domains before acknowledgement, without sending credentials.
