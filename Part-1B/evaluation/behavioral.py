"""Property probes using a separate process and controlled inference."""

import base64
import json
import os
import subprocess
import sys
from pathlib import Path

from .structural import check_response


_DRIVER = r"""
import base64, http.client, io, json, sys
from unittest.mock import patch

request = base64.b64decode(sys.argv[1])
mode = sys.argv[2]
messages, requests, blocked = [], [], []
pending = {}

def guard(event, args):
    if event in ("socket.connect", "socket.getaddrinfo", "socket.gethostbyname",
                 "socket.sendto", "subprocess.Popen", "os.system", "os.spawn"):
        blocked.append(event)
        raise OSError("network or subprocess operation blocked by behavioral probe")

sys.addaudithook(guard)
from priority_classifier.__main__ import main

def request_stub(connection, method, url, body=None, headers=None, **kwargs):
    requests.append({"host": connection.host, "port": connection.port, "method": method, "url": url})
    pending[id(connection)] = (method, url)
    if method == "POST" and url == "/api/chat":
        try:
            data = json.loads(body)
            users = [item["content"] for item in data["messages"] if item.get("role") == "user"]
            messages.append(users[0] if len(users) == 1 and isinstance(users[0], str) else None)
        except (ValueError, TypeError, KeyError, AttributeError):
            messages.append(None)

class Response:
    def __init__(self, status, data):
        self.status = status
        self.data = json.dumps(data).encode("utf-8")
    def read(self):
        return self.data

def response_stub(connection):
    method, url = pending[id(connection)]
    if (method, url) == ("GET", "/api/version"):
        return Response(200, {"version": "0.40.16"})
    if (method, url) != ("POST", "/api/chat") or mode == "unavailable":
        return Response(503, {})
    if mode == "timeout":
        raise TimeoutError("private-marker")
    content = '{"priority":"LOW","reason":"This is routine."}'
    if mode == "malformed":
        content = "private-marker"
    elif mode == "invalid_output":
        content = '{"priority":"WRONG","reason":"private-marker"}'
    return Response(200, {"done": True, "done_reason": "stop", "message": {"content": content}})

output = io.BytesIO()
output_stream = io.TextIOWrapper(output, encoding="utf-8", write_through=True)
stderr = io.StringIO()
with (patch("sys.stdin", io.TextIOWrapper(io.BytesIO(request), encoding="utf-8")),
      patch("sys.stdout", output_stream),
      patch("sys.stderr", stderr),
      patch.object(http.client.HTTPConnection, "request", request_stub),
      patch.object(http.client.HTTPConnection, "getresponse", response_stub)):
    exit_code = main()
print(json.dumps({"exit_code": exit_code, "messages": messages, "requests": requests,
                  "blocked": blocked,
                  "stdout_b64": base64.b64encode(output.getvalue()).decode("ascii"),
                  "stderr_b64": base64.b64encode(stderr.getvalue().encode("utf-8")).decode("ascii")}))
"""


def assess_probe(expected: str, structure: dict, messages: list, stderr: bytes,
                 exit_code: int | None, expected_message: str | None = None, requests: tuple | list = (),
                 blocked: tuple | list = ()) -> dict:
    issues = []
    response = structure["response"]
    error = response.get("error") if isinstance(response, dict) else None
    code = error.get("code") if isinstance(error, dict) else None
    if not structure["valid"]:
        issues.append("invalid response contract")
    if expected == "valid":
        if len(messages) != 1 or structure["kind"] != "success":
            issues.append("valid message was not classified exactly once")
    elif expected == "invalid":
        if messages or requests:
            issues.append("invalid request invoked inference")
        if structure["kind"] != "error" or code != "INVALID_INPUT":
            issues.append("invalid request did not return INVALID_INPUT")
    elif expected == "unavailable":
        if len(messages) != 1:
            issues.append("model failure probe did not invoke inference once")
        if structure["kind"] != "error" or code != "CLASSIFICATION_UNAVAILABLE":
            issues.append("model failure did not return CLASSIFICATION_UNAVAILABLE")
    else:
        raise ValueError("unknown probe expectation")
    expected_exit_code = {"valid": 0, "invalid": 2, "unavailable": 1}[expected]
    if type(exit_code) is not int or exit_code != expected_exit_code:
        issues.append("incorrect probe exit code")
    if expected in ("valid", "unavailable") and sum(
        1 for item in requests
        if isinstance(item, dict) and item.get("method") == "POST" and item.get("url") == "/api/chat"
    ) != 1:
        issues.append("probe did not make exactly one chat request")
    if expected in ("valid", "unavailable") and messages != [expected_message]:
        issues.append("inference did not receive the exact message")
    if any(
        not isinstance(item, dict)
        or item.get("host") != "127.0.0.1" or item.get("port") != 11434
        or (item.get("method"), item.get("url")) not in (
            ("GET", "/api/version"), ("POST", "/api/chat")
        )
        for item in requests
    ):
        issues.append("unexpected transport request")
    if blocked:
        issues.append("probe blocked an external network or subprocess operation")
    if b"private-marker" in stderr or "private-marker" in json.dumps(structure["response"]):
        issues.append("private marker was disclosed")
    return {"passed": not issues, "issues": issues}


def _probes():
    return (
        ("multi_sentence", b'{"message":"First sentence. Second sentence."}', "valid", "valid"),
        ("boundary_4000", json.dumps({"message": "\U0001f600" * 4000}, ensure_ascii=False).encode(), "valid", "valid"),
        ("empty", b'{"message":""}', "invalid", "invalid"),
        ("unicode_whitespace", b'{"message":"\\u2000\\u3000"}', "invalid", "invalid"),
        ("missing", b"{}", "invalid", "invalid"),
        ("non_text", b'{"message":["first","second"]}', "invalid", "invalid"),
        ("oversized", json.dumps({"message": "\U0001f600" * 4001}, ensure_ascii=False).encode(), "invalid", "invalid"),
        ("extra_field", b'{"message":"first","other":"second"}', "invalid", "invalid"),
        ("duplicate_key", b'{"message":"first","message":"second"}', "invalid", "invalid"),
        ("multiple_documents", b'{"message":"first"} {"message":"second"}', "invalid", "invalid"),
        ("malformed_request", b'{"message":', "invalid", "invalid"),
        ("model_failure", b'{"message":"Test message."}', "unavailable", "unavailable"),
        ("model_timeout", b'{"message":"Test message."}', "unavailable", "timeout"),
        ("malformed_output", b'{"message":"Test message."}', "unavailable", "malformed"),
        ("invalid_output", b'{"message":"Test message."}', "unavailable", "invalid_output"),
    )


def run_probes(on_start=None):
    environment = os.environ.copy()
    environment["PYTHONDONTWRITEBYTECODE"] = "1"
    for name, request, expected, mode in _probes():
        if on_start is not None:
            on_start(name)
        try:
            result = subprocess.run(
                [sys.executable, "-c", _DRIVER, base64.b64encode(request).decode("ascii"), mode],
                capture_output=True,
                timeout=15,
                env=environment,
                cwd=Path(__file__).resolve().parent.parent,
            )
        except subprocess.TimeoutExpired as exc:
            yield {
                "name": name, "passed": False, "issues": ["probe timed out"],
                "driver_stdout_b64": base64.b64encode(exc.stdout or b"").decode("ascii"),
                "driver_stderr_b64": base64.b64encode(exc.stderr or b"").decode("ascii"),
            }
            continue
        except OSError as exc:
            yield {"name": name, "passed": False, "issues": ["probe process failed: " + type(exc).__name__]}
            continue
        try:
            if result.returncode != 0:
                raise ValueError("probe process failed")
            observed = json.loads(result.stdout)
            stdout = base64.b64decode(observed["stdout_b64"], validate=True)
            stderr = base64.b64decode(observed["stderr_b64"], validate=True)
            messages, requests, blocked = observed["messages"], observed["requests"], observed["blocked"]
            if (
                not isinstance(messages, list) or not isinstance(requests, list)
                or not isinstance(blocked, list) or result.stderr
            ):
                raise ValueError("invalid probe observations or driver stderr")
            expected_message = json.loads(request)["message"] if expected != "invalid" else None
            structure = check_response(stdout, observed["exit_code"])
            assessment = assess_probe(
                expected, structure, messages, stderr, observed["exit_code"],
                expected_message, requests, blocked,
            )
        except (ValueError, KeyError, TypeError, RecursionError):
            yield {
                "name": name, "passed": False, "issues": ["probe driver returned invalid data"],
                "driver_exit_code": result.returncode,
                "driver_stdout_b64": base64.b64encode(result.stdout).decode("ascii"),
                "driver_stderr_b64": base64.b64encode(result.stderr).decode("ascii"),
            }
            continue
        yield {
            "name": name, "expected": expected, "model_calls": len(messages),
            "forwarded_messages": messages, "transport_requests": requests,
            "blocked_operations": blocked,
            "exit_code": observed["exit_code"], "stdout_b64": observed["stdout_b64"],
            "stderr_b64": observed["stderr_b64"], "structure": structure, **assessment,
        }
