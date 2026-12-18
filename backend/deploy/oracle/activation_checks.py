"""Sandbox tests. No VM, public network, systemd or real secrets."""

import os
import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
import activation as a

SHA = "a" * 40
HERE = Path(__file__).parent.resolve()


class FakeHost:
    def __init__(self, fail=None):
        self.fail = fail
        self.trace = []
        self.live = "old"
        self.proxy = "old"
        self.unit = "old"
        self.ops = "pinned"
        self.first = True
        self.pending = None
        self.closed = False
        self.allowed = True

    def step(self, key):
        self.trace.append(key)
        if key in ("link", "restore-link"):
            self.live = "new" if key == "link" else "old"
        if key in ("unit", "restore-unit"):
            self.unit = "new" if key == "unit" else "old"
        if key in ("hold", "proxy", "restore-proxy"):
            self.proxy = {"hold": "held", "proxy": "new", "restore-proxy": "old"}[key]
        if key == self.fail:
            raise RuntimeError(key)

    def prepare(self):
        if self.pending or self.closed or not self.allowed:
            raise RuntimeError("closed")
        self.step("prepare")

    def checkpoint(self):
        self.pending = SHA
        self.step("checkpoint")

    def abort(self):
        a.restore(self)

    def record_failure(self, failed=None):
        self.closed = True

    def finish(self, success):
        self.closed = not success
        self.pending = None


class Tests(unittest.TestCase):
    def test_interruptions(self):
        good = FakeHost()
        a.activate(good)
        self.assertEqual((good.live, good.unit, good.proxy), ("new",) * 3)
        self.assertIn("archive", good.trace)
        self.assertLess(good.trace.index("checkpoint"), good.trace.index("hold"))
        self.assertLess(good.trace.index("authorize"), good.trace.index("link"))
        for key in good.trace:
            with self.subTest(key=key):
                h = FakeHost(key)
                with self.assertRaises(RuntimeError):
                    a.activate(h)
                self.assertEqual((h.live, h.unit, h.proxy), ("old",) * 3)
                self.assertEqual(h.ops, "pinned")
                if "hold" in h.trace:
                    self.assertIn("restore-health", h.trace)
                    self.assertTrue(h.closed)

    def test_later_and_closed(self):
        h = FakeHost()
        h.first = False
        a.activate(h)
        self.assertFalse({"archive", "hold", "drain"}.intersection(h.trace))
        h = FakeHost()
        h.allowed = False
        with self.assertRaises(RuntimeError):
            a.activate(h)
        self.assertFalse(h.trace)

    def test_recovery_continues_and_retries(self):
        h = FakeHost("restore-unit")
        h.checkpoint()
        with self.assertRaises(RuntimeError):
            a.restore(h)
        self.assertIn("restore-validate", h.trace)
        self.assertNotIn("restore-restart", h.trace)
        self.assertNotIn("restore-reload", h.trace)
        self.assertEqual(h.pending, SHA)
        h.fail = None
        a.restore(h)
        self.assertIsNone(h.pending)
        self.assertTrue(h.closed)

    def test_probe(self):
        calls = []

        def ok(host, path, key=None):
            calls.append((host, path))
            if key is None:
                return 405, b""
            if key == "test":
                return 400, b'{"error":"Invalid JSON"}'
            return 401, b""

        a.ingress("test", ok)
        self.assertEqual(len(calls), 24)
        for status in [301, 503, 401, 200, 400]:
            with self.assertRaises(RuntimeError):
                a.ingress("test", lambda h, p, k=None: (405 if k is None else status, b""))
        with self.assertRaises(RuntimeError):
            a.ingress("", ok)

    def test_ssh_refuses_missing_check(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            ssh = root / "ssh"
            ssh.write_text('#!/bin/sh\necho "$@" >> "$LOG"\necho BLOCKED\n')
            ssh.chmod(0o700)
            env = dict(
                PATH=tmp + ":/usr/bin:/bin",
                LOG=str(root / "log"),
                SSH_TARGET="vedansh-upload@fixture",
                SSH_KEY="fake",
                SSH_HOSTS="pinned",
                TESTED_SHA=SHA,
                GITHUB_REF="refs/heads/main",
                GITHUB_RUN_ATTEMPT="1",
            )
            for bad in [dict(GITHUB_REF="refs/heads/topic"), dict(GITHUB_RUN_ATTEMPT="2"), {}]:
                result = subprocess.run(
                    ["bash", HERE / "deploy-existing-vm.sh"], env={**env, **bad}, timeout=5
                )
                self.assertNotEqual(result.returncode, 0)
            lines = (root / "log").read_text().splitlines()
            self.assertEqual(len(lines), 1)
            self.assertIn("status " + SHA, lines[0])
            self.assertIn("StrictHostKeyChecking=yes", lines[0])

    def test_transport(self):
        for host, client in [(a.HOSTS[0], "HTTPConnection"), (a.HOSTS[1], "HTTPSConnection")]:
            with patch.object(a.http.client, client) as mock, patch.object(
                a, "read", return_value={"ipv4": ["192.0.2.1"]}
            ), patch.object(a.socket, "getaddrinfo", return_value=[(0, 0, 0, 0, ("192.0.2.1", 443))]):
                mock.return_value.sock.getpeername.return_value = ("192.0.2.1", 443)
                response = mock.return_value.getresponse.return_value
                response.status = 405
                response.read.return_value = b""
                self.assertEqual(a.request(host, "/fixture"), (405, b""))
                a.request(host, "/fixture", "synthetic")
                self.assertEqual(mock.return_value.request.call_args.args[2], b"{")
        a.ingress("fixture", lambda h, p, k=None: (503 if k else 405, b""), held=True)
        with self.assertRaises(RuntimeError):
            a.request("unknown", "/")
        with self.assertRaises(RuntimeError):
            a.release("../escape")
        self.assertEqual(a.run("/bin/echo", "hello"), b"hello")
        with patch.object(a, "run", return_value=b"active"):
            self.assertEqual(a.ctl("is-active", "fixture"), "active")

    def test_owner_and_symlinks(self):
        import stat
        from types import SimpleNamespace

        def metadata(path):
            mode = stat.S_IFREG if path.name == "file" else stat.S_IFDIR
            return SimpleNamespace(st_uid=0, st_mode=mode | 0o600, st_nlink=1)

        with patch.object(Path, "lstat", metadata):
            a.trusted(Path("/root/file"))
        with patch.object(Path, "lstat", return_value=SimpleNamespace(st_uid=0, st_mode=stat.S_IFLNK)):
            with self.assertRaises(RuntimeError):
                a.trusted(Path("/root/file"))

    def test_forced_protocol(self):
        import io, runpy, sys
        from unittest.mock import MagicMock

        serve = runpy.run_path(str(HERE / "forced-command.py"))["serve"]
        for bad in ("status ../", "prune " + SHA, "activate " + SHA + ";id", "status " + SHA + "\n"):
            self.assertEqual(serve(bad), 1)
        for command, answer, response, status in [
            ("status", "READY " + SHA + "\n", "", 0),
            ("status", "BLOCKED\n", "", 1),
            (
                "activate",
                "CONFIRM " + SHA + "\nACK " + "b" * 32 + "\nDONE " + SHA + "\n",
                "confirm " + SHA + "\nack " + "b" * 32 + "\n",
                0,
            ),
            (
                "activate",
                "CONFIRM " + SHA + "\nACK " + "b" * 32 + "\n",
                "confirm " + SHA + "\nack " + "f" * 32 + "\n",
                1,
            ),
            ("activate", "CONFIRM " + "f" * 40 + "\n", "", 1),
        ]:
            control = MagicMock()
            control.makefile.return_value = io.StringIO(answer)
            with patch("socket.socket") as sock, patch.object(
                sys, "stdin", io.StringIO(response)
            ), patch.object(sys, "stdout", io.StringIO()):
                sock.return_value.__enter__.return_value = control
                self.assertEqual(serve(command + " " + SHA), status)
                control.connect.assert_called_once_with("/run/vedansh/control.sock")

    def test_diagnostic_envelopes(self):
        import json

        counts = {"events": 2, "heartbeats": 0, "archive": 1}
        payload = dict(ready=False, reason="invalid_calendar", invalid=counts, detail="secret")
        with tempfile.TemporaryDirectory() as temp, patch.object(a, "STATE", Path(temp)), patch.object(
            os, "fchown"
        ):
            with patch.object(
                a,
                "run",
                side_effect=subprocess.CalledProcessError(
                    1, "fixture", output=json.dumps(payload).encode()
                ),
            ):
                with self.assertRaisesRegex(RuntimeError, "diagnostic failed"):
                    a.probe(Path(temp), "runtime")
            self.assertEqual(
                json.loads((Path(temp) / "last-diagnostic").read_text()),
                dict(role="runtime", reason="invalid_calendar", invalid=counts),
            )
        for value in (b"not JSON", b"null", b'{"ready":false,"reason":"secret"}', b'{"ready":true}'):
            self.assertEqual(
                a.diagnostic_failure("archive", value), dict(role="archive", reason="check_failed")
            )

    def test_local_wait_is_bounded(self):
        with patch.object(a.time, "sleep"), patch.object(
            a, "request", side_effect=ConnectionRefusedError
        ) as send:
            with self.assertRaises(ConnectionRefusedError):
                a.wait_for_listener()
            self.assertEqual(send.call_count, 10)

    def test_local_wait_handles_cold_start_but_rejects_bad_status(self):
        with patch.object(a.time, "sleep") as sleep, patch.object(
            a, "request", side_effect=[TimeoutError, ConnectionResetError, (405, b"")]
        ) as send:
            a.wait_for_listener()
            self.assertEqual(send.call_count, 3)
            self.assertEqual(sleep.call_count, 2)
        with patch.object(a, "request", return_value=(503, b"")) as send:
            with self.assertRaises(RuntimeError):
                a.wait_for_listener()
            send.assert_called_once()


if __name__ == "__main__":
    unittest.main()
