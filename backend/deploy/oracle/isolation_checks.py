"""Disposable GitHub-hosted Linux runner only. Never modify host users or live paths."""

import hashlib
import importlib.util
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("control", HERE / "activation.py")
control = importlib.util.module_from_spec(spec)
spec.loader.exec_module(control)


@unittest.skipUnless(sys.platform == "linux" and os.getuid() == 0, "isolated Linux runner required")
class Boundary(unittest.TestCase):
    def test_isolation(self):
        # Use unmapped numeric IDs in children. No useradd, sudoers, groups or SSH changes.
        with tempfile.TemporaryDirectory(dir="/var/lib") as directory:
            root = Path(directory)
            root.chmod(0o755)
            tree = root / "release"
            tree.mkdir(mode=0o755)
            (tree / "entry").write_bytes(b"approved")
            manifest = {"entry": hashlib.sha256(b"approved").hexdigest()}
            control.sealed(tree, manifest)
            for name in ("approval", "archive.env", "journal"):
                control.write(root / name, b"fixture")
            forced = root / "forced"
            forced.write_bytes((HERE / "forced-command.py").read_bytes())
            for uid in (51001, 51002, 51003):

                def limited(args, env=None):
                    return subprocess.run(
                        args,
                        user=uid,
                        group=uid,
                        extra_groups=[],
                        env=env or {},
                        capture_output=True,
                        cwd=root,
                        timeout=3,
                    ).returncode

                self.assertEqual(limited(["/usr/bin/test", "-r", "release/entry"]), 0)
                for name in ("approval", "archive.env", "journal"):
                    self.assertNotEqual(limited(["/usr/bin/cat", name]), 0)
                for name in ("approval", "forced", "journal", "release", "release/entry", "."):
                    self.assertNotEqual(limited(["/usr/bin/test", "-w", name]), 0)
                for cmd in ("activate ../escape", "status " + ("f" * 40) + ";id", "recover", "/bin/sh"):
                    self.assertNotEqual(
                        limited(["/usr/bin/python3", "-I", "forced"], {"SSH_ORIGINAL_COMMAND": cmd}), 0
                    )
            (tree / "entry").write_bytes(b"changed")
            with self.assertRaises(RuntimeError):
                control.sealed(tree, manifest)
            (tree / "entry").unlink()
            (tree / "entry").symlink_to("../archive.env")
            with self.assertRaises(RuntimeError):
                control.sealed(tree, manifest)
            with self.assertRaises(RuntimeError):
                control.release("../escape")


if __name__ == "__main__":
    unittest.main()
