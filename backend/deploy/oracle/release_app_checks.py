"""Exercise the application switch with disposable directories and fake services."""
from pathlib import Path
import os
import subprocess
import tempfile
import unittest

SHA = "a" * 40
HOST = Path(__file__).with_name("release-app.sh").read_text()


class Switch(unittest.TestCase):
    def attempt(self, replies, *, changed=False, broken=False, restricted=False):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp).resolve()
            previous = root / "releases" / "original"
            candidate = root / "releases" / "app-1234"
            for release in [previous, candidate]:
                folder = release / "backend"
                (folder / "prisma").mkdir(parents=True)
                (folder / "prisma/schema.prisma").touch()
                (folder / "package-lock.json").touch()
            (previous / "backend/node_modules/.bin").mkdir(parents=True)
            binary = previous / "backend/node_modules/.bin/next"
            binary.touch()
            binary.chmod(0o755)
            (candidate / "backend/.next").mkdir()
            (candidate / "backend/.next/routes-manifest.json").write_text(SHA)
            if changed:
                (candidate / "backend/package-lock.json").write_text("different")
            if restricted:
                (root / "restricted").mkdir()
            link = root / "current"
            link.symlink_to(previous)
            host = HOST.replace("/opt/vedansh-metrics", str(root)).replace("/etc/vedansh", str(root / "restricted"))
            fixture = r"""
systemctl() {
  case "$*" in
    'show -p User '*) id -un ;;
    'show -p WorkingDirectory '*) echo "$base/current/backend" ;;
    'restart '*) echo restart >> "$base/restarts" ;;
    'is-active '*) return 0 ;;
    *) return 1 ;;
  esac
}
sudo() { [[ "$1" == -n ]] || return 1; shift; "$@"; }
curl() {
  echo 'HTTP/1.1 405 Method Not Allowed'
  if [[ "$(readlink "$base/current")" == "$candidate" && "$BROKEN" == no ]]; then
    echo "X-Vedansh-Release: $sha"
  fi
}
sleep() { :; }
"""
            if os.uname().sysname == "Darwin":
                fixture += """
flock() { :; }
readlink() { command readlink "$2"; }
cp() { command cp -a "$3" "$4"; }
mv() { python3 -c 'import os,sys; os.replace(*sys.argv[1:])' "$2" "$3"; }
"""
                fixture = fixture.replace('$(readlink "$base/current")', '$(command readlink "$base/current")')
            result = subprocess.run(
                ["bash", "-c", fixture + host, "test", SHA, str(candidate)],
                env={**os.environ, "BROKEN": "yes" if broken else "no"},
                input=replies.replace("SHA", SHA), text=True, timeout=10, capture_output=True)
            self.assertEqual(link.resolve(), previous if result.returncode else candidate)
            restarts = root / "restarts"
            return result, len(restarts.read_text().splitlines()) if restarts.exists() else 0

    def test_success(self):
        result, restarts = self.attempt("activate SHA\nconfirm SHA\n")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(restarts, 1)
        self.assertEqual(result.stdout.splitlines(), ["READY", "VERIFY", "DONE"])

    def test_no_switch(self):
        for options in [dict(changed=True), dict(restricted=True), {}]:
            result, restarts = self.attempt("activate wrong\n", **options)
            self.assertNotEqual(result.returncode, 0)
            self.assertEqual(restarts, 0)

    def test_bad_build_or_lost_confirmation_rolls_back(self):
        for broken in (True, False):
            result, restarts = self.attempt("activate SHA\n", broken=broken)
            self.assertNotEqual(result.returncode, 0)
            self.assertIn("Restored prior healthy backend", result.stderr)
            self.assertEqual(restarts, 2)


if __name__ == "__main__":
    unittest.main()
