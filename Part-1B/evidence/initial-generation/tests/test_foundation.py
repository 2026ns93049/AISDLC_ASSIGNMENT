import json
import subprocess
import sys
import unittest

from priority_classifier.validation import make_error


class ErrorResponseTests(unittest.TestCase):
    def test_only_supported_error_codes_produce_safe_responses(self):
        for code in ("INVALID_INPUT", "CLASSIFICATION_UNAVAILABLE"):
            with self.subTest(code=code):
                response = make_error(code)
                self.assertEqual(set(response), {"error"})
                self.assertEqual(set(response["error"]), {"code", "message"})
                self.assertEqual(response["error"]["code"], code)
                self.assertTrue(response["error"]["message"].strip())

        with self.assertRaises(KeyError):
            make_error("UNSUPPORTED")


class CliFoundationTests(unittest.TestCase):
    def invoke(self, request):
        return subprocess.run(
            [sys.executable, "-m", "priority_classifier"],
            input=request,
            capture_output=True,
            check=False,
        )

    def assert_error(self, result, code, exit_code):
        self.assertEqual(result.returncode, exit_code)
        self.assertEqual(result.stderr, b"")
        response = json.loads(result.stdout.decode("utf-8"))
        self.assertEqual(set(response), {"error"})
        self.assertEqual(set(response["error"]), {"code", "message"})
        self.assertEqual(response["error"]["code"], code)
        self.assertTrue(response["error"]["message"].strip())

    def test_invalid_json_and_utf8_return_invalid_input(self):
        for request in (
            b"",
            b"{",
            b'{"message": NaN}',
            b"{} {}",
            b"\xff",
            b'{"message":"first","message":"second"}',
            b'{"message":"\\u2000\\u3000"}',
            json.dumps({"message": "\U0001f600" * 4001}).encode("utf-8"),
        ):
            with self.subTest(request=request):
                result = self.invoke(request)
                self.assert_error(result, "INVALID_INPUT", 2)


if __name__ == "__main__":
    unittest.main()
