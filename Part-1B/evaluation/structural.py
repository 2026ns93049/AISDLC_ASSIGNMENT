"""Independent checks for the CLI's JSON and exit-code contract."""

import json
import re
from typing import NoReturn


def _unique_pairs(pairs: list[tuple[str, object]]) -> dict[str, object]:
    result: dict[str, object] = {}
    for key, value in pairs:
        if key in result:
            raise ValueError("duplicate key")
        result[key] = value
    return result


def _reject_constant(value: str) -> NoReturn:
    raise ValueError("invalid JSON constant")


def check_response(stdout: bytes, exit_code: int | None) -> dict:
    try:
        response = json.loads(
            stdout.decode("utf-8"), object_pairs_hook=_unique_pairs, parse_constant=_reject_constant
        )
    except (UnicodeDecodeError, ValueError, RecursionError):
        return {"valid": False, "kind": "invalid", "response": None, "issues": ["invalid JSON"]}

    issues = []
    kind = "invalid"
    if not isinstance(response, dict):
        issues.append("response is not an object")
    elif set(response) == {"priority", "reason"}:
        kind = "success"
        priority, reason = response["priority"], response["reason"]
        if not isinstance(priority, str) or priority not in ("HIGH", "MEDIUM", "LOW"):
            issues.append("invalid priority")
        if not isinstance(reason, str) or not reason.strip() or not any(c.isalnum() for c in reason):
            issues.append("invalid reason")
        else:
            sentences = re.split(
                r"""[.!?]+["'”’)\]]*(?:\s+|(?=[A-Z]))|[。！？]+["'”’)\]]*""",
                reason.strip(),
            )
            if sum(bool(part.strip()) for part in sentences) > 2:
                issues.append("more than two sentences")
        if exit_code != 0:
            issues.append("success exit code is not 0")
    elif set(response) == {"error"}:
        kind = "error"
        error = response["error"]
        if not isinstance(error, dict) or set(error) != {"code", "message"}:
            issues.append("invalid error fields")
        else:
            code, message = error["code"], error["message"]
            if code not in ("INVALID_INPUT", "CLASSIFICATION_UNAVAILABLE"):
                issues.append("invalid error code")
            elif exit_code != (2 if code == "INVALID_INPUT" else 1):
                issues.append("incorrect error exit code")
            if not isinstance(message, str) or not message.strip():
                issues.append("invalid error message")
    else:
        issues.append("invalid response fields")

    return {"valid": not issues, "kind": kind, "response": response, "issues": issues}
