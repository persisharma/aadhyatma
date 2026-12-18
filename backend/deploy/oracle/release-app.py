"""Release only the tested GitHub artifact to the existing metrics service."""
import os
from pathlib import Path
import re
import shlex
import subprocess
import sys


def require(condition, message):
    if not condition:
        raise SystemExit(message)


def check_head(sha):
    main = subprocess.check_output([
        "gh", "api", "repos/{}/branches/main".format(os.environ["GITHUB_REPOSITORY"]),
        "--jq", "select(.protected == true) | .commit.sha"
    ], text=True, timeout=12)
    require(main.strip() == sha, "Protected main moved. Start a fresh release.")


def public_probe(sha):
    for route in ("devices", "heartbeat", "events"):
        headers = subprocess.check_output([
            "curl", "--disable", "--silent", "--show-error", "--max-time", "8",
            "--dump-header", "-", "--output", "/dev/null",
            "https://api.incardible.in/api/mobile/" + route,
        ], text=True, timeout=10).lower().splitlines()
        require(headers and headers[0].split()[1] == "405" and
                "x-vedansh-release: " + sha in headers, "Public verification failed for " + route)
        print("Verified public", route, sha, flush=True)


def main(directory, artifact):
    sha = os.environ["GITHUB_SHA"]
    target = os.environ["SSH_TARGET"]
    require(re.fullmatch(r"[0-9a-f]{40}", sha) and
            os.environ["GITHUB_REF"] == "refs/heads/main" and
            os.environ["GITHUB_REF_PROTECTED"] == "true" and
            os.environ["GITHUB_EVENT_NAME"] == "workflow_dispatch" and
            os.environ["GITHUB_RUN_ATTEMPT"] == "1", "Only a fresh protected main dispatch can deploy.")
    require(re.fullmatch(r"[a-z][a-z0-9_-]*@[A-Za-z0-9.-]+", target), "Invalid SSH target")
    ssh = ["ssh", "-F", "/dev/null", "-i", str(directory / "key"),
           "-o", "HostKeyAlias=vedansh-oracle", "-o", "UserKnownHostsFile=" + str(directory / "hosts"),
           "-o", "GlobalKnownHostsFile=/dev/null", "-o", "StrictHostKeyChecking=yes",
           "-o", "ClearAllForwardings=yes", "-o", "IdentitiesOnly=yes", "-o", "BatchMode=yes",
           "-o", "ConnectTimeout=10", "-o", "ServerAliveInterval=10", "-o", "ServerAliveCountMax=3", target]
    check_head(sha)
    stage = """set -eu
umask 077
test ! -e /etc/vedansh
test ! -e /usr/local/libexec/vedansh-control.py
release=$(mktemp -d /opt/vedansh-metrics/releases/app-XXXXXXXXXXXX)
mkdir "$release/backend"
tar --no-same-owner -xzf - -C "$release/backend"
echo "$release"
"""
    with artifact.open("rb") as stream:
        path = subprocess.check_output(ssh + [stage], stdin=stream, timeout=100, text=True).strip()
    require(re.fullmatch(r"/opt/vedansh-metrics/releases/app-[A-Za-z0-9]+", path), "Unexpected staging path")
    command = shlex.join(["timeout", "400", "bash", "-c",
                          Path(__file__).with_suffix(".sh").read_text(), "release-app", sha, path])
    # End of input, including a failed public probe, triggers host-side rollback.
    with subprocess.Popen(ssh + [command], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True) as proc:
        for expected, reply in [("READY", "activate"), ("VERIFY", "confirm")]:
            require(proc.stdout.readline().strip() == expected, "Release stopped before " + expected)
            if expected == "VERIFY":
                public_probe(sha)
            check_head(sha)
            proc.stdin.write(f"{reply} {sha}\n")
            proc.stdin.flush()
        require(proc.stdout.readline().strip() == "DONE" and proc.wait(timeout=15) == 0,
                "Release did not confirm success")


if __name__ == "__main__":
    main(Path(sys.argv[1]), Path(sys.argv[2]))
