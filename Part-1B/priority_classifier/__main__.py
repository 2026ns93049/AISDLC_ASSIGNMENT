"""One-request JSON command-line interface."""

import json
import sys

from .inference import ClassificationUnavailable, classify
from .validation import (
    InvalidClassification,
    InvalidRequest,
    make_error,
    validate_classification,
    validate_request,
)


def main() -> int:
    try:
        request = sys.stdin.buffer.read().decode("utf-8")
        message = validate_request(request)
    except (UnicodeDecodeError, InvalidRequest):
        response = make_error("INVALID_INPUT")
        exit_code = 2
    else:
        try:
            response = validate_classification(classify(message))
            exit_code = 0
        except (ClassificationUnavailable, InvalidClassification):
            response = make_error("CLASSIFICATION_UNAVAILABLE")
            exit_code = 1

    sys.stdout.buffer.write((json.dumps(response) + "\n").encode("utf-8"))
    return exit_code


if __name__ == "__main__":
    raise SystemExit(main())
