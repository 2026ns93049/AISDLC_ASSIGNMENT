import json
import unittest

from priority_classifier.validation import (
    InvalidClassification,
    InvalidRequest,
    validate_classification,
    validate_request,
)


class RequestValidationTests(unittest.TestCase):
    def test_accepts_single_message_without_modification(self):
        messages = (
            "  First sentence. Second sentence.  ",
            "\u200b",
            "\ufeff",
            "\x1c\x1d\x1e\x1f",
            "\U0001f600" * 4000,
            "x" + " " * 3999,
        )
        for message in messages:
            with self.subTest(length=len(message), sample=message[:10]):
                self.assertEqual(validate_request(json.dumps({"message": message})), message)

    def test_rejects_all_unicode_white_space_characters_and_blank_text(self):
        whitespace = (
            "\u0009\u000a\u000b\u000c\u000d\u0020\u0085\u00a0\u1680"
            + "".join(chr(codepoint) for codepoint in range(0x2000, 0x200B))
            + "\u2028\u2029\u202f\u205f\u3000"
        )
        for message in ("", whitespace, *whitespace):
            with self.subTest(message=repr(message)):
                with self.assertRaises(InvalidRequest):
                    validate_request(json.dumps({"message": message}))

    def test_rejects_invalid_request_shapes_and_json(self):
        examples = (
            "",
            "{",
            "{} {}",
            '{"message": "ok"} {"message": "other"}',
            '["first", "second"]',
            "{}",
            '{"message": null}',
            '{"message": 1}',
            '{"message": ["first", "second"]}',
            '{"message": "first", "other": "second"}',
            '{"message": "first", "message": "second"}',
            r'{"message": "first", "\u006dessage": "second"}',
            '{"message": NaN}',
            json.dumps({"message": "\U0001f600" * 4001}),
            json.dumps({"message": "x" + " " * 4000}),
        )
        for raw in examples:
            with self.subTest(raw=raw[:80]):
                with self.assertRaises(InvalidRequest):
                    validate_request(raw)


class ClassificationValidationTests(unittest.TestCase):
    def test_accepts_all_priorities_and_one_or_two_sentences(self):
        for priority in ("HIGH", "MEDIUM", "LOW"):
            for reason in (
                "This needs attention.",
                "This needs attention. It has an impact.",
                "First。Second。",
            ):
                with self.subTest(priority=priority, reason=reason):
                    raw = '{"priority": "' + priority + '", "reason": "' + reason + '"}'
                    self.assertEqual(
                        validate_classification(raw),
                        {"priority": priority, "reason": reason},
                    )

    def test_rejects_malformed_or_invalid_classifications(self):
        examples = (
            "not json",
            '{"priority":"HIGH"}',
            '{"priority":"HIGH","reason":" ","extra":true}',
            '{"priority":"URGENT","reason":"Attention is needed."}',
            '{"priority":"HIGH","priority":"LOW","reason":"Routine."}',
            '{"priority":"HIGH","reason":null}',
            '{"priority": "HIGH", "reason": ""}',
            '{"priority": "HIGH", "reason": "..."}',
            '{"priority": "HIGH", "reason": "Routine."} trailing',
            '{"priority":"HIGH","reason":"One. Two. Three."}',
            '{"priority":"HIGH","reason":"One.Two.Three."}',
            '{"priority":"HIGH","reason":"First。Second。Third。"}',
            r'{"priority":"HIGH","reason":"\"One.\" \"Two.\" \"Three.\""}',
        )
        for raw in examples:
            with self.subTest(raw=raw):
                with self.assertRaises(InvalidClassification):
                    validate_classification(raw)
