# Operator cutover and recovery

This procedure covers the infrastructure transition. For application code on the
existing service before this transition, use the [manual GitHub release](../deploy/oracle/README.md).
Once transition preparation starts, this procedure supersedes direct SSH installs, shared environment files and
write/delete probes. Nothing here is authorized by the implementation tests.
Keep automation closed until [host preparation](../deploy/oracle/README.md)
and a separately approved maintenance window.

1. Freeze deploys, config, schema, role, sequence and direct database writers.
   Retire the old cron and key, drain running work and prove both service and
   operations roles safe. Verify monitor health, backup recovery, capacity,
   both public hosts and an enabled, restorable prior service. A missing archive
   blocks cutover. Apply only separately approved additive SQL. Never run a
   full Prisma schema diff against this shared database.
2. Independently verify and seal candidate, previous service and operations
   manifests. Authorize the exact target and release only for the window.
   Confirm the recovery service and watchdog work under loss of SSH and reboot.
   The host checks ingress, persists one original checkpoint, then applies the
   approved POST hold on both hosts and stops direct traffic. Hold all three
   paths. Require an independently verified drain. Never replace the original
   checkpoint with the held configuration.
3. Under the same host lock, check both roles, archive with the temporary
   permit, then check again. Reject missing pairs, source changes, unknown
   identity or midnight rollover. Review the root-only rehearsal immediately.
   An operator has the approved 30–120 seconds to install the independent enable record.
   Failure to meet this budget means recovery and a new rehearsal.
4. The client confirms protected main again. The helper switches the link,
   unit and proxy, restarts, verifies routing, and waits for the exact generation
   acknowledgement. Confirm devices, heartbeat and events return 400 with
   the independently verified key and a deliberately malformed JSON body,
   and 401 with a wrong key. GET heartbeat and events must return 405.
   Test localhost and both TLS hosts with no redirects. Verify unrelated
   Maxify routing. Never store a probe token or write test rows.
5. After a live change, the controller restores the prior state on failure. The systemd
   controller has a hard 900-second budget. Each recovery run is limited to 540 seconds. The watchdog and boot service
   acquire the same lock after termination, cancel an outstanding archive
   unit and restore the journaled link, unit, service and proxy. If uncertain,
   leave activation blocked. Automatic recovery is capped at three attempts. Alert the operator and examine only protected
   state. An authorized local operator can retry
   `/usr/bin/python3 -I /usr/local/libexec/vedansh-control.py recover GENERATION`
   with the generation from the pending journal. A stale generation cannot roll
   back a completed release. Reverify ingress and service identity, resolve
   blockers and independently reconcile the archive before reopening the gate.
   Recovery never changes the pinned operations release, removes observations
   or re-enables cleanup.
