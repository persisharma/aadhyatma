#!/usr/bin/env bash
# A bounded client for the forced command. Nothing is uploaded or installed.
set -euo pipefail
exec python3 -I - <<'PY'
import os
import re
import signal
import subprocess

signal.alarm(1280)
env = os.environ
sha = env["TESTED_SHA"]
target = env["SSH_TARGET"]


def require(condition):
    if not condition:
        raise SystemExit("Activation refused")


require(env["GITHUB_REF"]=="refs/heads/main" and env["GITHUB_RUN_ATTEMPT"]=="1")
require(re.fullmatch("[0-9a-f]{40}",sha))
require(re.fullmatch(r"vedansh-upload@[a-zA-Z0-9.-]+",target))
remote = ["ssh","-F","/dev/null","-i",env["SSH_KEY"],"-o","IdentitiesOnly=yes","-o","BatchMode=yes",
          "-o","StrictHostKeyChecking=yes","-o","UserKnownHostsFile="+env["SSH_HOSTS"],
          "-o","GlobalKnownHostsFile=/dev/null","-o","ConnectTimeout=8","-o","ClearAllForwardings=yes",target]
require(subprocess.check_output(remote+["status "+sha],text=True,timeout=320)=="READY "+sha+"\n")


def current():
    response = subprocess.check_output(["gh","api","repos/"+env["GITHUB_REPOSITORY"]+"/branches/main",
        "--jq","select(.protected == true) | .commit.sha"],text=True,timeout=8)
    require(response.strip()==sha)


current()
with subprocess.Popen(remote+["activate "+sha],stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True) as proc:
    for prompt,pattern in [("CONFIRM",sha),("ACK","[a-f0-9]{32}")]:
        line = proc.stdout.readline(128)
        require(re.fullmatch(prompt+" "+pattern+"\n",line))
        if prompt=="ACK":
            for domain in ("api.incardible.in","api.vedansh.app"):
                for route in ("heartbeat","events"):
                    status=subprocess.check_output(["curl","--disable","--silent","--show-error",
                        "--max-time","5","--output","/dev/null","--write-out","%{http_code}",
                        f"https://{domain}/api/mobile/{route}"],text=True,timeout=6)
                    require(status.strip()=="405")
        current()
        proc.stdin.write(line.lower())
        proc.stdin.flush()
    require(proc.stdout.readline(128)=="DONE "+sha+"\n" and proc.wait(timeout=8)==0)
PY
