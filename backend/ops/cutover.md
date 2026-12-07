# Same-VM source-ownership cutover

This procedure moves two request paths to the Vedansh-owned process without
moving the domain, database, rows, or shared mobile key.

## Preconditions

- The existing Maxify endpoints are healthy.
- `/opt/maxify/.env` contains `DATABASE_URL`, `DIRECT_URL`, and
  `DEVICE_REGISTRATION_API_KEY` (verify names only; never print values).
- The new service is healthy on `127.0.0.1:3101`.
- `/etc/caddy/Caddyfile` has a recoverable backup.

## Cutover

1. Deploy the release with `deploy/oracle/deploy-existing-vm.sh`.
2. Verify unsigned localhost POSTs return `401` for both paths.
3. Use the existing key from the VM environment to submit one uniquely named
   device probe and one heartbeat probe directly to port `3101`.
4. Confirm both rows in the existing database, then delete only the two probes.
5. Install and validate `deploy/oracle/Caddyfile`.
6. Reload Caddy and repeat the signed probes through
   `https://api.incardible.in`.
7. Confirm an unrelated API still reaches Maxify on port `3000`.

Do not put the key in shell history, logs, screenshots, Git, or command output.
Load it from `/opt/maxify/.env` inside a protected shell on the VM.

## Rollback

Restore the backed-up Caddyfile and reload Caddy. Requests immediately return
to the unchanged Maxify routes on port `3000`; the shared database means there
is no data reconciliation. The Vedansh process can remain stopped while the
issue is investigated:

```bash
sudo cp /etc/caddy/Caddyfile.pre-vedansh-device-service /etc/caddy/Caddyfile
sudo caddy validate --config /etc/caddy/Caddyfile
sudo systemctl reload caddy
sudo systemctl stop vedansh-metrics
```

Never delete production rows during rollback.
