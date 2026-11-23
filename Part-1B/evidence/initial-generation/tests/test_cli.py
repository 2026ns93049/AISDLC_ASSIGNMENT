import io
import json
import unittest
from unittest.mock import patch

from priority_classifier.__main__ import main
from priority_classifier.inference import ClassificationUnavailable, classify


class CliClassificationTests(unittest.TestCase):
    def invoke(self, request, model_result):
        input_stream = io.TextIOWrapper(io.BytesIO(request), encoding="utf-8")
        output_bytes = io.BytesIO()
        output_stream = io.TextIOWrapper(output_bytes, encoding="utf-8", write_through=True)
        with (
            patch("sys.stdin", input_stream),
            patch("sys.stdout", output_stream),
            patch("priority_classifier.__main__.classify", side_effect=model_result) as classify,
        ):
            exit_code = main()
            return exit_code, json.loads(output_bytes.getvalue()), classify

    def test_valid_message_returns_validated_classification(self):
        model_result = ['{"priority":"MEDIUM","reason":"The issue needs attention."}']
        exit_code, response, classify = self.invoke(b'{"message":"Please review this."}', model_result)
        self.assertEqual(exit_code, 0)
        self.assertEqual(response, {"priority": "MEDIUM", "reason": "The issue needs attention."})
        classify.assert_called_once_with("Please review this.")

    def test_valid_boundary_and_multi_sentence_messages_reach_model_unchanged(self):
        messages = ("First sentence. Second sentence.", "\U0001f600" * 4000, "\x1c")
        for message in messages:
            with self.subTest(length=len(message)):
                request = json.dumps({"message": message}).encode("utf-8")
                exit_code, response, classify = self.invoke(
                    request, ['{"priority":"LOW","reason":"This is routine."}']
                )
                self.assertEqual(exit_code, 0)
                self.assertEqual(response["priority"], "LOW")
                classify.assert_called_once_with(message)

    def test_invalid_requests_return_safe_error_without_model_call(self):
        requests = (
            b"",
            b"\xff",
            b"{",
            b'{"message":"first"} {"message":"second"}',
            b'["first","second"]',
            b'"just a string"',
            b"{}",
            b'{"message":null}',
            b'{"message":true}',
            b'{"message":["first","second"]}',
            b'{"message":"sensitive-marker","extra":"second"}',
            b'{"message":"first","message":"second"}',
            b'{"message":"first","\\u006dessage":"second"}',
            b'{"message":"\\u2000\\u3000"}',
            json.dumps({"message": "\U0001f600" * 4001}).encode("utf-8"),
        )
        for request in requests:
            with self.subTest(request=request[:80]):
                exit_code, response, classify = self.invoke(request, [])
                self.assertEqual(exit_code, 2)
                self.assertEqual(set(response), {"error"})
                self.assertEqual(set(response["error"]), {"code", "message"})
                self.assertEqual(response["error"]["code"], "INVALID_INPUT")
                self.assertTrue(response["error"]["message"].strip())
                self.assertNotIn("sensitive-marker", json.dumps(response))
                classify.assert_not_called()

    def test_model_failure_and_invalid_output_return_safe_error(self):
        for result in (
            ClassificationUnavailable("sensitive internal details"),
            ['{"priority":"INVALID","reason":"Details."}'],
        ):
            with self.subTest(result=result):
                exit_code, response, _ = self.invoke(b'{"message":"Please review this."}', result)
                self.assertEqual(exit_code, 1)
                self.assertEqual(response["error"]["code"], "CLASSIFICATION_UNAVAILABLE")
                self.assertNotIn("sensitive internal details", json.dumps(response))


class OllamaRequestTests(unittest.TestCase):
    @patch("priority_classifier.inference.HTTPConnection")
    def test_sends_separate_system_and_message_with_truncation_disabled(self, connection):
        client = connection.return_value
        version = unittest.mock.Mock(status=200)
        version.read.return_value = b'{"version":"0.40.16"}'
        result = unittest.mock.Mock(status=200)
        result.read.return_value = json.dumps({
            "done": True,
            "done_reason": "stop",
            "message": {"content": '{"priority":"LOW","reason":"This is routine."}'},
        }).encode("utf-8")
        client.getresponse.side_effect = (version, result)

        self.assertEqual(
            classify("Please review this."),
            '{"priority":"LOW","reason":"This is routine."}',
        )
        self.assertEqual(connection.call_args.kwargs["timeout"], 600)
        request = client.request.call_args_list[-1]
        payload = json.loads(request.kwargs["body"])
        self.assertEqual(payload["model"], "qwen2.5:7b")
        self.assertEqual(payload["messages"][-1], {"role": "user", "content": "Please review this."})
        self.assertEqual(payload["messages"][0]["role"], "system")
        self.assertFalse(payload["truncate"])
        self.assertFalse(payload["shift"])
        self.assertGreaterEqual(payload["options"]["num_ctx"], 32768)
        self.assertFalse(payload["stream"])
        self.assertNotIn("tools", payload)

    @patch("priority_classifier.inference.HTTPConnection")
    def test_old_runtime_cannot_silently_truncate(self, connection):
        client = connection.return_value
        version = unittest.mock.Mock(status=200)
        version.read.return_value = b'{"version":"0.20.3"}'
        client.getresponse.return_value = version
        with self.assertRaises(ClassificationUnavailable):
            classify("Please review this.")
        self.assertEqual(client.request.call_count, 1)

    @patch("priority_classifier.inference.HTTPConnection")
    def test_incomplete_response_and_transport_failure_are_unavailable(self, connection):
        client = connection.return_value
        version = unittest.mock.Mock(status=200)
        version.read.return_value = b'{"version":"0.40.16"}'
        incomplete = unittest.mock.Mock(status=200)
        incomplete.read.return_value = b'{"done":true,"done_reason":"length"}'
        client.getresponse.side_effect = (version, incomplete)
        with self.assertRaises(ClassificationUnavailable):
            classify("Please review this.")

        client.getresponse.side_effect = TimeoutError("internal detail")
        with self.assertRaises(ClassificationUnavailable):
            classify("Please review this.")
