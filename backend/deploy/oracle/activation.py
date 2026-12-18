#!/usr/bin/python3 -I
"""Install independently as root. The deployment user may only request a reviewed SHA."""

import fcntl
import hashlib
import http.client
import json
import os
import re
import secrets
import socket
import stat
import subprocess
import sys
import tempfile
import time
from pathlib import Path

BASE = Path("/opt/vedansh-metrics")
ETC = Path("/etc/vedansh")
STATE = Path("/var/lib/vedansh-control")
RUN = Path("/run/vedansh")
LINK = BASE / "current"
UNIT = Path("/etc/systemd/system/vedansh-metrics.service")
PROXY = Path("/etc/caddy/Caddyfile")
SERVICE = "vedansh-metrics.service"
HOSTS = ("127.0.0.1:3101", "api.incardible.in", "api.vedansh.app")
PENDING = STATE / "pending"
PERMIT = RUN / "archive.json"
SHA = r"[0-9a-f]{40}"
SYSTEMCTL = "/usr/bin/systemctl"


def require(ok):
    if not ok:
        raise RuntimeError("blocked")


def activate(host):
    host.prepare()
    host.checkpoint()
    try:
        host.step("arm")
        if host.first:
            for step in ("hold", "drain", "before", "archive", "after"):
                host.step(step)
        for step in (
            "authorize",
            "link",
            "unit",
            "daemon",
            "restart",
            "local",
            "validate",
            "proxy",
            "reload",
            "public",
            "ack",
        ):
            host.step(step)
        host.finish(True)
    except Exception:
        host.record_failure()
        host.abort()
        raise


def restore(host):
    failures = []

    def attempt(item):
        try:
            host.step("restore-" + item)
            return True
        except Exception:
            failures.append(item)
            return False

    # Never restart through a link or unit we failed to restore. Stop an
    # unconfirmed candidate first, independently of proxy or archive health.
    for item in ("permit", "isolate", "link", "unit", "daemon"):
        attempt(item)
    backend_ready = not failures and attempt("restart") and attempt("local")
    if attempt("validate") and backend_ready:
        if attempt("proxy") and attempt("reload"):
            attempt("health")
    if failures:
        host.record_failure(failures)
        raise RuntimeError("recovery incomplete")
    host.finish(False)


def request(host, path, key=None):
    require(host in HOSTS)
    client = (http.client.HTTPConnection if host == HOSTS[0] else http.client.HTTPSConnection)(
        host, timeout=3
    )
    try:
        if host != HOSTS[0]:
            addresses = set(read(ETC / "routing.json")["ipv4"])
            require(
                addresses and {x[4][0] for x in socket.getaddrinfo(host, 443, socket.AF_INET)} == addresses
            )
            # Complete TLS hostname validation and check the connected peer
            # before sending any HTTP data. Never reconnect on a failed check.
            client.connect()
            require(client.sock.getpeername()[0] in addresses)
        if key is None:
            client.request("GET", path)
        else:
            client.request(
                "POST", path, b"{", {"Authorization": "Bearer " + key, "Content-Type": "application/json"}
            )
        response = client.getresponse()
        return response.status, response.read(1024)
    finally:
        client.close()


def ingress(key, send=request, hosts=HOSTS, held=False):
    require(key)
    for host in hosts:
        for route in ("devices", "heartbeat", "events"):
            path = "/api/mobile/" + route
            if route != "devices":
                require(send(host, path)[0] == 405)
            if held:
                require(send(host, path, key)[0] == 503)
            else:
                require(send(host, path, key) == (400, b'{"error":"Invalid JSON"}'))
                require(send(host, path, "invalid-" + secrets.token_hex(12))[0] == 401)


def trusted(path, directory=False):
    for item in (path, *path.parents):
        st = item.lstat()
        require(st.st_uid == 0 and not st.st_mode & 0o022)
        if directory or item != path:
            require(stat.S_ISDIR(st.st_mode))
        else:
            require(stat.S_ISREG(st.st_mode) and st.st_nlink == 1)
    return path


def digest(path):
    return hashlib.sha256(trusted(path).read_bytes()).hexdigest()


def read(path):
    return json.loads(trusted(path).read_bytes())


def sync(path):
    fd = os.open(path, os.O_DIRECTORY)
    try:
        os.fsync(fd)
    finally:
        os.close(fd)


def write(path, data, mode=0o600, gid=0):
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as f:
        os.fchown(f.fileno(), 0, gid)
        os.fchmod(f.fileno(), mode)
        f.write(data if isinstance(data, bytes) else json.dumps(data, sort_keys=True).encode())
        f.flush()
        os.fsync(f.fileno())
    os.replace(f.name, path)
    sync(path.parent)


def swap(target):
    trusted(target, True)
    tmp = BASE / (".link-" + secrets.token_hex(16))
    tmp.symlink_to(target)
    os.replace(tmp, LINK)
    sync(BASE)


def sealed(folder, files):
    # Only accept expanded, operator-sealed trees. No tar, shell or upload paths.
    trusted(folder, True)
    require(files)
    actual = set()
    for root, dirs, names in os.walk(folder, onerror=lambda _: require(False)):
        for name in dirs:
            trusted(Path(root) / name, True)
        for name in names:
            path = Path(root) / name
            key = str(path.relative_to(folder))
            require(key in files and not name.startswith(".env") and ".checks." not in name)
            require(digest(path) == files[key])
            actual.add(key)
    require(actual == set(files))


def run(*cmd, timeout=12):
    return subprocess.run(
        cmd,
        stdin=subprocess.DEVNULL,
        stdout=subprocess.PIPE,
        stderr=subprocess.DEVNULL,
        env={"PATH": "/usr/bin:/bin", "LANG": "C"},
        check=True,
        timeout=timeout,
    ).stdout.strip()


def ctl(*args):
    return run(SYSTEMCTL, *args).decode()


def validate(path):
    run("/usr/bin/caddy", "validate", "--config", str(path), "--adapter", "caddyfile")


def release(sha):
    require(re.fullmatch(SHA, sha))
    return BASE / "releases" / sha


def verify_release(sha):
    manifest = read(ETC / "manifests" / (sha + ".json"))
    require(manifest["sha"] == sha and manifest["contract"] == "retention-v1")
    files = manifest["files"]
    for key in (
        "backend/package-lock.json",
        "backend/.next/BUILD_ID",
        "backend/ops/prune-analytics.mjs",
        "backend/ops/retention-contract.mjs",
        "backend/deploy/oracle/Caddyfile",
        "backend/deploy/oracle/vedansh-metrics.service",
    ):
        require(key in files)
    sealed(release(sha), files)
    return manifest


def pin(path, expected):
    require(digest(path) == expected)


def diagnostic_failure(role, output):
    report = {"role": role, "reason": "check_failed"}
    try:
        result = json.loads(output)
    except (TypeError, ValueError):
        return report
    if not isinstance(result, dict) or result.get("ready") is not False:
        return report
    reason = result.get("reason")
    if reason in (
        "invalid_calendar",
        "authorization",
        "read_only",
        "search_path",
        "busy",
        "schema_unavailable",
        "target_or_role",
        "column_contract",
        "column_count",
        "column_grants",
        "unsafe_relation",
        "index_count",
        "index_contract",
        "sequence_contract",
        "sequence_overlap",
        "temp_capacity",
        "reconciliation",
        "rollover",
        "target",
        "connection",
    ):
        report["reason"] = reason
    counts = result.get("invalid")
    if (
        reason == "invalid_calendar"
        and type(counts) is dict
        and set(counts) == {"events", "heartbeats", "archive"}
    ):
        if all(type(n) is int and 0 <= n <= 2147483647 for n in counts.values()):
            report["invalid"] = counts
    return report


def wait_for_listener():
    # A cold Next.js process may listen before it can answer. Retry only
    # transport failures on this local GET, never a bad status or identity.
    for retry in range(10):
        try:
            require(request(HOSTS[0], "/api/mobile/heartbeat")[0] == 405)
            return
        except (ConnectionRefusedError, ConnectionResetError, TimeoutError):
            if retry == 9:
                raise
            time.sleep(1)


def probe(release_path, role, mode="check"):
    # The trusted operations release has its own client and restricted OS identity.
    service = "vedansh-" + role
    args = [
        "/usr/bin/systemd-run",
        "--quiet",
        "--pipe",
        "--wait",
        "--collect",
        "--uid=" + service,
        "--property=EnvironmentFile=/etc/vedansh/" + role + ".env",
        "--property=NoNewPrivileges=yes",
        "--property=ProtectSystem=strict",
        "--property=ProtectHome=yes",
        "--property=PrivateTmp=yes",
        "--property=RuntimeMaxSec=35",
        "--working-directory=" + str(release_path),
        "/usr/bin/node",
        "ops/prune-analytics.mjs",
        mode,
    ]
    if mode == "archive":
        controller = os.environ["VEDANSH_CONTROL_UNIT"]
        require(re.fullmatch(r"vedansh-control@[a-zA-Z0-9_.:-]+\.service", controller))
        args[1:1] = [
            "--unit=vedansh-archive-run.service",
            "--property=BindsTo=" + controller,
            "--property=After=" + controller,
        ]
    try:
        result = json.loads(run(*args, timeout=40))
    except subprocess.CalledProcessError as error:
        # Never record the subprocess output itself, even for a known exit.
        write(STATE / "last-diagnostic", diagnostic_failure(role, error.stdout))
        raise RuntimeError("diagnostic failed") from None
    require(result["ready"] is True and result["role"] == role)
    return result


def service_dir(pid):
    return Path(f"/proc/{pid}/cwd").resolve(strict=True)


class Host:
    def __init__(self, sha):
        self.sha = sha
        self.new = release(sha)
        self.config = self.new / "backend/deploy/oracle"
        self.generation = secrets.token_hex(16)
        self.tx = STATE / self.generation

    def health(self, local=False):
        require(ctl("is-active", SERVICE) == "active" and ctl("is-enabled", SERVICE) == "enabled")
        require(ctl("show", SERVICE, "-p", "User", "--value") == "vedansh-runtime")
        env = ctl("show", SERVICE, "-p", "EnvironmentFiles", "--value")
        require(env in (str(ETC / "runtime.env"), str(ETC / "runtime.env") + " (ignore_errors=no)"))
        require(not ctl("show", SERVICE, "-p", "DropInPaths", "--value"))
        pid = int(ctl("show", SERVICE, "-p", "MainPID", "--value"))
        require(pid > 1 and service_dir(pid) == LINK.resolve() / "backend")
        key = trusted(ETC / "probe.key").read_text().strip()
        ingress(key, hosts=HOSTS[:1] if local else HOSTS)
        if not local:
            guard = read(ETC / "routing.json")
            path = guard["maxify_path"]
            require(re.fullmatch(r"/[A-Za-z0-9_/-]+", path) and not path.startswith("/api/mobile"))
            status, body = request(HOSTS[1], path)
            require(status == 200 and hashlib.sha256(body).hexdigest() == guard["sha256"])

    def prepare(self):
        require(not PENDING.exists() and not (STATE / "blocked").exists())
        self.manifest = verify_release(self.sha)
        self.old = LINK.readlink()
        require(self.old == release(self.old.name) and self.old != self.new)
        verify_release(self.old.name)
        for path in (UNIT, PROXY):
            pin(path, digest(self.old / "backend/deploy/oracle" / path.name))
        validate(PROXY)
        validate(self.config / "Caddyfile")
        validate(ETC / "hold.Caddyfile")
        self.ops = BASE / "operations"
        sealed(self.ops, self.manifest["operations"])
        self.target = read(ETC / "target.json")
        self.binding = dict(
            target=digest(ETC / "target.json"),
            ops=digest(ETC / "operations.json"),
            contract="retention-v1",
            days=30,
        )
        require(read(ETC / "operations.json") == self.manifest["operations"])
        self.first = not (STATE / "enabled").exists()
        self.approved_hash = digest(ETC / "approval.json")
        self.approval()
        self.health()
        self.diagnostics()

    def approval(self):
        pin(ETC / "approval.json", self.approved_hash)
        record = read(ETC / "approval.json")
        pin(ETC / "target.json", self.binding["target"])
        pin(ETC / "operations.json", self.binding["ops"])
        require(read(ETC / "manifests" / (self.sha + ".json")) == self.manifest)
        require(
            record["binding"] == self.binding
            and record["sha"] == self.sha
            and record["expires"] > time.time()
            and record["prior"] == self.old.name
            and record["manifest"] == digest(ETC / "manifests" / (self.sha + ".json"))
            and record["first"] is self.first
            and record["isolated"] is True
            and record["legacyRetired"] is True
            and record["fenced"] is True
        )
        for name in ("runtime.env", "archive.env", "probe.key", "hold.Caddyfile", "routing.json"):
            pin(ETC / name, record["hashes"][name])
        require(type(record["operatorWait"]) is int and 30 <= record["operatorWait"] <= 120)
        self.operator_wait = record["operatorWait"]
        if not self.first:
            require(read(STATE / "enabled")["binding"] == self.binding)
        require(ctl("is-enabled", "vedansh-recovery.service") == "enabled")
        require(ctl("is-active", "vedansh-storage-monitor.timer") == "active")
        require(ctl("show", "vedansh-storage-monitor.service", "-p", "Result", "--value") == "success")
        # Installed independently, maintained by the operator. Checks schedules,
        # active jobs, direct ingress fence, target freeze and remaining capacity.
        require(ctl("is-active", "vedansh-boot.service") == "active")
        require(run("/usr/local/libexec/vedansh-preflight") == b"READY")
        require(record == read(ETC / "approval.json") and time.time() < record["expires"])
        return int(record["expires"] * 1000)

    def diagnostics(self, drained=False):
        service = probe(self.new / "backend", "runtime")
        maintenance = probe(self.ops, "archive")
        require(service["day"] == maintenance["day"])
        # Rolling 24-hour intake can change while every writer is offline.
        for report in (service, maintenance):
            report["coverage"].pop("intake", None)
        if drained:
            require(service["coverage"] == maintenance["coverage"])
        return service

    def checkpoint(self):
        self.tx.mkdir(mode=0o700)
        sync(STATE)
        self.meta = dict(
            first=self.first,
            previous=self.old.name,
            sha=self.sha,
            generation=self.generation,
            owner=os.environ["INVOCATION_ID"],
            files={},
        )
        self.meta["version"] = 2
        for path in (UNIT, PROXY):
            st = path.stat()
            self.meta["files"][path.name] = [digest(path), stat.S_IMODE(st.st_mode), st.st_gid]
            write(self.tx / path.name, path.read_bytes())
        write(PENDING, self.meta)

    def record_failure(self, failed=None):
        # Only fixed step names are journaled. Never persist exception text.
        try:
            if failed:
                write(self.tx / "unresolved", failed)
                write(STATE / "blocked", self.generation)
            else:
                write(self.tx / "failed-step", read(self.tx / "step"))
        except (OSError, ValueError):
            pass  # Leave the pending journal in place for the watchdog.

    def replacement(self, path, recover):
        if recover:
            source = self.tx / path.name
            expected, mode, gid = self.meta["files"][path.name]
            pin(source, expected)
            if path == PROXY:
                validate(source)
        else:
            source = self.config / path.name
            mode, gid = 0o644, 0
        write(path, source.read_bytes(), mode, gid)

    def step(self, name):
        write(self.tx / "step", name)
        op = name.removeprefix("restore-")
        recover = op != name
        if op == "arm":
            require(ctl("is-active", "vedansh-watchdog.timer") == "active")
            require(ctl("is-enabled", "vedansh-watchdog.timer") == "enabled")
        elif op == "hold":
            self.approval()
            hold = trusted(ETC / "hold.Caddyfile").read_bytes()
            write(self.tx / "mutation", self.generation)
            write(PROXY, hold, 0o644)
            ctl("reload", "caddy")
            ingress((ETC / "probe.key").read_text().strip(), hosts=HOSTS[1:], held=True)
        elif op == "drain":
            ctl("stop", SERVICE)
            require(run("/usr/local/libexec/vedansh-drained") == b"DRAINED")
            self.approval()
        elif op == "before":
            self.before = self.diagnostics(drained=True)
        elif op == "archive":
            import grp

            expiry = min(self.approval(), int(time.time() * 1000) + 45000)
            require(expiry > time.time() * 1000 + 40000)
            try:
                write(
                    PERMIT,
                    dict(drained=True, target=self.target["id"], expires=expiry),
                    0o640,
                    grp.getgrnam("vedansh-archive").gr_gid,
                )
                probe(self.ops, "archive", "archive")
            finally:
                PERMIT.unlink(missing_ok=True)
        elif op == "after":
            self.after = self.diagnostics(drained=True)
            require(
                self.after["day"] == self.before["day"]
                and self.after["coverage"] == {**self.before["coverage"], "missing": 0}
            )
            write(
                self.tx / "rehearsal",
                dict(
                    day=self.after["day"],
                    coverage=self.after["coverage"],
                    sha=self.sha,
                    binding=self.binding,
                    at=time.time(),
                ),
            )
        elif op == "authorize":
            if self.first:
                until = time.monotonic() + self.operator_wait
                while not (self.tx / "enable").exists() and time.monotonic() < until:
                    time.sleep(0.5)
                self.authorization = read(self.tx / "enable")
                require(
                    self.authorization
                    == dict(
                        generation=self.generation,
                        sha=self.sha,
                        binding=self.binding,
                        rehearsal=digest(self.tx / "rehearsal"),
                    )
                )
            self.approval()
            result = self.diagnostics(drained=self.first)
            if self.first:
                require(result["day"] == self.after["day"] and result["coverage"] == self.after["coverage"])
            print("CONFIRM " + self.sha, flush=True)
            require(sys.stdin.readline(128) == "confirm " + self.sha + "\n")
            self.approval()
            if self.first:
                require(time.strftime("%Y-%m-%d", time.gmtime()) == self.after["day"])
        elif op == "isolate":
            if not (self.tx / "restarted").exists():
                ctl("stop", SERVICE)
        elif op == "link":
            if not recover and not (self.tx / "mutation").exists():
                write(self.tx / "mutation", self.generation)
            swap(self.old if recover else self.new)
        elif op == "unit":
            self.replacement(UNIT, recover)
        elif op == "daemon":
            ctl("daemon-reload")
        elif op == "restart":
            if recover:
                require(LINK.readlink() == self.old)
                pin(UNIT, self.meta["files"][UNIT.name][0])
            done = self.tx / "restarted"
            if (
                not recover
                or not done.exists()
                or ctl("show", SERVICE, "-p", "ActiveState", "--value") != "active"
            ):
                ctl("restart", SERVICE)
                if (
                    recover
                    and LINK.readlink() == self.old
                    and digest(UNIT) == self.meta["files"][UNIT.name][0]
                ):
                    write(done, True)
        elif op == "local":
            wait_for_listener()
            self.health(local=True)
        elif op == "validate":
            validate(self.tx / PROXY.name if recover else self.config / "Caddyfile")
        elif op == "proxy":
            self.replacement(PROXY, recover)
        elif op == "reload":
            if recover:
                # Boot may have skipped Caddy. Reopen its startup gate only
                # after the validated, pinned configuration is back on disk.
                pin(PROXY, self.meta["files"][PROXY.name][0])
                write(RUN / "proxy-ready", True)
                ctl("reload-or-restart", "caddy")
            else:
                ctl("reload", "caddy")
        elif op in ("public", "health"):
            expected = self.old if recover else self.new
            require(LINK.readlink() == expected)
            for path in (UNIT, PROXY):
                pin(path, digest(expected / "backend/deploy/oracle" / path.name))
            self.health()
        elif op == "ack":
            print("ACK " + self.generation, flush=True)
            require(sys.stdin.readline(128) == "ack " + self.generation + "\n")
        elif op == "permit":
            PERMIT.unlink(missing_ok=True)
            if ctl("show", "vedansh-archive-run.service", "-p", "LoadState", "--value") != "not-found":
                ctl("stop", "vedansh-archive-run.service")
        else:
            raise RuntimeError("unknown step")

    def finish(self, success):
        require(read(PENDING)["generation"] == self.generation)
        if success:
            # Approval can expire or be withdrawn while the client is waiting.
            self.approval()
            if self.first:
                require(time.strftime("%Y-%m-%d", time.gmtime()) == self.after["day"])
                require(read(self.tx / "enable") == self.authorization)
        if not success:
            write(STATE / "blocked", self.generation)
            if read(PENDING).get("first"):
                (STATE / "enabled").unlink(missing_ok=True)
                sync(STATE)
        elif self.first:
            write(STATE / "enabled", self.authorization)
        # Persist a terminal decision in the journal before retiring the
        # pending pointer. A crash on either side of unlink is replayable.
        write(self.tx / ("success" if success else "recovered"), self.meta)
        self.close()

    def close(self):
        require(read(PENDING) == self.meta)
        sync(self.tx)
        PENDING.unlink()
        sync(STATE)

    def settled(self):
        for decision in ("success", "recovered", "untouched"):
            path = self.tx / decision
            if path.exists():
                require(read(path) == self.meta)
                return True
        return False

    def untouched(self):
        if self.meta.get("version") != 2 or (self.tx / "mutation").exists():
            return False
        write(self.tx / "untouched", self.meta)
        self.close()
        return True

    def abort(self):
        # If writing a decision failed after rename, the new release may
        # already be committed. Only locked recovery may finish that decision.
        if not self.settled() and not self.untouched():
            restore(self)


def recover(generation, boot=False, automatic=False):
    if not PENDING.exists():
        return
    meta = read(PENDING)
    require(re.fullmatch("[0-9a-f]{32}", meta["generation"]))
    require(generation == meta["generation"])
    host = Host(meta["sha"])
    host.meta = meta
    host.old = release(meta["previous"])
    host.generation = generation
    host.tx = trusted(STATE / generation, True)
    if host.settled():
        host.close()
        return
    if host.untouched():
        return
    if boot:
        # Do not start either service from the boot barrier. Restore its
        # inputs first and let the normal watchdog finish health verification.
        for step in ("link", "unit", "daemon"):
            host.step("restore-" + step)
        require(LINK.readlink() == host.old)
        pin(UNIT, meta["files"][UNIT.name][0])
        try:
            host.step("restore-proxy")
        except Exception:
            # Metrics can start from the verified prior release. Keep the
            # journal open so the watchdog can retry proxy recovery.
            host.record_failure(["proxy"])
            return False
        return
    if automatic:
        attempt = host.tx / "attempts"
        n = read(attempt) if attempt.exists() else 0
        if n >= 3:
            write(STATE / "blocked", generation)
            return
        write(attempt, n + 1)
    restore(host)


def main(args):
    require(os.geteuid() == 0)
    trusted(STATE, True)
    trusted(RUN, True)
    with (STATE / "lock").open("a") as lock:
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            if args == ["watch"]:
                return  # systemd kills the controller's cgroup on its hard deadline
            raise
        if args in (["watch"], ["boot"]):
            boot = args == ["boot"]
            if boot:
                (RUN / "proxy-ready").unlink(missing_ok=True)
            if PENDING.exists():
                if recover(read(PENDING)["generation"], boot=boot, automatic=True) is False:
                    return
            if boot:
                write(RUN / "proxy-ready", True)
            return
        if len(args) == 2 and args[0] == "recover":
            recover(args[1])
            return
        require(args == ["serve"] and not PENDING.exists())
        match = re.fullmatch(r"(status|activate) (" + SHA + r")\n", sys.stdin.readline(128))
        require(match)
        action, sha = match.groups()
        host = Host(sha)
        if action == "status":
            host.prepare()
            print("READY " + sha, flush=True)
        else:
            activate(host)
            print("DONE " + sha, flush=True)


if __name__ == "__main__":
    try:
        main(sys.argv[1:])
    except Exception:
        print("BLOCKED", file=sys.stderr)
        sys.exit(1)
