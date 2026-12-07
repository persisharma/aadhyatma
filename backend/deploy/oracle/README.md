# Deploy on the existing Oracle VM

Do not create a second VM, database, domain, or API key. The current production
host is x86_64 and already runs Node 22, Caddy, and Maxify.

The checked-in systemd unit runs this backend on port `3101` and reads the
existing `/opt/maxify/.env`. The Caddyfile sends only `/api/mobile/devices` and
`/api/mobile/heartbeat` to port `3101`; every other request stays on port `3000`.

## Deploy a release

From the repository root:

```bash
chmod +x backend/deploy/oracle/deploy-existing-vm.sh
SSH_TARGET='ubuntu@<existing-oracle-ip>' \
SSH_KEY='/absolute/path/to/private-key' \
backend/deploy/oracle/deploy-existing-vm.sh
```

The script uploads only `backend/`, installs locked dependencies, generates the
Prisma client, builds, installs/restarts `vedansh-metrics.service`, and checks
the localhost endpoint. It does not run migrations because the existing
database already has both tables and original migration records.

## Route traffic after the localhost check

On the VM, back up `/etc/caddy/Caddyfile`, install the checked-in Caddyfile,
validate it, then reload:

```bash
sudo cp /etc/caddy/Caddyfile /etc/caddy/Caddyfile.pre-vedansh-device-service
sudo cp /opt/vedansh-metrics/current/backend/deploy/oracle/Caddyfile /etc/caddy/Caddyfile
sudo caddy validate --config /etc/caddy/Caddyfile
sudo systemctl reload caddy
```

Follow `../../ops/cutover.md` for signed smoke tests and rollback.

## Logs

```bash
sudo journalctl -u vedansh-metrics -f
sudo journalctl -u caddy -f
```
