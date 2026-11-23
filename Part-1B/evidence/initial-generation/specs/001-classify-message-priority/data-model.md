# Data Model: AI Message Priority Classifier

These are transient values; the application does not store message history.

## Request

- `message`: exactly one text value, containing at least one code point outside the Unicode
  White_Space property and at most 4,000 Unicode code points, including whitespace.
- Multiple sentences in that value are valid; separate input values are not.
- Duplicate JSON object keys and additional request fields are invalid for the CLI contract.

## Classification

- `priority`: exactly `HIGH`, `MEDIUM`, or `LOW`.
- `reason`: a nonblank string of one or two sentences, relevant to the message and priority.
- Exactly these two fields are allowed. The output is returned only after validation.

## Error

- `code`: `INVALID_INPUT` or `CLASSIFICATION_UNAVAILABLE`.
- `message`: a nonblank, safe explanatory string.
- The outer object contains only `error`; its value contains only `code` and `message`.
  No priority, reason, raw model output, credentials, or internal failure details are returned.

## Evaluation records

An independent case has an identifier, a non-sensitive message, a reference priority, and a
human-reviewed rationale. A trial records its case identifier, run order, actual result or
failure, and comparison with the frozen reference. Initial and final runs, failures, corrective
changes, repeat variation, and the final human review are retained separately from runtime
message history. Restrict access to evidence and do not include sensitive content or secrets.
