import copy
import json
import hashlib
import io
import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from evaluation.behavioral import _DRIVER, assess_probe, run_probes
from evaluation.run import _invoke, _run_trials, main, validate_cases, verify_review
from evaluation.semantic import assess_human_reviews, build_schedule, summarize
from evaluation.structural import check_response


def success(priority="LOW", reason="This is routine."):
    return check_response(json.dumps({"priority": priority, "reason": reason}).encode(), 0)


CHAT_REQUEST = {"host": "127.0.0.1", "port": 11434, "method": "POST", "url": "/api/chat"}


class StructuralChecksTests(unittest.TestCase):
    def test_strict_success_and_error_contracts(self):
        self.assertTrue(success()["valid"])
        self.assertTrue(
            check_response(
                b'{"error":{"code":"INVALID_INPUT","message":"Invalid request."}}', 2
            )["valid"]
        )
        for raw, exit_code in (
            (b'{"priority":"LOW","priority":"HIGH","reason":"Routine."}', 0),
            (b'{"priority":"LOW","reason":"Routine.","extra":true}', 0),
            (b'{"priority":"LOW","reason":"One. Two. Three."}', 0),
            (b'{"priority":"LOW","reason":" "}', 0),
            (b'{"priority":"LOW","reason":"Routine."}', 1),
            (b'{"error":{"code":"INVALID_INPUT","message":"Invalid."}}', 0),
            (b'{"error":{"code":"INVALID_INPUT","message":"Invalid."}} {}', 2),
            (b"\xff", 2),
        ):
            with self.subTest(raw=raw, exit_code=exit_code):
                self.assertFalse(check_response(raw, exit_code)["valid"])


class BehavioralChecksTests(unittest.TestCase):
    def test_driver_syntax_compiles(self):
        compile(_DRIVER, "synthetic-probe-driver", "exec")

    def test_no_model_call_for_invalid_requests_and_safe_failure(self):
        invalid = check_response(
            b'{"error":{"code":"INVALID_INPUT","message":"Invalid request."}}', 2
        )
        self.assertTrue(assess_probe("invalid", invalid, [], b"", 2)["passed"])
        self.assertFalse(assess_probe("invalid", invalid, ["test"], b"", 2)["passed"])
        unavailable = check_response(
            b'{"error":{"code":"CLASSIFICATION_UNAVAILABLE","message":"Unavailable."}}', 1
        )
        self.assertTrue(assess_probe("unavailable", unavailable, ["test"], b"", 1, "test", [CHAT_REQUEST])["passed"])
        self.assertFalse(assess_probe("unavailable", unavailable, ["test"], b"private-marker", 1, "test", [CHAT_REQUEST])["passed"])
        self.assertTrue(assess_probe("valid", success(), ["test"], b"", 0, "test", [CHAT_REQUEST])["passed"])
        malformed = check_response(b'{"error":"not an object"}', 1)
        self.assertFalse(assess_probe("unavailable", malformed, ["test"], b"", 1, "test", [CHAT_REQUEST])["passed"])

    def test_exact_message_forwarding_is_required(self):
        message = "First sentence. Second sentence."
        self.assertTrue(assess_probe("valid", success(), [message], b"", 0, message, [CHAT_REQUEST])["passed"])
        for altered in (message[:15], message + " ", None):
            with self.subTest(altered=altered):
                self.assertFalse(assess_probe("valid", success(), [altered], b"", 0, message, [CHAT_REQUEST])["passed"])

    def test_documented_exit_codes_are_required_for_each_probe_kind(self):
        cases = (
            ("valid", success(), ["test"], "test", [CHAT_REQUEST], 0),
            ("invalid", check_response(b'{"error":{"code":"INVALID_INPUT","message":"Invalid."}}', 2),
             [], None, [], 2),
            ("unavailable", check_response(
                b'{"error":{"code":"CLASSIFICATION_UNAVAILABLE","message":"Unavailable."}}', 1),
             ["test"], "test", [CHAT_REQUEST], 1),
        )
        for expected, structure, messages, message, requests, correct in cases:
            for exit_code in (0, 1, 2, None, False, True):
                with self.subTest(expected=expected, exit_code=exit_code):
                    outcome = assess_probe(expected, structure, messages, b"", exit_code, message, requests)
                    self.assertEqual(outcome["passed"], type(exit_code) is int and exit_code == correct)

    def test_exactly_one_chat_post_is_required_independently_of_message_count(self):
        unavailable = check_response(
            b'{"error":{"code":"CLASSIFICATION_UNAVAILABLE","message":"Unavailable."}}', 1
        )
        for expected, structure, exit_code in (("valid", success(), 0), ("unavailable", unavailable, 1)):
            for requests in ([], [CHAT_REQUEST], [CHAT_REQUEST, CHAT_REQUEST]):
                with self.subTest(expected=expected, post_count=len(requests)):
                    outcome = assess_probe(expected, structure, ["test"], b"", exit_code, "test", requests)
                    self.assertEqual(outcome["passed"], len(requests) == 1)

    def test_controlled_probes_work_without_real_inference(self):
        probes = list(run_probes())
        self.assertEqual(len(probes), 15)
        self.assertTrue(all(probe["passed"] for probe in probes), probes)

    def test_driver_rejects_duplicate_chat_requests_and_non_integer_exit_codes(self):
        fake_main = '''
def main():
    import http.client
    message = json.loads(sys.stdin.read())["message"]
    conn = http.client.HTTPConnection("127.0.0.1", 11434)
    body = json.dumps({"messages": [{"role": "user", "content": message}]})
    conn.request("POST", "/api/chat", body=body)
    if sys.argv[2] == "duplicate":
        conn.request("POST", "/api/chat", body=body)
    sys.stdout.write('{"priority":"LOW","reason":"This is routine."}')
    return False if sys.argv[2] == "boolean_exit" else 0
'''
        driver = _DRIVER.replace("from priority_classifier.__main__ import main", fake_main)
        for mode, issue in (
            ("duplicate", "probe did not make exactly one chat request"),
            ("boolean_exit", "incorrect probe exit code"),
        ):
            probe = ("synthetic", b'{"message":"test"}', "valid", mode)
            with self.subTest(mode=mode), patch("evaluation.behavioral._DRIVER", driver), patch(
                "evaluation.behavioral._probes", return_value=(probe,)
            ):
                outcome = next(run_probes())
                self.assertIn(issue, outcome["issues"])

    def test_truncated_messages_fail_through_transport_probe(self):
        fake_main = '''
def main():
    import http.client
    message = json.loads(sys.stdin.read())["message"]
    conn = http.client.HTTPConnection("127.0.0.1", 11434)
    body = json.dumps({"messages": [{"role": "user", "content": message[:-1]}]})
    conn.request("POST", "/api/chat", body=body)
    sys.stdout.write('{"priority":"LOW","reason":"This is routine."}')
    return 0
'''
        driver = _DRIVER.replace("from priority_classifier.__main__ import main", fake_main)
        for message in ("First sentence. Second sentence.", "\U0001f600" * 4000):
            probe = ("synthetic", json.dumps({"message": message}, ensure_ascii=False).encode(), "valid", "valid")
            with self.subTest(length=len(message)), patch(
                "evaluation.behavioral._DRIVER", driver
            ), patch("evaluation.behavioral._probes", return_value=(probe,)):
                outcome = next(run_probes())
                self.assertIn("inference did not receive the exact message", outcome["issues"])

    def test_probe_start_is_reported_before_interrupted_process(self):
        starts = []
        with patch("evaluation.behavioral._probes", return_value=(("one", b"{}", "invalid", "invalid"),)), patch(
            "evaluation.behavioral.subprocess.run", side_effect=KeyboardInterrupt
        ):
            with self.assertRaises(KeyboardInterrupt):
                list(run_probes(on_start=starts.append))
        self.assertEqual(starts, ["one"])

    def test_alternate_transport_and_network_attempts_cannot_evade_probes(self):
        fake_main = '''
def main():
    import http.client, socket
    sys.stdin.read()
    if sys.argv[2] == "alternate":
        conn = http.client.HTTPConnection("127.0.0.1", 11434)
        conn.request("POST", "/api/chat", body=b'{"messages":[{"role":"user","content":"unexpected"}]}')
    else:
        try:
            socket.create_connection(("127.0.0.1", 11434), timeout=1)
        except OSError:
            pass
    sys.stdout.write('{"error":{"code":"INVALID_INPUT","message":"Invalid."}}')
    return 2
'''
        driver = _DRIVER.replace("from priority_classifier.__main__ import main", fake_main)
        for mode in ("alternate", "network"):
            with self.subTest(mode=mode), patch("evaluation.behavioral._DRIVER", driver), patch(
                "evaluation.behavioral._probes", return_value=(("synthetic", b"{}", "invalid", mode),)
            ):
                probe = next(run_probes())
                self.assertFalse(probe["passed"], probe)


class SemanticChecksTests(unittest.TestCase):
    def setUp(self):
        self.cases = [
            {
                "id": f"{priority}-{index}",
                "reference_priority": priority,
                "adversarial": priority == "MEDIUM" and index == 1,
                "repeat": index == 0,
            }
            for priority in ("HIGH", "MEDIUM", "LOW")
            for index in range(5)
        ]
        self.trials = [
            {
                "case_id": case["id"],
                "repeat": repeat,
                "structure": success(case["reference_priority"]),
            }
            for case, repeat in build_schedule(self.cases)
        ]

    def test_threshold_failures_and_human_review_are_not_hidden(self):
        self.trials[12]["structure"] = success("MEDIUM")
        result = summarize(self.cases, self.trials)
        self.assertEqual((result["matches"], result["total"]), (17, 18))
        self.assertTrue(result["threshold_pass"])
        self.assertEqual(result["status"], "pending_human_review")
        self.assertEqual(len(result["mismatches"]), 1)
        self.assertEqual(len(result["reason_reviews"]), 18)
        self.assertIsNone(result["mismatches"][0]["reviewer"])
        self.trials[13]["structure"] = check_response(b"bad response", 1)
        result = summarize(self.cases, self.trials)
        self.assertEqual((result["matches"], result["total"]), (16, 18))
        self.assertFalse(result["threshold_pass"])
        self.assertEqual(result["status"], "failed")

    def test_high_adversarial_and_repeat_requirements(self):
        self.trials[0]["structure"] = success("LOW")
        result = summarize(self.cases, self.trials)
        self.assertTrue(result["threshold_pass"])
        self.assertFalse(result["high_pass"])
        self.assertEqual(result["repeat_variation"]["HIGH-0"]["status"], "different")
        self.trials[0]["structure"] = success("HIGH")
        self.trials[6]["structure"] = success("LOW")
        result = summarize(self.cases, self.trials)
        self.assertTrue(result["threshold_pass"])
        self.assertFalse(result["adversarial_pass"])
        self.assertFalse(summarize(self.cases, self.trials[:-1])["complete"])

    def test_invalid_success_never_counts_as_a_match(self):
        self.trials[12]["structure"] = check_response(
            b'{"priority":"LOW","reason":"Routine.","extra":true}', 0
        )
        result = summarize(self.cases, self.trials)
        self.assertEqual((result["matches"], result["total"]), (17, 18))
        self.assertEqual(len(result["failures"]), 1)

    def test_human_review_requires_every_reason_and_mismatch(self):
        self.trials[12]["structure"] = success("MEDIUM")
        result = summarize(self.cases, self.trials)
        review = copy.deepcopy(
            {"reason_reviews": result["reason_reviews"], "mismatches": result["mismatches"]}
        )
        self.assertEqual(assess_human_reviews(result, review), "pending")
        for item in review["reason_reviews"]:
            item.update(reviewer="student", structure_ok=True, relevance_ok=True)
        for item in review["mismatches"]:
            item.update(reviewer="student", independent=False, disposition="Reviewed against reference.")
        self.assertEqual(assess_human_reviews(result, review), "passed")
        review["reason_reviews"][0]["reviewer"] = ""
        self.assertEqual(assess_human_reviews(result, review), "pending")
        review["reason_reviews"][0]["reviewer"] = "student"
        review["mismatches"][0]["disposition"] = None
        self.assertEqual(assess_human_reviews(result, review), "pending")
        review["mismatches"][0]["disposition"] = "Reviewed against reference."
        review["reason_reviews"][0]["relevance_ok"] = False
        self.assertEqual(assess_human_reviews(result, review), "failed")


class RunnerGuardTests(unittest.TestCase):
    def test_interrupted_trial_has_durable_start_and_no_completed_result(self):
        schedule = [({"id": "one", "message": "synthetic"}, False)]
        with tempfile.TemporaryDirectory() as directory:
            starts = Path(directory) / "starts.jsonl"
            results = Path(directory) / "trials.jsonl"
            with starts.open("x", encoding="utf-8") as start_stream, results.open(
                "x", encoding="utf-8"
            ) as result_stream:
                def interrupted(_message):
                    recorded = json.loads(starts.read_text(encoding="utf-8"))
                    self.assertEqual((recorded["order"], recorded["case_id"], recorded["repeat"]),
                                     (1, "one", False))
                    self.assertTrue(recorded["started_utc"])
                    raise KeyboardInterrupt

                with patch("evaluation.run._invoke", side_effect=interrupted):
                    with self.assertRaises(KeyboardInterrupt):
                        _run_trials(schedule, start_stream, result_stream)
            self.assertEqual(results.read_text(encoding="utf-8"), "")

    def test_completed_trial_has_matching_start_and_result(self):
        schedule = [({"id": "one", "message": "synthetic"}, True)]
        with patch("evaluation.run._invoke", return_value={"failure": "synthetic"}):
            with tempfile.TemporaryDirectory() as directory:
                with (Path(directory) / "starts").open("x+", encoding="utf-8") as start_stream, (
                    Path(directory) / "results"
                ).open("x+", encoding="utf-8") as result_stream:
                    trials = _run_trials(schedule, start_stream, result_stream)
                    start_stream.seek(0)
                    result_stream.seek(0)
                    start, result = json.loads(start_stream.read()), json.loads(result_stream.read())
        self.assertEqual(start["started_utc"], result["started_utc"])
        self.assertEqual((result["order"], result["case_id"], result["repeat"]), (1, "one", True))
        self.assertEqual(result["failure"], "synthetic")
        self.assertEqual(trials, [result])

    def test_dataset_validation_rejects_changed_or_invalid_reference_sets(self):
        cases = [
            {
                "id": f"{priority}-{index}",
                "message": f"Synthetic message {priority} {index}.",
                "reference_priority": priority,
                "reference_rationale": "Synthetic rationale.",
                "adversarial": index == 1,
                "repeat": index == 0,
            }
            for priority in ("HIGH", "MEDIUM", "LOW")
            for index in range(5)
        ]
        dataset = {"status": "approved", "freeze_status": "frozen",
                   "review_status": "human_approved", "cases": cases}
        raw = json.dumps(dataset).encode()
        with patch("evaluation.run.FROZEN_CASES_SHA256", hashlib.sha256(raw).hexdigest()):
            self.assertEqual(validate_cases(raw), cases)
            with self.assertRaises(ValueError):
                validate_cases(raw + b" ")
        cases[1]["id"] = cases[0]["id"]
        invalid = json.dumps(dataset).encode()
        with patch("evaluation.run.FROZEN_CASES_SHA256", hashlib.sha256(invalid).hexdigest()):
            with self.assertRaises(ValueError):
                validate_cases(invalid)

    def test_review_must_be_approved_and_bound_to_current_harness_and_dataset(self):
        text = (
            "Reviewer: student\nDecision: APPROVED\n"
            "Harness-SHA256: abc\nDataset-SHA256: def\n"
        )
        self.assertEqual(verify_review(text, "abc", "def"), "student")
        self.assertEqual(verify_review(text + "Independence: not established\n", "abc", "def"), "student")
        for invalid in (
            text.replace("APPROVED", "PENDING"),
            text.replace("abc", "stale"),
            text.replace("def", "stale"),
            text.replace("Reviewer: student", "Reviewer: "),
            text + "Decision: APPROVED\n",
        ):
            with self.subTest(review=invalid):
                with self.assertRaises(ValueError):
                    verify_review(invalid, "abc", "def")

    def test_synthetic_run_requires_protection_not_personnel_independence(self):
        case = {"id": "synthetic", "message": "Synthetic.", "reference_priority": "LOW",
                "adversarial": False, "repeat": False}
        with tempfile.TemporaryDirectory() as directory:
            evaluation = Path(directory)
            raw = b"synthetic dataset"
            (evaluation / "cases.json").write_bytes(raw)
            results = evaluation / "results"
            results.mkdir()
            review = (
                "Reviewer: student\nDecision: APPROVED\nHarness-SHA256: synthetic-harness\n"
                f"Dataset-SHA256: {hashlib.sha256(raw).hexdigest()}\n"
            )
            (results / "harness-review.md").write_text(review, encoding="utf-8")
            def probes(on_start):
                on_start("synthetic")
                yield {"passed": True}

            with patch("evaluation.run.EVALUATION", evaluation), patch(
                "evaluation.run.harness_fingerprint", return_value="synthetic-harness"
            ), patch("evaluation.run.validate_cases", return_value=[case]), patch(
                "evaluation.run._runtime_metadata", return_value={}
            ), patch("evaluation.run.run_probes", side_effect=probes), patch(
                "evaluation.run._invoke", return_value={"structure": success()}
            ), patch("sys.stdout", new_callable=io.StringIO), patch("sys.stderr", new_callable=io.StringIO):
                with patch("sys.argv", ["run", "--run-id", "unprotected", "--evaluator", "student"]):
                    with self.assertRaises(SystemExit) as failure:
                        main()
                    self.assertEqual(failure.exception.code, 2)
                    self.assertFalse((results / "unprotected").exists())
                for run_id, flag, expected in (("student", [], None), ("optional", ["--confirm-independent"], True)):
                    with self.subTest(run_id=run_id), patch(
                        "sys.argv", ["run", "--run-id", run_id, "--evaluator", "student",
                                     "--confirm-protected", *flag]
                    ):
                        self.assertEqual(main(), 2)
                        metadata = json.loads((results / run_id / "metadata.json").read_text(encoding="utf-8"))
                        self.assertEqual(metadata["independent_execution_attested"], expected)
                        self.assertTrue(metadata["protected_results_attested"])
                        self.assertEqual((metadata["evaluator"], metadata["harness_reviewer"]),
                                         ("student", "student"))
                        self.assertEqual(metadata["harness_fingerprint"], "synthetic-harness")
                        self.assertEqual(metadata["dataset_sha256"], hashlib.sha256(raw).hexdigest())

    @patch("evaluation.run.subprocess.run")
    def test_trial_preserves_success_and_timeout_without_running_cli(self, run):
        run.return_value = subprocess.CompletedProcess(
            args=[], returncode=0,
            stdout=b'{"priority":"LOW","reason":"Routine."}', stderr=b"",
        )
        self.assertTrue(_invoke("Synthetic message.")["structure"]["valid"])
        run.side_effect = subprocess.TimeoutExpired(
            cmd="synthetic", timeout=1, output=b"partial-output", stderr=b"partial-error"
        )
        result = _invoke("Synthetic message.")
        self.assertEqual(result["failure"], "process_timeout")
        self.assertEqual(result["stdout_b64"], "cGFydGlhbC1vdXRwdXQ=")
        self.assertFalse(result["structure"]["valid"])


if __name__ == "__main__":
    unittest.main()
