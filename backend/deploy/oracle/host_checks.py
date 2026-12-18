"""Run the actual controller against temporary trees and fake host services."""

import hashlib
import io
import json
import os
import sys
import tempfile
import unittest
from contextlib import ExitStack
from pathlib import Path
from unittest.mock import patch
import activation as a

NEW, OLD = "c" * 40, "e" * 40
GEN = "b" * 32


def save(path, data):
    path.parent.mkdir(exist_ok=True, parents=True)
    if not isinstance(data, bytes):
        data = json.dumps(data).encode()
    path.write_bytes(data)
    return hashlib.sha256(data).hexdigest()


class HostTests(unittest.TestCase):
    def setUp(self):
        stack = ExitStack()
        self.addCleanup(stack.close)
        root = Path(stack.enter_context(tempfile.TemporaryDirectory()))
        state, etc, base, run = [root / n for n in ("state", "etc", "base", "run")]
        for path in (state, etc, base, run):
            path.mkdir()
        stack.enter_context(
            patch.multiple(
                a,
                BASE=base,
                STATE=state,
                ETC=etc,
                RUN=run,
                LINK=base / "current",
                UNIT=etc / "vedansh-metrics.service",
                PROXY=etc / "Caddyfile",
                PENDING=state / "pending",
                PERMIT=run / "permit",
            )
        )
        stack.enter_context(patch.object(a, "trusted", lambda path, directory=False: path))
        stack.enter_context(patch.object(os, "fchown"))
        stack.enter_context(
            patch.dict(
                os.environ, INVOCATION_ID="fixture", VEDANSH_CONTROL_UNIT="vedansh-control@1.service"
            )
        )
        stack.enter_context(patch("grp.getgrnam")).return_value.gr_gid = os.getgid()
        stack.enter_context(patch("secrets.token_hex", return_value=GEN))
        stack.enter_context(patch.object(a, "wait_for_listener"))
        self.original_health = a.Host.health
        stack.enter_context(patch.object(a.Host, "health"))
        stack.enter_context(patch.object(a, "ingress"))
        stack.enter_context(patch.object(a, "ctl", side_effect=self.ctl))
        stack.enter_context(patch.object(a, "run", side_effect=self.run_cmd))
        stack.enter_context(patch.object(sys, "stdout", io.StringIO()))
        self.input = stack.enter_context(
            patch.object(sys, "stdin", io.StringIO("confirm " + NEW + "\nack " + GEN + "\n"))
        )
        self.ops = {"ops/prune-analytics.mjs": save(base / "operations/ops/prune-analytics.mjs", b"ops")}
        for sha in (NEW, OLD):
            keys = [
                "package-lock.json",
                ".next/BUILD_ID",
                "ops/prune-analytics.mjs",
                "ops/retention-contract.mjs",
                "deploy/oracle/Caddyfile",
                "deploy/oracle/vedansh-metrics.service",
            ]
            files = {"backend/" + key: save(a.release(sha) / "backend" / key, sha.encode()) for key in keys}
            self.manifest = save(
                etc / "manifests" / (sha + ".json"),
                dict(files=files, operations=self.ops, sha=sha, contract="retention-v1"),
            )
        a.swap(a.release(OLD))
        for item in (a.PROXY, a.UNIT):
            save(item, OLD.encode())
        self.binding = dict(
            ops=save(etc / "operations.json", self.ops),
            contract="retention-v1",
            days=30,
            target=save(etc / "target.json", {"id": "local"}),
        )
        hashes = {
            name: save(etc / name, b"fixture")
            for name in ("runtime.env", "archive.env", "probe.key", "routing.json", "hold.Caddyfile")
        }
        self.record = dict(
            binding=self.binding,
            sha=NEW,
            expires=9999999999,
            operatorWait=90,
            prior=OLD,
            isolated=True,
            first=True,
            manifest=a.digest(etc / "manifests" / (NEW + ".json")),
            legacyRetired=True,
            fenced=True,
            hashes=hashes,
        )
        save(etc / "approval.json", self.record)
        self.archived = False
        self.failed = False
        self.calls = []
        # Keep subprocess timeout polling on the real clock, including on Linux.
        clock = stack.enter_context(patch.object(a, "time", wraps=a.time))
        clock.strftime.return_value = "2026-12-17"
        self.host = a.Host(NEW)
        clock.sleep.side_effect = self.operator

    def operator(self, _):
        save(
            self.host.tx / "enable",
            dict(
                sha=NEW,
                generation=GEN,
                binding=self.binding,
                rehearsal=a.digest(self.host.tx / "rehearsal"),
            ),
        )

    def run_cmd(self, *args, **kwargs):
        if "systemd-run" in args[0]:
            if args[-1] == "archive":
                self.assertTrue(a.PERMIT.exists())
                self.archived = True
            role = "runtime" if "--uid=vedansh-runtime" in args else "archive"
            return json.dumps(
                dict(
                    role=role,
                    ready=not self.failed,
                    day="2026-12-17",
                    coverage={"missing": int(not self.archived)},
                )
            ).encode()
        if "drained" in args[0]:
            return b"DRAINED"
        return b"READY"

    def ctl(self, *args):
        self.calls.append(args)
        if "Result" in args:
            return "success"
        return dict(**{"is-active": "active", "is-enabled": "enabled", "show": "not-found"}).get(
            args[0], ""
        )

    def test_full(self):
        a.activate(self.host)
        self.assertEqual(a.LINK.readlink(), a.release(NEW))
        self.assertEqual(a.PROXY.read_text(), NEW)
        self.assertTrue(self.archived)
        self.assertFalse(a.PERMIT.exists())
        self.assertTrue((a.STATE / "enabled").is_file())
        self.assertFalse(a.PENDING.exists())
        a.recover(GEN)
        self.assertEqual(a.UNIT.read_text(), NEW)
        a.sealed(a.BASE / "operations", self.ops)

    def test_failure_after_restart(self):
        self.input.seek(0)
        self.input.write("confirm " + NEW + "\nack " + "f" * 32 + "\n")
        self.input.seek(0)
        with self.assertRaises(RuntimeError):
            a.activate(self.host)
        self.assertEqual(a.LINK.readlink(), a.release(OLD))
        self.assertEqual(a.PROXY.read_text(), OLD)
        self.assertEqual(a.UNIT.read_text(), OLD)
        self.assertTrue((a.STATE / "blocked").exists())
        self.assertFalse(a.PENDING.exists())

    def test_interrupted_hold_and_boot_recovery(self):
        self.host.prepare()
        self.host.checkpoint()
        self.host.step("hold")
        with self.assertRaises(RuntimeError):
            a.recover("0" * 32)
        self.assertEqual(a.PROXY.read_bytes(), b"fixture")
        with patch.object(os, "geteuid", return_value=0):
            a.main(["watch"])
            a.main(["watch"])
        self.assertEqual(a.PROXY.read_text(), OLD)
        self.assertEqual(self.calls.count(("restart", a.SERVICE)), 1)

    def test_gate_and_tampering(self):
        for changes in (
            dict(sha=OLD),
            dict(binding={}),
            dict(expires=1),
            dict(legacyRetired=False),
            dict(fenced=False),
            dict(isolated=False),
            dict(manifest="stale"),
        ):
            save(a.ETC / "approval.json", {**self.record, **changes})
            with self.assertRaises(RuntimeError):
                a.activate(self.host)
        save(a.ETC / "approval.json", self.record)
        self.failed = True
        with self.assertRaises(RuntimeError):
            a.activate(self.host)
        self.failed = False
        save(self.host.config / "Caddyfile", b"tampered")
        with self.assertRaises(RuntimeError):
            a.activate(self.host)
        self.assertFalse(a.PENDING.exists())
        self.assertFalse(self.archived)
        self.assertFalse(any(op[0] == "stop" for op in self.calls))

    def test_health(self):
        def ctl(*args):
            return {
                "is-active": "active",
                "is-enabled": "enabled",
                "User": "vedansh-runtime",
                "EnvironmentFiles": str(a.ETC / "runtime.env"),
                "MainPID": "51",
                "DropInPaths": "",
            }[args[-2] if args[0] == "show" else args[0]]

        save(
            a.ETC / "routing.json",
            dict(ipv4=["192.0.2.1"], maxify_path="/fixture", sha256=hashlib.sha256(b"ok").hexdigest()),
        )
        with patch.object(a, "ctl", side_effect=ctl), patch.object(
            a, "service_dir", return_value=a.LINK.resolve() / "backend"
        ), patch.object(a.socket, "getaddrinfo", return_value=[(0, 0, 0, 0, ("192.0.2.1",))]), patch.object(
            a, "request", return_value=(200, b"ok")
        ):
            self.original_health(self.host)
            with patch.object(a, "request", return_value=(200, b"wrong")):
                with self.assertRaises(RuntimeError):
                    self.original_health(self.host)

    def test_locked_commands(self):
        with patch.object(os, "geteuid", return_value=0):
            with (a.STATE / "lock").open("a") as handle:
                a.fcntl.flock(handle, a.fcntl.LOCK_EX)
                a.main(["watch"])
                with self.assertRaises(BlockingIOError):
                    a.main(["serve"])
            for text in (
                "status " + NEW + "\n",
                "activate " + NEW + "\nconfirm " + NEW + "\nack " + GEN + "\n",
            ):
                with patch.object(sys, "stdin", io.StringIO(text)):
                    a.main(["serve"])
            a.main(["recover", GEN])

    def test_later_release(self):
        save(a.STATE / "enabled", dict(binding=self.binding))
        save(a.ETC / "approval.json", {**self.record, "first": False})
        a.activate(self.host)
        self.assertFalse(self.archived)
        self.assertNotIn(("stop", a.SERVICE), self.calls)

    def test_client_protocol(self):
        from subprocess import run

        for name, script in {
            "curl": 'echo "$*" >>"$PROBES"; echo "${RESULT:-405}"',
            "gh": "echo $TESTED_SHA",
            "ssh": """case "$*" in
              *status*) echo READY $TESTED_SHA;;
              *activate*)
                echo CONFIRM $TESTED_SHA
                read command sha
                test "$command:$sha" = "confirm:$TESTED_SHA" || exit 1
                echo ACK $GEN
                read command gen
                test "$command:$gen" = "ack:$GEN" || exit 1
                echo DONE $TESTED_SHA;;
              *) exit 1;;
            esac""",
        }.items():
            path = a.STATE / name
            path.write_text("#!/bin/sh\n" + script + "\n")
            path.chmod(0o700)
        env = dict(
            PATH=str(a.STATE) + ":/usr/bin:/bin",
            SSH_TARGET="vedansh-upload@fixture",
            SSH_KEY="dummy",
            SSH_HOSTS="pinned",
            TESTED_SHA=NEW,
            GEN=GEN,
            PROBES=str(a.STATE / "probes"),
            GITHUB_RUN_ATTEMPT="1",
            GITHUB_REF="refs/heads/main",
            GITHUB_REPOSITORY="test/fixture",
        )
        cmd = ["bash", Path(__file__).parent / "deploy-existing-vm.sh"]
        run(cmd, env=env, check=True, timeout=4)
        self.assertEqual(len((a.STATE / "probes").read_text().splitlines()), 4)
        self.assertNotEqual(run(cmd, env={**env, "RESULT": "503"}, timeout=4).returncode, 0)

    def test_expired_archive(self):
        self.host.prepare()
        self.host.checkpoint()
        save(a.ETC / "approval.json", {**self.record, "expires": 1})
        with self.assertRaises(RuntimeError):
            self.host.step("archive")
        self.assertFalse(a.PERMIT.exists())
        self.assertFalse(self.archived)

    def test_boot_barrier(self):
        self.host.prepare()
        self.host.checkpoint()
        self.host.step("link")
        self.host.step("unit")
        self.host.step("proxy")
        with patch.object(os, "geteuid", return_value=0):
            a.main(["boot"])
        self.assertTrue(a.PENDING.exists())
        self.assertEqual(a.LINK.readlink(), a.release(OLD))
        self.assertEqual(a.UNIT.read_text(), OLD)
        self.assertEqual(a.PROXY.read_text(), OLD)
        self.assertNotIn(("restart", a.SERVICE), self.calls)
        self.assertTrue((a.RUN / "proxy-ready").exists())

    def test_normal_boot_allows_proxy_start(self):
        with patch.object(os, "geteuid", return_value=0):
            a.main(["boot"])
        self.assertTrue((a.RUN / "proxy-ready").exists())
        dropin = (Path(__file__).parent / "caddy.service.d/vedansh.conf").read_text()
        self.assertIn("ConditionPathExists=/run/vedansh/proxy-ready", dropin)
        self.assertIn("After=vedansh-boot.service", dropin)

    def test_recovery_health_retry(self):
        self.host.prepare()
        self.host.checkpoint()
        original = self.host.health

        def fail_public(local=False):
            if not local:
                raise OSError("DNS unavailable")

        self.host.health = fail_public
        with self.assertRaises(RuntimeError):
            a.restore(self.host)
        self.assertTrue(a.PENDING.exists())
        self.host.health = original
        with patch.object(
            a, "ctl", side_effect=lambda *args: "active" if "ActiveState" in args else self.ctl(*args)
        ):
            a.restore(self.host)
        self.assertEqual(self.calls.count(("restart", a.SERVICE)), 1)

    def test_peer_mismatch_before_authorization(self):
        save(a.ETC / "routing.json", {"ipv4": ["192.0.2.1"]})
        with patch.object(a.http.client, "HTTPSConnection") as client, patch.object(
            a.socket, "getaddrinfo", return_value=[(0, 0, 0, 0, ("192.0.2.1", 443))]
        ):
            client.return_value.sock.getpeername.return_value = ("192.0.2.2", 443)
            with self.assertRaises(RuntimeError):
                a.request(a.HOSTS[1], "/fixture", "fixture")
            client.return_value.request.assert_not_called()

    def test_automatic_recovery_is_bounded(self):
        self.host.prepare()
        self.host.checkpoint()
        self.host.step("link")
        with patch.object(a.Host, "health", side_effect=OSError("secret")):
            for _ in range(3):
                with self.assertRaises(RuntimeError):
                    a.recover(GEN, automatic=True)
        count = len(self.calls)
        a.recover(GEN, automatic=True)
        self.assertEqual(len(self.calls), count)
        self.assertEqual(a.read(self.host.tx / "unresolved"), ["local"])
        self.assertEqual(a.read(a.STATE / "blocked"), GEN)
        a.recover(GEN)
        self.assertFalse(a.PENDING.exists())

    def test_controller_budget(self):
        import re

        root = Path(__file__).parent

        def limit(name, pattern):
            return int(re.search(pattern, (root / name).read_text())[1])

        hard = limit("vedansh-control@.service", r"RuntimeMaxSec=(\d+)")
        # Nine probes, two full health passes, hold and local probes,
        # the operator wait and a reserve for staging and service commands.
        self.assertGreaterEqual(hard, 9 * 40 + 2 * 25 * 3 + 16 * 3 + 8 * 3 + 120 + 180)
        self.assertGreater(limit("forced-command.py", r"settimeout\((\d+)"), hard)
        self.assertGreater(limit("deploy-existing-vm.sh", r"alarm\((\d+)"), hard + 320)

    def test_lost_approval_after_ack(self):
        original = self.host.step

        def expire(step):
            original(step)
            if step == "ack":
                (a.ETC / "approval.json").unlink()

        self.host.step = expire
        with self.assertRaises(FileNotFoundError):
            a.activate(self.host)
        self.assertEqual(a.LINK.readlink(), a.release(OLD))
        self.assertFalse((a.STATE / "enabled").exists())

    def test_failed_link_does_not_restart_or_reopen(self):
        self.host.prepare()
        self.host.checkpoint()
        self.host.step("link")
        with patch.object(a, "swap", side_effect=OSError("unavailable")):
            with self.assertRaises(RuntimeError):
                a.restore(self.host)
        self.assertIn(("stop", a.SERVICE), self.calls)
        self.assertNotIn(("restart", a.SERVICE), self.calls)
        self.assertNotIn(("reload", "caddy"), self.calls)
        self.assertTrue(a.PENDING.exists())
        a.recover(GEN)
        self.assertEqual(a.LINK.readlink(), a.release(OLD))

    def test_snapshot_equality_only_during_hold(self):
        self.host.prepare()

        def changing(*args):
            return {"day": "2026-12-17", "coverage": {"eventSnapshot": args[1]}}

        with patch.object(a, "probe", side_effect=changing):
            self.host.diagnostics()
            with self.assertRaises(RuntimeError):
                self.host.diagnostics(drained=True)

    def test_refusal_before_mutation_does_not_restart(self):
        with patch.object(self.host, "step", side_effect=RuntimeError("watchdog unavailable")):
            with self.assertRaises(RuntimeError):
                a.activate(self.host)
        self.assertFalse(a.PENDING.exists())
        self.assertFalse((a.STATE / "blocked").exists())
        self.assertNotIn(("stop", a.SERVICE), self.calls)
        self.assertNotIn(("restart", a.SERVICE), self.calls)

    def test_boot_proxy_failure_does_not_prevent_backend_recovery(self):
        self.host.prepare()
        self.host.checkpoint()
        self.host.step("link")
        self.host.step("proxy")
        ready = a.RUN / "proxy-ready"
        save(ready, True)
        with patch.object(a, "validate", side_effect=RuntimeError("failed validation")), patch.object(
            os, "geteuid", return_value=0
        ):
            a.main(["boot"])
        self.assertEqual(a.PROXY.read_text(), NEW)
        self.assertFalse(ready.exists())
        self.assertTrue(a.PENDING.exists())
        self.assertEqual(a.LINK.readlink(), a.release(OLD))
        self.assertIn(("daemon-reload",), self.calls)
        self.assertEqual(a.read(self.host.tx / "unresolved"), ["proxy"])
        a.recover(GEN)
        self.assertTrue(ready.exists())
        self.assertEqual(a.PROXY.read_text(), OLD)
        self.assertIn(("reload-or-restart", "caddy"), self.calls)
        self.assertFalse(a.PENDING.exists())

    def test_boot_before_mutation(self):
        self.host.prepare()
        self.host.checkpoint()
        with patch.object(a, "swap") as swap:
            a.recover(GEN, boot=True)
            swap.assert_not_called()
        self.assertFalse(a.PENDING.exists())

    def test_failed_final_sync_cannot_undo_committed_success(self):
        original = a.sync
        failed = False

        def fault(path):
            nonlocal failed
            if not failed and (self.host.tx / "success").exists():
                failed = True
                raise OSError("durability uncertain")
            original(path)

        with patch.object(a, "sync", side_effect=fault):
            with self.assertRaises(OSError):
                a.activate(self.host)
        self.assertTrue(failed)
        self.assertTrue(a.PENDING.exists())
        self.assertEqual(a.LINK.readlink(), a.release(NEW))
        a.recover(GEN, boot=True)
        a.recover(GEN)
        self.assertFalse(a.PENDING.exists())
        self.assertTrue((a.STATE / "enabled").exists())
        self.assertFalse((self.host.tx / "recovered").exists())
        self.assertEqual(a.LINK.readlink(), a.release(NEW))

    def test_recovery_proxy_error_leaves_prior_backend_running(self):
        self.host.prepare()
        self.host.checkpoint()
        self.host.step("link")
        with patch.object(a, "validate", side_effect=RuntimeError("bad proxy")):
            with self.assertRaises(RuntimeError):
                a.restore(self.host)
        self.assertIn(("restart", a.SERVICE), self.calls)
        self.assertNotIn(("reload", "caddy"), self.calls)
        self.assertTrue(a.PENDING.exists())

    def test_recovery_budget(self):
        import re

        text = (Path(__file__).parent / "vedansh-recovery.service").read_text()
        limit = int(re.search(r"TimeoutStartSec=(\d+)", text)[1])
        # 12 service/validation commands, two six-command health checks,
        # ten initial connection probes, eight local and 25 full probes.
        self.assertGreaterEqual(limit, (12 + 2 * 6) * 12 + 10 * (3 + 1) + (8 + 25) * 3 + 30)


if __name__ == "__main__":
    unittest.main()
