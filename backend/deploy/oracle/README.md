# Deploy on the existing Oracle VM

Do not create a second VM, database, domain, or API key. The current production
host is x86_64 and already runs Node 22, Caddy, and Maxify.

The checked-in systemd unit runs this backend on port `3101` and reads the
existing `/opt/maxify/.env`. The Caddyfile sends `/api/mobile/devices`,
`/api/mobile/heartbeat`, and `/api/mobile/events` to port `3101`. On the legacy
`api.incardible.in` host every other request stays on port `3000`.

The same Caddyfile also serves those three paths at `api.vedansh.app`. Before
installing it, create a **DNS-only** Cloudflare `A` record named `api` pointing
to the existing Oracle public IP. Both hosts remain live during client adoption;
there is no VM, database, service-key, or data move.

## Deploy a release

From the repository root:

```bash
chmod +x backend/deploy/oracle/deploy-existing-vm.sh
SSH_TARGET='ubuntu@<existing-oracle-ip>' \
SSH_KEY='/absolute/path/to/private-key' \
backend/deploy/oracle/deploy-existing-vm.sh
```

The script uploads only `backend/`, installs locked dependencies, generates the
Prisma client, builds, installs/restarts `vedansh-metrics.service`, checks the
localhost endpoint, validates the release's Caddyfile, and reloads Caddy. It
does not run migrations; new additive migrations must be reviewed and applied
as their own production operation before a route starts writing to them.

## Manual Caddy recovery

The deploy script installs Caddy transactionally after the localhost check. To
restore the pre-deploy configuration manually:

```bash
sudo cp /etc/caddy/Caddyfile.pre-vedansh-deploy /etc/caddy/Caddyfile
sudo caddy validate --config /etc/caddy/Caddyfile
sudo systemctl reload caddy
```

Follow `../../ops/cutover.md` for signed smoke tests and rollback.

## Logs

```bash
sudo journalctl -u vedansh-metrics -f
sudo journalctl -u caddy -f
```
