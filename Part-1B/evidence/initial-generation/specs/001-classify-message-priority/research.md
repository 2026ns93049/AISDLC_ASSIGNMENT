# Research: AI Message Priority Classifier

## Runtime and interface

**Decision**: Use Python 3.11+ and a one-request JSON CLI on Windows, with standard-library
JSON, HTTP, and test utilities.

**Rationale**: The requested behavior does not need a browser, server, or external Python
packages. The CLI provides a reproducible interface for independent evaluation.

**Alternatives considered**: A web service adds a framework and network surface; a hosted API
adds credentials, external data transfer, and potential fees.

## Local model inference

**Decision**: Use the user-selected Ollama runtime and `qwen2.5:7b` through the local
non-streaming chat API. Request a JSON-schema-shaped result and still independently parse and
validate it. Configure a context window large enough for the full valid message, instructions,
and response; verify the selected model/runtime can process the maximum input without silent
truncation. Fail safely if the runtime cannot process the complete request.

**Rationale**: Ollama supports Windows, local inference, and schema-constrained responses.
The model is approximately 4.7 GB and is listed under Apache 2.0. It is not yet demonstrated
to meet the specification's quality threshold or to fit the user's hardware.

**Alternatives considered**: `qwen2.5:1.5b` is smaller but may be less reliable; a hosted model
would transfer message content to a third party. The user selected the 7B local model.

**Sources**: [Ollama on Windows](https://docs.ollama.com/windows),
[model details](https://ollama.com/library/qwen2.5:7b),
[model context sizes](https://ollama.com/library/qwen2.5),
[chat API](https://docs.ollama.com/api/chat), and
[structured outputs](https://docs.ollama.com/capabilities/structured-outputs).

## Validation and untrusted messages

**Decision**: Decode a single JSON request, reject duplicate keys and invalid inputs, and
validate Unicode code-point length and the Unicode White_Space property exactly as specified.
Send the message as user content, separated from the classifier's system instructions; do not
enable tools. Validate the entire model result, including allowed keys, priority, and reason.
Convert transport, timeout, malformed-output, and model failures to the specified error.

**Rationale**: Schema-constrained generation is not a substitute for application validation.
Separating instructions from data reduces, but cannot eliminate, prompt-injection risk.
Python's `str.isspace()` alone is not an exact substitute for Unicode White_Space.

**Alternatives considered**: Keyword-only rules do not satisfy genuine inference; trusting
model output or returning a default priority would hide failures.

## Independent evaluation

**Decision**: An evaluator independent of implementation freezes at least 15 labeled cases,
including five per priority and at least three adversarial-instruction cases. Run each once and
repeat three cases selected in advance, one per priority. Apply all specification thresholds
to every trial, including failures, and run separate structural and behavioral checks. Record
variation without a separate consistency threshold.

**Rationale**: The approved protocol samples variation while limiting inference cost and
retains measurable structural, property, and semantic gates. A human reviews reasons, results,
and corrective changes. Initial and final evidence and all failures are preserved using
synthetic or otherwise approved non-sensitive material.

**Alternatives considered**: Three trials for every case increase cost; single-run-only
evaluation would not sample repeat variation. Neither improves the approved protocol enough
to justify changing it.
