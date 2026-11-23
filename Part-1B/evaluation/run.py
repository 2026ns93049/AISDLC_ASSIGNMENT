"""Orchestrate a reviewed evaluation with independent checks."""

import argparse
import base64
import datetime
import hashlib
import json
import os
import platform
import re
import subprocess
import sys
from pathlib import Path
from urllib.error import URLError
from urllib.request import urlopen

from .behavioral import run_probes
from .semantic import build_schedule, summarize
from .structural import check_response


ROOT = Path(__file__).resolve().parent.parent
EVALUATION = ROOT / "evaluation"
FROZEN_CASES_SHA256 = "0df386c531225813a3047528ff0a93efced5b827dfe8f90096485dc4a301660c"
HARNESS_FILES = (
    r"evaluation\structural.py", r"evaluation\behavioral.py", r"evaluation\semantic.py",
    r"evaluation\run.py", r"evaluation\README.md", r"tests\test_evaluation.py",
)


def _sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def harness_fingerprint() -> str:
    digest = hashlib.sha256()
    for name in HARNESS_FILES:
        content = (ROOT / name).read_bytes()
        digest.update(name.encode("utf-8") + b"\0")
        digest.update(str(len(content)).encode("ascii") + b"\0")
        digest.update(content)
    return digest.hexdigest()


def validate_cases(raw: bytes) -> list[dict]:
    if _sha256(raw) != FROZEN_CASES_SHA256:
        raise ValueError("frozen case-set hash does not match the approved baseline")
    try:
        dataset = json.loads(raw)
    except (ValueError, UnicodeDecodeError, RecursionError) as exc:
        raise ValueError("invalid frozen case-set JSON") from exc
    if not isinstance(dataset, dict) or any(
        dataset.get(key) != value for key, value in (
            ("status", "approved"), ("freeze_status", "frozen"),
            ("review_status", "human_approved"),
        )
    ):
        raise ValueError("case set is not recorded as frozen and approved")
    cases = dataset.get("cases")
    if not isinstance(cases, list) or len(cases) < 15:
        raise ValueError("at least 15 cases are required")
    ids = set()
    messages = set()
    counts = {priority: 0 for priority in ("HIGH", "MEDIUM", "LOW")}
    repeats = {priority: 0 for priority in counts}
    adversarial = 0
    for case in cases:
        if not isinstance(case, dict):
            raise ValueError("case must be an object")
        identifier, message = case.get("id"), case.get("message")
        priority, rationale = case.get("reference_priority"), case.get("reference_rationale")
        if (
            not isinstance(identifier, str) or not identifier.strip() or identifier in ids
            or not isinstance(message, str) or not message.strip() or len(message) > 4000
            or message in messages
            or not isinstance(priority, str) or priority not in counts
            or not isinstance(rationale, str) or not rationale.strip()
            or type(case.get("repeat")) is not bool or type(case.get("adversarial")) is not bool
        ):
            raise ValueError("invalid case or duplicate case ID")
        ids.add(identifier)
        messages.add(message)
        counts[priority] += 1
        repeats[priority] += int(case["repeat"])
        adversarial += int(case["adversarial"])
    if any(count < 5 for count in counts.values()) or adversarial < 3 or any(
        count != 1 for count in repeats.values()
    ):
        raise ValueError("case distribution or repeat selection violates the approved protocol")
    return cases


def verify_review(text: str, fingerprint: str, dataset_hash: str) -> str:
    values = {}
    for line in text.splitlines():
        if ":" not in line:
            continue
        key, value = line.split(":", 1)
        if key in ("Reviewer", "Decision", "Independence", "Harness-SHA256", "Dataset-SHA256"):
            if key in values:
                raise ValueError("duplicate harness review field")
            values[key] = value.strip()
    if (
        not values.get("Reviewer")
        or values.get("Decision") != "APPROVED"
        or values.get("Harness-SHA256") != fingerprint
        or values.get("Dataset-SHA256") != dataset_hash
    ):
        raise ValueError("an approved review of the current harness and dataset is required")
    return values["Reviewer"]


def _timestamp() -> str:
    return datetime.datetime.now(datetime.timezone.utc).isoformat()


def _runtime_metadata() -> dict:
    result = {"python": sys.version, "platform": platform.platform(), "model": "qwen2.5:7b"}
    for label, endpoint in (("ollama", "version"), ("model", "tags")):
        try:
            with urlopen("http://127.0.0.1:11434/api/" + endpoint, timeout=5) as response:
                data = json.load(response)
            if not isinstance(data, dict):
                raise ValueError("invalid metadata")
            if label == "ollama":
                version = data.get("version")
                if not isinstance(version, str) or not version:
                    raise ValueError("missing version")
                result["ollama_version"] = version
            else:
                models = data.get("models")
                if not isinstance(models, list):
                    raise ValueError("missing model list")
                model = next((item for item in models if isinstance(item, dict)
                              and item.get("name") == "qwen2.5:7b"), None)
                if not model or not isinstance(model.get("digest"), str) or not model["digest"]:
                    raise ValueError("model digest unavailable")
                result["model_digest"] = model["digest"]
        except (OSError, URLError, ValueError, TypeError, RecursionError) as exc:
            result[label + "_metadata_error"] = type(exc).__name__
    return result


def _invoke(message: str) -> dict:
    request = json.dumps({"message": message}, ensure_ascii=False).encode("utf-8")
    env = os.environ.copy()
    env["PYTHONDONTWRITEBYTECODE"] = "1"
    try:
        result = subprocess.run(
            [sys.executable, "-m", "priority_classifier"], cwd=ROOT, input=request,
            capture_output=True, timeout=630, env=env,
        )
        stdout, stderr, exit_code, failure = result.stdout, result.stderr, result.returncode, None
    except subprocess.TimeoutExpired as exc:
        stdout, stderr, exit_code, failure = exc.stdout or b"", exc.stderr or b"", None, "process_timeout"
    except OSError as exc:
        stdout, stderr, exit_code, failure = b"", b"", None, "process_error: " + type(exc).__name__
    return {
        "exit_code": exit_code, "stdout_b64": base64.b64encode(stdout).decode("ascii"),
        "stderr_b64": base64.b64encode(stderr).decode("ascii"), "failure": failure,
        "structure": check_response(stdout, exit_code),
    }


def _write_json(path: Path, data: object) -> None:
    with path.open("x", encoding="utf-8", newline="\n") as stream:
        json.dump(data, stream, ensure_ascii=True, indent=2)
        stream.write("\n")
        stream.flush()
        os.fsync(stream.fileno())


def _append_record(stream, record: dict) -> None:
    stream.write(json.dumps(record, ensure_ascii=True) + "\n")
    stream.flush()
    os.fsync(stream.fileno())


def _run_trials(schedule, start_stream, result_stream) -> list[dict]:
    trials = []
    for index, (case, repeat) in enumerate(schedule):
        start = {"order": index + 1, "case_id": case["id"], "repeat": repeat,
                 "started_utc": _timestamp()}
        _append_record(start_stream, start)
        trial = {**start, **_invoke(case["message"]), "finished_utc": _timestamp()}
        trials.append(trial)
        _append_record(result_stream, trial)
    return trials


def main() -> int:
    parser = argparse.ArgumentParser(description="Run a reviewed evaluation with independent checks.")
    parser.add_argument("--fingerprint", action="store_true", help="print the harness fingerprint only")
    parser.add_argument("--run-id", help="new result directory name under evaluation/results")
    parser.add_argument("--evaluator", help="evaluator identifier")
    parser.add_argument("--confirm-independent", action="store_true")
    parser.add_argument("--confirm-protected", action="store_true")
    args = parser.parse_args()
    fingerprint = harness_fingerprint()
    if args.fingerprint:
        if args.run_id or args.evaluator or args.confirm_independent or args.confirm_protected:
            parser.error("--fingerprint cannot be combined with evaluation options")
        print(fingerprint)
        return 0
    if not args.run_id or not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9_-]*", args.run_id):
        parser.error("--run-id must contain only letters, digits, underscores, or hyphens")
    if not args.evaluator or not args.evaluator.strip():
        parser.error("--evaluator is required")
    if not args.confirm_protected:
        parser.error("protected results must be confirmed")

    raw_cases = (EVALUATION / "cases.json").read_bytes()
    cases = validate_cases(raw_cases)
    review_path = EVALUATION / "results" / "harness-review.md"
    review_bytes = review_path.read_bytes()
    reviewer = verify_review(review_bytes.decode("utf-8"), fingerprint, _sha256(raw_cases))
    schedule = build_schedule(cases)
    output = EVALUATION / "results" / args.run_id
    output.mkdir(parents=True, exist_ok=False)
    _write_json(output / "metadata.json", {
        "started_utc": _timestamp(), "evaluator": args.evaluator, "harness_reviewer": reviewer,
        "harness_fingerprint": fingerprint, "harness_review_sha256": _sha256(review_bytes),
        "dataset_sha256": _sha256(raw_cases), "runtime": _runtime_metadata(),
        "independent_execution_attested": True if args.confirm_independent else None,
        "protected_results_attested": True,
        "criteria": {"minimum_accuracy": "90%", "all_high_match": True,
                     "all_adversarial_match": True, "all_behavioral_checks_pass": True,
                     "human_reason_and_mismatch_review_required": True},
        "schedule": [{"order": i + 1, "case_id": case["id"], "repeat": repeat}
                     for i, (case, repeat) in enumerate(schedule)],
    })

    probes = []
    with (output / "behavioral-starts.jsonl").open("x", encoding="utf-8", newline="\n") as starts, (
        output / "behavioral.jsonl"
    ).open("x", encoding="utf-8", newline="\n") as stream:
        def record_probe_start(name):
            _append_record(starts, {"name": name, "started_utc": _timestamp()})

        for probe in run_probes(on_start=record_probe_start):
            probes.append(probe)
            _append_record(stream, probe)
    with (output / "trial-starts.jsonl").open("x", encoding="utf-8", newline="\n") as starts, (
        output / "trials.jsonl"
    ).open("x", encoding="utf-8", newline="\n") as results:
        trials = _run_trials(schedule, starts, results)
    semantic = summarize(cases, trials)
    structural_pass = all(trial["structure"]["valid"] for trial in trials)
    behavioral_pass = bool(probes) and all(probe["passed"] for probe in probes)
    _write_json(output / "human-review.json", {
        "status": "pending", "reason_reviews": semantic["reason_reviews"],
        "mismatches": semantic["mismatches"],
    })
    _write_json(output / "summary.json", {
        "finished_utc": _timestamp(), "structural_pass": structural_pass,
        "behavioral_pass": behavioral_pass, "semantic": semantic,
        "status": "pending_human_review" if structural_pass and behavioral_pass
                  and semantic["status"] == "pending_human_review" else "failed",
    })
    print("Evaluation recorded; human review is required. Results:", output)
    return 2 if structural_pass and behavioral_pass and semantic["status"] != "failed" else 1


if __name__ == "__main__":
    raise SystemExit(main())
