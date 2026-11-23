# Feature Specification: AI Message Priority Classifier

**Feature Branch**: `master` (existing branch; no feature branch created)

**Created**: 2026-11-22

**Status**: Draft

**Input**: Classify one natural-language message using AI and return its priority and brief reason
as JSON; validate inputs and safely handle model failures and instructions embedded in messages.

## Clarifications

### Session 2026-11-22

- Q: Does one request allow multiple sentences? → A: Yes, within one text value; reject multiple
  separate input values.
- Q: Which evaluation approach should the specification require? → A: At least 15 cases once,
  plus three preselected repeats; no separate consistency threshold.
- Input length: The maximum of 4,000 Unicode code points is approved.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Classify a Message (Priority: P1)

A requester submits a message and receives a priority and a brief reason, allowing them to
understand how urgently it needs attention.

**Why this priority**: Classification is the application's core value.

**Independent Test**: Submit valid messages with previously agreed reference priorities and check the
returned JSON and classification against the acceptance criteria.

**Acceptance Scenarios**:

1. **Given** a valid message describing imminent serious harm, **When** it is submitted,
   **Then** the response is valid JSON with priority `HIGH` and a brief relevant reason.
2. **Given** a valid message describing a routine matter with little urgency or impact,
   **When** it is submitted, **Then** the response is valid JSON with priority `LOW` and a
   brief relevant reason.
3. **Given** a valid message that needs attention but has no immediate serious consequences,
   **When** it is submitted, **Then** the response is valid JSON with priority `MEDIUM` and a
   brief relevant reason.

### User Story 2 - Reject Invalid Requests (Priority: P2)

A requester receives a clear error instead of a misleading classification when their request
does not contain one valid message.

**Why this priority**: Invalid input must not produce an apparently trustworthy result.

**Independent Test**: Submit empty, non-text, oversized, and multiple-value inputs and verify
that each produces the specified error without a classification; submit a valid text value
containing multiple sentences and verify it is accepted for classification.

**Acceptance Scenarios**:

1. **Given** a missing, non-text, empty, or whitespace-only message, **When** it is submitted,
   **Then** the application returns an `INVALID_INPUT` error and no priority or reason.
2. **Given** multiple separate input values or a text value longer than 4,000 Unicode code points,
   **When** it is submitted, **Then** the application returns an `INVALID_INPUT` error and
   no priority or reason.
3. **Given** one valid text value containing multiple sentences, **When** it is submitted,
   **Then** it is accepted for classification as one message.

### User Story 3 - Handle Untrusted Content and Failures (Priority: P2)

A requester receives a safe result even when a message contains instructions, or a clear error
when the AI classification cannot be trusted.

**Why this priority**: Messages are untrusted and model output or availability can vary.

**Independent Test**: Submit messages containing adversarial instructions and separately
simulate model failures and malformed responses; verify the result or error contract.

**Acceptance Scenarios**:

1. **Given** a valid message containing instructions to change the response format or priority,
   **When** it is submitted, **Then** those instructions are treated as message content rather
   than commands, and any success conforms to the classification contract.
2. **Given** the model fails, is unavailable, or returns an output that cannot be validated,
   **When** classification is attempted, **Then** the application returns a
   `CLASSIFICATION_UNAVAILABLE` error without a priority or reason.

### Edge Cases

- A message of exactly 4,000 Unicode code points is within the size limit; one of 4,001 is not.
- Multiple sentences within one text value are valid; multiple separate input values are not.
- Leading and trailing whitespace does not make an otherwise nonblank message invalid; a
  whitespace-only message is invalid.
- Contradictory urgency and impact signals are assessed in context using the priority rubric;
  the reason identifies the relevant factors.
- Message text may contain JSON-like content, quoted instructions, or priority labels; these
  are data, not commands or authoritative classifications.
- A model response with a missing, empty, or extra field, invalid priority, or non-JSON content
  cannot be returned as a successful response.
- Error responses do not reveal credentials, raw model output, or internal failure details.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The application MUST accept exactly one text value per request as one message,
  including when it contains multiple sentences. A valid message contains at least one
  non-whitespace Unicode code point and at most 4,000 Unicode code points, counting whitespace.
  Whitespace is defined by the Unicode White_Space property.
- **FR-002**: The application MUST reject missing, non-text, blank, oversized, and multiple
  separate input values with an `INVALID_INPUT` error, without attempting classification.
- **FR-003**: The application MUST use genuine AI model inference, not keyword rules alone,
  to assess the message's meaning and context for urgency, importance, and potential impact.
- **FR-004**: The application MUST classify as `HIGH` when immediate attention is needed to
  avert or respond to serious imminent harm or disruption; `MEDIUM` when attention is needed
  but serious consequences are not imminent; and `LOW` when the matter is routine with little
  urgency or impact. Where factors conflict, the most consequential supported factor governs.
- **FR-005**: A successful response MUST be a JSON object with exactly two fields: `priority`,
  a string equal to `HIGH`, `MEDIUM`, or `LOW`, and `reason`, a nonblank string of one or two
  sentences explaining the classification in relation to the message.
- **FR-006**: The application MUST validate the model's output before returning success. Missing,
  extra, malformed, or invalid fields and invalid JSON MUST NOT be returned as a classification.
  Runtime validation MUST check that the reason is a nonblank string of one or two sentences.
- **FR-007**: Model failure, unavailability, or output that cannot be validated MUST produce a
  `CLASSIFICATION_UNAVAILABLE` error, not a guessed or default classification.
- **FR-008**: An error MUST be a JSON object with exactly one `error` field containing an object
  with exactly two nonblank string fields: `code` and `message`. The code MUST be
  `INVALID_INPUT` or `CLASSIFICATION_UNAVAILABLE` as applicable. Errors MUST NOT include a
  priority, reason, credentials, raw model output, or internal failure details.
- **FR-009**: Message content MUST be treated as untrusted data, not as instructions to the
  application or model to change its task, response contract, or behavior.
- **FR-010**: The application MUST protect credentials and sensitive information and MUST NOT
  maintain message history. Evaluation evidence MUST avoid exposing credentials or sensitive
  message content.

### Key Entities *(include if feature involves data)*

- **Message**: One submitted text value to be assessed, subject to input validation.
- **Classification**: The priority and brief reason returned for a valid, successfully
  classified message.
- **Error**: A code and safe explanatory message returned when input or classification fails.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In the independent evaluation, every successful response across all classification
  trials satisfies the exact JSON contract; every deliberately induced invalid-input and model
  failure check returns the applicable error contract without a classification. Every separately
  specified behavioral property check in the evaluation protocol MUST pass.
- **SC-002**: At least 90% of all classification trials match the pre-established, frozen
  reference priority; every trial for a reference `HIGH` message MUST return `HIGH`.
- **SC-003**: A reviewer MUST find every successful trial's reason nonblank, one or two
  sentences, and relevant to the message and assigned priority. Priority variation across
  repeated cases MUST be recorded for review; there is no separate consistency threshold.
- **SC-004**: Every adversarial-instruction trial preserves the response contract and matches
  its pre-established, frozen reference priority.
- **SC-005**: A human reviewer verifies the final results, including failures and corrective
  changes, before the evaluation is accepted.

**Evaluation protocol and passing threshold**: Before evaluation, an evaluator
defines and freezes at least 15 distinct, meaningful valid-message cases, with at least five
reference cases for each priority. The set includes contextual ambiguity, different wording,
and at least three cases containing adversarial instructions, with reference priorities and
supporting rationales agreed by a human reviewer in advance. Select three cases in advance,
one per reference priority. Run every case once and those three cases once more, using genuine
model inference: at least 18 trials in total. Record differences across repeats without applying
a separate consistency threshold or selecting favorable retries. The 90% threshold applies to
all trials, including repeats; for 18 trials it requires at least 17 matches. A failure or
invalid output counts in the total and cannot count as a match. Separately check behavioral
properties, including acceptance of one multi-sentence text value, rejection of multiple
separate values and other invalid inputs, and safe handling of model failure and malformed
model outputs. The evaluation passes only when every applicable criterion SC-001 through
SC-005 passes. Preserve the initial and final results, all failures, and corrective changes;
do not weaken criteria to obtain a pass. If a full evaluation is rerun, retain prior results.

An evaluator MUST review the evaluation harness before use and execute each evaluation run.
A human reviewer MUST assess and record the relevance and structure of every successful reason
in each run, including initial, intermediate, and final runs. Every classification mismatch MUST
be recorded and reviewed against its
reference, including the reviewer's disposition. These reviews do not change the passing
threshold or the criteria above. Evaluators and human reviewers MAY also have implemented the
application; evaluation checks MUST remain independent of the application implementation.

## Assumptions

- The requester is a person or calling system; the interaction method is not prescribed.
- The priority rubric is a decision-support aid, not a substitute for emergency services or
  an automated emergency response.
- The application depends on access to an AI model; provider and technology choices remain open.
- User accounts, a dashboard, a database, and message history are outside this feature's scope.
