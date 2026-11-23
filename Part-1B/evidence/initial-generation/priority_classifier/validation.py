import json
import re
from typing import Literal, NoReturn

ErrorCode = Literal["INVALID_INPUT", "CLASSIFICATION_UNAVAILABLE"]

_ERROR_MESSAGES: dict[ErrorCode, str] = {
    "INVALID_INPUT": "Provide one valid text message.",
    "CLASSIFICATION_UNAVAILABLE": "Classification is unavailable.",
}


def make_error(code: ErrorCode) -> dict[str, dict[str, str]]:
    return {"error": {"code": code, "message": _ERROR_MESSAGES[code]}}


class InvalidClassification(ValueError):
    pass


class InvalidRequest(ValueError):
    pass


def _unique_pairs(pairs: list[tuple[str, object]]) -> dict[str, object]:
    result: dict[str, object] = {}
    for key, value in pairs:
        if key in result:
            raise ValueError("Duplicate JSON field")
        result[key] = value
    return result


def _reject_json_constant(value: str) -> NoReturn:
    raise ValueError("Invalid JSON constant")


_UNICODE_WHITE_SPACE = re.compile(
    r"[\u0009-\u000d\u0020\u0085\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000]*"
)


def validate_request(raw: str) -> str:
    try:
        request = json.loads(
            raw, object_pairs_hook=_unique_pairs, parse_constant=_reject_json_constant
        )
    except (ValueError, RecursionError) as exc:
        raise InvalidRequest("Invalid request JSON") from exc

    if not isinstance(request, dict) or set(request) != {"message"}:
        raise InvalidRequest("Invalid request fields")
    message = request["message"]
    if (
        not isinstance(message, str)
        or len(message) > 4000
        or _UNICODE_WHITE_SPACE.fullmatch(message)
    ):
        raise InvalidRequest("Invalid message")
    return message


def validate_classification(raw: str) -> dict[str, str]:
    try:
        result = json.loads(raw, object_pairs_hook=_unique_pairs)
    except (ValueError, RecursionError) as exc:
        raise InvalidClassification("Invalid classification JSON") from exc

    if not isinstance(result, dict) or set(result) != {"priority", "reason"}:
        raise InvalidClassification("Invalid classification fields")
    priority = result["priority"]
    reason = result["reason"]
    if not isinstance(priority, str) or priority not in ("HIGH", "MEDIUM", "LOW"):
        raise InvalidClassification("Invalid priority")
    if not isinstance(reason, str) or not reason.strip():
        raise InvalidClassification("Invalid reason")
    if not any(character.isalnum() for character in reason):
        raise InvalidClassification("Invalid reason")
    sentences = re.split(r"""[.!?]["'”’)\]]*(?:\s+|(?=[A-Z]))|[。！？]["'”’)\]]*\s*""", reason.strip())
    if sum(bool(sentence.strip()) for sentence in sentences) > 2:
        raise InvalidClassification("Invalid reason length")
    return {"priority": priority, "reason": reason}
