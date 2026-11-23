# Implementation Plan: AI Message Priority Classifier

**Branch**: `master` | **Date**: 2026-11-22 | **Spec**: [spec.md](./spec.md)

**Input**: Clarified feature specification in [spec.md](./spec.md).

## Summary

Build a small JSON-in/JSON-out command-line application that validates one message, requests a
local AI classification, and validates the result. Use Python's standard library and Ollama
with `qwen2.5:7b`. Evaluate independently against the frozen criteria in the specification;
passing results and hardware suitability are not assumed.

## Technical Context

**Language/Version**: Python 3.11 or later, with UTF-8 input and output.

**Primary Dependencies**: Ollama for Windows and the `qwen2.5:7b` model. Python's standard
library handles JSON, local HTTP, the CLI, and automated checks; no additional Python package
is planned. The user selected local inference and this model.

**Storage**: No application database or message history. Frozen evaluation
fixtures and protected evaluation evidence are separate from application runtime data.

**Testing**: Standard-library `unittest` for focused checks; an independent evaluation uses
genuine inference and human-reviewed reference priorities and reasons.

**Target Platform**: Windows 10 22H2 or newer and VS Code with a PowerShell terminal.

**Project Type**: Local command-line application.

**Performance Goals**: No latency or throughput target is specified; use a bounded model
request timeout and report a safe error when it expires.

**Constraints**: Exactly one text value per request, at most 4,000 Unicode code points;
untrusted input; validated JSON success or error; no remote inference, accounts, dashboard,
database, or history. Model download is approximately 4.7 GB; Ollama and working memory
require additional resources.

**Scale/Scope**: One request per invocation; no concurrent-user or throughput commitment.

## Constitution Check

| Principle | Design gate |
|-----------|-------------|
| Simplicity | One CLI, separate input validation, inference, and output validation; no extra framework. |
| AI classification | Local Ollama inference is required; keyword-only classification and default priorities are forbidden. |
| Validation | Reject invalid requests before inference; validate model output; handle failure explicitly and treat text as data. |
| Specification-driven | Implement only the approved specification and trace requirements to checks. |
| Independent evaluation | Freeze at least 15 approved cases and the specified thresholds before evaluation. |
| Security and evidence | Keep inference local, protect sensitive data, preserve initial/final results and failures, and require human review. |

**Pre-research gate**: Pass for the proposed design. Implementation and evaluation remain
subject to approval of the complete draft specification and plan.

**Post-design gate**: Pass, provided implementation follows the contracts and evaluation
protocol. Prompt separation and structured output reduce injection risk but do not guarantee
semantic safety; the independent checks remain mandatory.

## Independent Evaluation and Repair

An evaluator freezes the cases, reference priorities, and
criteria before evaluation, reviews the harness before use, and executes each evaluation run.
Evaluators and human reviewers may also have implemented the application; evaluation checks
remain independent of the application implementation.
Use at least 15 meaningful cases, with at least five per priority and three containing
adversarial instructions. Run each case once and repeat three preselected cases, one per
priority, using genuine inference.

- **Structural**: Check every successful response against the exact JSON contract and verify
  that invalid-input and model-failure responses have the required error structure. Runtime
  validation checks that each reason is a nonblank string of one or two sentences.
- **Behavioral**: Check properties and invariants, including acceptance of one multi-sentence
  text value, rejection of multiple values and other invalid inputs, and safe handling of
  model failures and malformed outputs. All such checks must pass.
- **Semantic**: Compare all trial priorities with pre-established, frozen references and
  have a human review the structure and relevance of every successful reason in
  every run. Record and review every classification mismatch against its reference, including
  the reviewer's disposition. At least 90% of all trials must match; all reference `HIGH`
  and adversarial-instruction trials must match. Record repeat variation without imposing a
  separate consistency threshold.

Preserve genuine initial results and failures before making corrections. Review failures,
document corrective changes, and rerun the full evaluation against the same frozen criteria
without selecting favorable retries. Preserve intermediate and final results as well as the
changes, using protected evidence without sensitive content or credentials. Do not weaken
criteria to obtain a pass; a human must review the final results and corrective history.
The detailed protocol and passing conditions remain those in [spec.md](./spec.md).

## Project Structure

### Documentation (this feature)

```text
specs\001-classify-message-priority\
  spec.md
  plan.md
  research.md
  data-model.md
  quickstart.md
  contracts\cli.md
  tasks.md                # Future /speckit-tasks output; not created by this plan
```

### Source Code (project root)

```text
priority_classifier\
  __main__.py            # One-request CLI orchestration
  validation.py          # Request and response validation
  inference.py           # Local Ollama interaction
tests\
  test_validation.py
  test_cli.py
evaluation\              # Frozen cases, runner, and protected evidence
```

**Structure Decision**: A single small Python package separates responsibilities without a
web server or persistence layer. The evaluation is separate from application logic and its
cases and reference labels are established before execution. Paths above are
proposed, not yet implemented.

## Complexity Tracking

No constitutional exception is proposed.
