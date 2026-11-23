# CLI Contract: AI Message Priority Classifier

The planned command reads one UTF-8 JSON document from standard input and writes exactly one
UTF-8 JSON document to standard output, then exits. The full request is one JSON object with
exactly one `message` member, whose value is a string. Duplicate keys, extra members, multiple
JSON documents, non-object input, and input violating [data-model.md](../data-model.md) are
invalid. A string may contain multiple sentences.

Request example:

```json
{"message":"The printer is out of paper. Please refill it when convenient."}
```

Successful response shape:

```json
{"priority":"LOW","reason":"This is a routine task with little urgency."}
```

The example classification illustrates the shape, not a guaranteed model response. Success
uses exit code 0. `priority` and `reason` must satisfy the specification; no extra fields are
allowed.

Error response shape:

```json
{"error":{"code":"INVALID_INPUT","message":"Provide one valid text message."}}
```

Invalid requests use `INVALID_INPUT` and exit code 2. Model unavailability, timeout, or
unusable model output uses `CLASSIFICATION_UNAVAILABLE` and exit code 1. Errors do not contain
classification fields, raw model output, credentials, or internal failure details. Diagnostics,
if any, go to standard error without sensitive input or raw model output.
