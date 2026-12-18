"""Exercise the built service on loopback with synthetic credentials and no database."""

import os
from pathlib import Path
import socket
import subprocess
import time

import activation as control


def check():
    with socket.socket() as reserved:
        reserved.bind(("127.0.0.1", 0))
        port = str(reserved.getsockname()[1])
    host = "127.0.0.1:" + port
    control.HOSTS = (host,)
    url = "postgresql://fixture@127.0.0.1:1/no_access"
    service = subprocess.Popen(
        ["node", "node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", port],
        cwd=Path(__file__).resolve().parents[2],
        env={
            "PATH": os.environ["PATH"],
            "NODE_ENV": "production",
            "NEXT_TELEMETRY_DISABLED": "1",
            "DEVICE_REGISTRATION_API_KEY": "fixture",
            "DATABASE_URL": url,
            "DIRECT_URL": url,
        },
    )
    try:
        for _ in range(60):
            if service.poll() is not None:
                raise RuntimeError("service failed to start")
            try:
                control.ingress("fixture", hosts=(host,))
                return
            except ConnectionRefusedError:
                time.sleep(0.1)
        raise RuntimeError("local probe timeout")
    finally:
        service.terminate()
        try:
            service.wait(timeout=4)
        except subprocess.TimeoutExpired:
            service.kill()
            service.wait()


if __name__ == "__main__":
    check()
