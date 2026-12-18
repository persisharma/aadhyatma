#!/usr/bin/python3 -I
"""Install root-owned as the restricted SSH user's only forced command."""

import os
import re
import socket
import sys


def serve(command):
    match = re.fullmatch(r"(status|activate) ([0-9a-f]{40})", command)
    if not match:
        return 1
    action, sha = match.groups()
    with socket.socket(socket.AF_UNIX) as control:
        control.settimeout(930)
        control.connect("/run/vedansh/control.sock")
        control.sendall((command + "\n").encode())
        with control.makefile("r", encoding="ascii") as reader:
            if action == "activate":
                for prompt, pattern in (("CONFIRM", sha), ("ACK", "[a-f0-9]{32}")):
                    line = reader.readline(128)
                    if not re.fullmatch(prompt + " " + pattern + "\n", line):
                        return 1
                    print(line, end="", flush=True)
                    reply = sys.stdin.readline(128)
                    if reply != line.lower():
                        return 1
                    control.sendall(reply.encode())
            result = ("READY" if action == "status" else "DONE") + " " + sha
            if reader.readline(128) != result + "\n":
                return 1
            print(result, flush=True)
            return 0


if __name__ == "__main__":
    sys.exit(serve(os.environ.get("SSH_ORIGINAL_COMMAND", "")))
