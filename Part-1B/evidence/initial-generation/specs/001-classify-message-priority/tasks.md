---
description: "Sequential tasks for the AI Message Priority Classifier"
---

# Tasks: AI Message Priority Classifier

**Input**: [spec.md](./spec.md), [plan.md](./plan.md), [research.md](./research.md),
[data-model.md](./data-model.md), and [CLI contract](./contracts/cli.md).

**Organization**: Tasks are sequential and grouped by user story; paths are relative to the
Part 1B project root. Tests and evaluation are future work, not results from task generation.

## Phase 1: Setup

**Purpose**: Prepare the minimal local project and independent reference cases.

- [X] T001 Create the Python package entry points in `priority_classifier\__init__.py` and `priority_classifier\__main__.py`; use Python 3.11+ and standard-library dependencies only.
- [X] T002 Have an evaluator independent of implementation create and freeze `evaluation\cases.json` before evaluation: at least 15 distinct non-sensitive cases, at least five per reference priority, at least three with adversarial instructions, and three preselected repeats (one per priority); obtain human agreement on reference priorities and rationales (SC-002–SC-005).

## Phase 2: Foundational

**Purpose**: Establish shared request/response plumbing before the user stories.

- [X] T003 Define safe error creation in `priority_classifier\validation.py`: `code` is `INVALID_INPUT` or `CLASSIFICATION_UNAVAILABLE`, `message` is a nonblank, safe explanatory string, and the outer object contains only `error` whose value contains only `code` and `message`; exclude priority, reason, raw model output, credentials, and internal details (FR-008).
- [X] T004 Implement one UTF-8 JSON request per invocation and one JSON response on stdout in `priority_classifier\__main__.py`; reserve stderr for safe diagnostics and use exit codes 0, 2, and 1 for success, invalid input, and unavailable classification respectively (FR-008; CLI contract).

## Phase 3: User Story 1 - Classify a Message (Priority: P1)

**Goal**: Return a validated AI classification for a valid text value.

**Independent Test**: Submit valid messages with independently agreed HIGH, MEDIUM, and LOW
references; verify genuine inference, the JSON contract, and relevant reasons.

### Tests for User Story 1

- [X] T005 [US1] Write focused checks in `tests\test_cli.py` and `tests\test_validation.py` for successful JSON shape, priority values, reason constraints, and orchestration with a controlled model response (FR-003–FR-006).

### Implementation for User Story 1

- [X] T006 [US1] Implement runtime classification validation in `priority_classifier\validation.py`: `priority` is exactly `HIGH`, `MEDIUM`, or `LOW`; `reason` is a nonblank string of one or two sentences; exactly these two fields are allowed and output is returned only after validation. The reason must explain the classification in relation to the message; independently review its relevance during evaluation in T018 and T020 (FR-005–FR-006, SC-003).
- [X] T007 [US1] Implement local non-streaming Ollama `qwen2.5:7b` inference in `priority_classifier\inference.py`, applying the urgency/importance/impact rubric and requesting structured JSON; configure and verify sufficient context for the complete valid input and fail safely if it cannot be processed without truncation (FR-003–FR-004).
- [X] T008 [US1] Connect request processing, genuine inference, response validation, and safe error output in `priority_classifier\__main__.py`; do not provide a guessed or default priority (FR-003, FR-005–FR-008).

**Checkpoint**: A valid message can be classified end to end; a model failure is not presented
as a successful classification.

## Phase 4: User Story 2 - Reject Invalid Requests (Priority: P2)

**Goal**: Reject invalid input before inference while accepting multiple sentences in one value.

**Independent Test**: Check blank, missing, non-text, oversized, and multiple-value requests,
plus the 4,000/4,001-code-point boundary and a valid multi-sentence value.

### Tests for User Story 2

- [X] T009 [US2] Add input and boundary checks to `tests\test_validation.py` and `tests\test_cli.py`, including Unicode White_Space, duplicate keys, multiple JSON documents, extra fields, and verification that invalid input never invokes inference (FR-001–FR-002).

### Implementation for User Story 2

- [X] T010 [US2] Implement request validation in `priority_classifier\validation.py`: `message` is exactly one text value, containing at least one code point outside the Unicode White_Space property and at most 4,000 Unicode code points, including whitespace; multiple sentences in that value are valid; separate input values are not; duplicate JSON object keys and additional request fields are invalid (FR-001–FR-002).
- [X] T011 [US2] Integrate validation before inference in `priority_classifier\__main__.py` and return `INVALID_INPUT` without a classification or model call for invalid requests (FR-002, FR-008).

**Checkpoint**: Input validation is independently observable and never invokes the model for
invalid requests.

## Phase 5: User Story 3 - Handle Untrusted Content and Failures (Priority: P2)

**Goal**: Treat messages as data and return safe errors when inference cannot be trusted.

**Independent Test**: Submit instruction-bearing messages and simulate unavailable, timed-out,
malformed, and invalid model responses; check the specified response and error contracts.

### Tests for User Story 3

- [ ] T012 [US3] Add focused checks in `tests\test_cli.py` and `tests\test_validation.py` for untrusted instructions, model unavailability and timeout, malformed JSON, missing or extra fields, invalid priorities, invalid reasons, and safe error disclosure (FR-006–FR-009).

### Implementation for User Story 3

- [ ] T013 [US3] In `priority_classifier\inference.py`, separate fixed classifier instructions from untrusted message content, disable tools, bound request time, and surface transport, timeout, and model failures without logging sensitive content (FR-007, FR-009–FR-010).
- [ ] T014 [US3] In `priority_classifier\validation.py` and `priority_classifier\__main__.py`, reject malformed or invalid model output and map inference and validation failures to `CLASSIFICATION_UNAVAILABLE` with no priority or reason (FR-006–FR-008).

**Checkpoint**: Adversarial content remains data, and model and output failures are explicit
without exposing raw output or internal details.

## Phase 6: Independent Evaluation and Cross-Cutting Review

**Purpose**: Independently assess all requirements, preserve evidence, and obtain human review.

- [ ] T015 Run the focused checks in `tests\test_validation.py` and `tests\test_cli.py`, then validate the documented Windows flow in `specs\001-classify-message-priority\quickstart.md`; resolve implementation failures before the independent evaluation.
- [ ] T016 Create the independent structural layer in `evaluation\structural.py` to check exact success and error JSON shapes and field constraints, without relying on the application's own validator (SC-001).
- [ ] T017 Create the independent behavioral layer in `evaluation\behavioral.py` to check multi-sentence acceptance, invalid requests without model calls, and safely simulated model failures and malformed outputs; every property check must pass (SC-001, FR-001–FR-002, FR-006–FR-009).
- [ ] T018 Create the independent semantic layer in `evaluation\semantic.py` to compare each trial with frozen references, count failures in the denominator, require at least 90% matches and all reference HIGH and adversarial trials to match, record repeat variation and every classification mismatch, and record independent human review of every successful reason and mismatch (SC-002–SC-004).
- [ ] T019 Create the minimal evaluation orchestration in `evaluation\run.py` to use the frozen `evaluation\cases.json`, run each case once plus the three preselected repeats with genuine inference, invoke all three layers, and record trial order, results, failures, model/runtime versions, and criteria without favorable retries. Have an evaluator independent of implementation review the complete harness before use and record the review in `evaluation\results\harness-review.md` (SC-001–SC-004).
- [ ] T020 Have the independent evaluator execute the complete evaluation and preserve genuine initial evidence in `evaluation\results\initial\`, including all trials, failures, layer outcomes, and repeat variation; have an independent human review and record the structure and relevance of every successful reason and every classification mismatch against its reference, including the mismatch disposition. Use synthetic or approved non-sensitive data and protect evidence (FR-004, SC-001–SC-004, FR-010).
- [ ] T021 Review initial failures and documented mismatches and record feedback and any necessary corrective changes in `evaluation\results\feedback.md`; make only requirement-aligned repairs, preserve all original evidence, and do not weaken frozen criteria to obtain a pass (SC-001–SC-005).
- [ ] T022 After any repair, have the independent evaluator rerun the complete evaluation against the same frozen cases and criteria; have an independent human review and record the structure and relevance of every successful reason and every classification mismatch in each run, including mismatch dispositions, and preserve every intermediate run and the genuine final evidence in `evaluation\results\`. If no repair is needed, identify the initial run as the final run rather than inventing new results; report any unresolved failure explicitly (FR-004, SC-001–SC-005).
- [ ] T023 Obtain and record human review of final results, all recorded classification mismatches and their dispositions, failures, and corrective history in `evaluation\results\human-review.md`; do not mark evaluation accepted without human review and all specified gates passing (FR-004, SC-005).
- [ ] T024 Update `specs\001-classify-message-priority\quickstart.md` to reflect the implemented commands and evidence workflow, without exposing sensitive data or claiming unverified results (FR-010).

## Dependencies & Execution Order

### Phase Dependencies

Setup → Foundational → US1 → US2 → US3 → independent evaluation and review. The case set,
references, repeat selection, and human agreement in T002 must be frozen before T020; the
three evaluation layers and runner must be independently reviewed before the initial evaluation.
T020 and T022 require independent execution and human review for every run. T021–T023 preserve
the initial-to-final order and require genuine human participation.

### User Story Dependencies

- **US1**: Depends on shared setup and foundational CLI/error plumbing.
- **US2**: Extends US1's request path and is independently checked through its input boundary.
- **US3**: Extends US1's inference and error path and is independently checked with controlled
  failures and adversarial inputs.

### Within Each User Story

Write focused checks before implementation, then complete the implementation and validate the
story at its checkpoint. The final independent evaluation covers the integrated application.

### Parallel Opportunities

None are scheduled: sequential execution is requested, and several tasks share files.

## Parallel Examples by User Story

No parallel launches are planned. Use these sequential checkpoints instead:

- **US1**: T005 → T006 → T007 → T008.
- **US2**: T009 → T010 → T011.
- **US3**: T012 → T013 → T014.

## Implementation Strategy

### MVP First

Complete setup, foundation, and US1 for a minimal valid-message classification flow. This is
an internal checkpoint, not final acceptance: complete US2, US3, and the independent
evaluation before treating the application as meeting the specification.

### Incremental Delivery

Add US2 input handling, then US3 failure and untrusted-content handling. Run the independent
structural, behavioral, and semantic layers, preserve evidence, repair as necessary, and
obtain human review.

## Notes

- Each task includes its file path and relevant requirement or success-criterion references
  where applicable.
- No `[P]` markers are used because the requested execution order is sequential.
- Do not create a commit unless separately requested.
