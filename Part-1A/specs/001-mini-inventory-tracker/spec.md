# Feature Specification: Part 1A Mini Inventory Tracker

**Feature Branch**: `master` (current branch; no feature branch created)
**Created**: 2026-11-21
**Status**: Approved (amended)
**Approved by**: Student
**Original approval date**: 2026-11-21
**Amendment date**: 2026-11-22
**Input**: Single-operator inventory registration, retrieval, stock adjustment,
low-stock identification, and local persistence through a deterministic REST API.
**Constitution**: Version 4.0.0

The original clarified requirements were approved by the student. The 2026-11-22
amendment implements the student-approved reduction of persistence and logical
completeness guarantees after an uncertain replacement failure; it is not merely an
editorial clarification. The amended specification is approved.
Implementation and harness tooling and directory structure remain planning decisions.

## Clarifications

### Persisted Schema Clarification 2026-11-22

- The student approved Option A: reject unknown properties in persisted inventory at
  both the root and product-object levels. FR-010 defines the persisted schema; the
  approved post-uncertainty limitations in FR-011 remain unchanged.

### Amendment 2026-11-22

- The previous clarification requiring a complete old or new persisted state after every
  storage failure is superseded for errors during or after replacement. The persisted file
  may instead be invalid or partial; the API MUST report the error and reject detectable
  syntax or schema errors. A structurally valid but logically incomplete file may remain
  undetected and be served. The other clarification decisions remain unchanged.

### Session 2026-11-21

- Q: Should the specification keep its six proposed REST operations and error contract? → A: Yes; accept the documented operations, payloads, errors, and validation order.
- Q: Should product identifiers and listing order follow the current specification? → A: Yes; accept client-supplied, case-sensitive IDs and ascending ASCII ID order for both lists.
- Q: What maximum should apply to stock quantities, reorder thresholds, and individual stock adjustments? → A: 1,000,000; quantities and thresholds range from 0 to 1,000,000 and adjustments from 1 to 1,000,000, inclusive.
- Q: What should a reported storage failure mean for the saved inventory? → A: The complete old or new state remains; report a safe storage error and check current state after recovery before retrying. Normal restart durability is required; crash and power-loss durability are out of scope.
- Q: Should product names keep the proposed 200-character maximum? → A: Yes; preserve 1–200 Unicode scalar values exactly, require a non-White_Space character, and reject unpaired surrogates.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Register and find products (Priority: P1)

An operator records a product and can find it later without confusing it with another.

**Why this priority**: An identifiable product record is the basis of inventory tracking.

**Independent Test**: Starting with an empty inventory, register products and retrieve
them by identifier and in a list; submit invalid and duplicate registrations.

**Acceptance Scenarios**:

1. **Given** an empty inventory, **When** the operator registers `A-1` with name `Tea`,
   quantity 0, and threshold 0, **Then** the product is created and can be retrieved with
   those values.
2. **Given** product `A-1` exists, **When** the operator registers `A-1` again,
   **Then** the request is rejected and the persisted inventory is unchanged.
3. **Given** no product `MISSING`, **When** the operator requests it, **Then** the API
   returns the documented not-found response.
4. **Given** products `b`, `A`, and `a`, **When** the operator lists products,
   **Then** their identifiers appear in the order `A`, `a`, `b`.
5. **Given** any inventory, **When** registration contains a blank name, an invalid
   identifier, a negative or fractional quantity, or a negative or fractional threshold,
   **Then** it is rejected and persisted data is unchanged.
6. **Given** an unused identifier, **When** a product is registered with quantity and
   threshold of 1,000,000, **Then** it is accepted; **When** either value is 1,000,001,
   **Then** registration is rejected and persisted data is unchanged.
7. **Given** an unused identifier, **When** a product is registered with a 200-scalar
   name containing a non-whitespace character and leading or trailing whitespace,
   **Then** the name is returned exactly as submitted. **When** the name is empty,
   whitespace-only, longer than 200 scalar values, or contains an unpaired surrogate,
   **Then** registration is rejected and persisted data is unchanged.

### User Story 2 - Adjust stock safely (Priority: P1)

An operator records stock arriving or leaving while preventing impossible balances.

**Why this priority**: Accurate quantities are the core operational need.

**Independent Test**: With a product fixture at quantity 5, submit increases and
decreases and verify the returned and subsequently retrieved quantities.

**Acceptance Scenarios**:

1. **Given** quantity 5, **When** the operator increases it by 3, **Then** quantity 8
   is returned and persisted.
2. **Given** quantity 5, **When** the operator decreases it by 5, **Then** quantity 0
   is returned and persisted.
3. **Given** quantity 5, **When** the operator decreases it by 6, **Then** the request
   is rejected and persisted quantity remains 5.
4. **Given** any product, **When** an adjustment is zero, negative, fractional, missing,
   or outside the documented limit, **Then** it is rejected and persisted data is unchanged.
5. **Given** a product at quantity 1,000,000, **When** the operator increases it by 1,
   **Then** the request is rejected and the quantity remains unchanged.
6. **Given** a product at quantity 0, **When** the operator increases it by 1,000,000,
   **Then** the resulting quantity is 1,000,000; **When** an adjustment of 1,000,001 is
   submitted, **Then** it is rejected and persisted data is unchanged.

### User Story 3 - Identify products to restock (Priority: P2)

An operator sees which products have reached or fallen below their reorder thresholds.

**Why this priority**: The operator needs actionable reorder information after quantities
are recorded.

**Independent Test**: Populate products with quantities below, equal to, and above their
thresholds, then request the low-stock list.

**Acceptance Scenarios**:

1. **Given** products with quantity/threshold pairs 1/2, 2/2, 3/2, and 0/0,
   **When** low-stock products are requested, **Then** the first, second, and fourth
   products appear and the third does not.
2. **Given** multiple low-stock products, **When** they are listed, **Then** their
   order is the same as in the full product list.
3. **Given** no qualifying products, **When** low-stock products are requested,
   **Then** the response contains an empty list.

### User Story 4 - Preserve inventory through failures and restarts (Priority: P1)

An operator can rely on saved inventory even when requests overlap or storage fails.

**Why this priority**: Lost or partially written records undermine all inventory actions.

**Independent Test**: Use isolated inventory fixtures, restart after successful mutations,
submit concurrent adjustments, and induce storage failures before and during or after
replacement while checking persisted bytes and subsequent API responses.

**Acceptance Scenarios**:

1. **Given** a registration or stock adjustment whose replacement succeeds and returns
   success, and no subsequent uncertain replacement failure has compromised the file,
   **When** the application restarts normally, **Then** the updated product is still
   retrievable.
2. **Given** quantity 5, **When** two overlapping increases of 2 and 3 both succeed,
   **Then** the final quantity is 10.
3. **Given** quantity 5, **When** two overlapping decreases of 4 are submitted,
   **Then** at most one succeeds and the final quantity is 1 if one succeeds, or 5 if
   neither succeeds; it is never negative.
4. **Given** a valid mutation and an existing inventory file, **When** a storage failure
   is induced before replacement begins, **Then** the API returns `500` with
   `STORAGE_ERROR` without filesystem details and the file's existence and bytes are
   unchanged. The same failure with no existing file MUST leave it absent.
   **Given** an error or uncertain outcome during or after replacement, **When** the API
   responds, **Then** it returns `500` with `STORAGE_ERROR` without filesystem details;
   the file itself is not guaranteed to contain a complete old or new state.
   **When** storage recovers and the persisted inventory is complete and valid, **Then**
   a lookup before retrying returns the saved product's exact values or, if absent from
   that inventory, the documented not-found response. **When** a failure is reported
   after a successful replacement and the new inventory remains valid, **Then** a lookup
   returns the newly persisted values. **When** a file known in the current instance to
   have existed or been successfully replaced is missing after an uncertain replacement
   failure, or persisted inventory is unreadable, malformed, or schema-invalid, **Then** a
   subsequent valid inventory request returns `500` with `STORAGE_ERROR`, not inventory
   data or an empty inventory. A structurally valid but logically incomplete file may
   remain undetected and be served.
5. **Given** malformed JSON, invalid input, or an invalid business operation, **When**
   it is submitted, **Then** it is rejected before any persistence write and the persisted
   file's existence and bytes are unchanged.
6. **Given** an absent inventory file and no evidence of prior persisted inventory,
   **When** the application starts normally and the operator lists products, **Then**
   it returns `200` and `[]`. The same result applies after restart if the file is absent
   and the fresh process has no evidence of the prior inventory.

### Edge Cases

- Empty inventory produces empty full and low-stock lists.
- Zero is valid for initial quantity and threshold, but not for a stock adjustment.
- Identifier comparison is case-sensitive; name whitespace alone is invalid.
- Unknown fields, missing fields, wrong types, malformed JSON, and invalid path
  identifiers are rejected as specified below.
- A missing inventory file represents an empty inventory when there is no evidence of
  prior persisted inventory. An unreadable or malformed existing file is a storage error,
  not an empty inventory.
- During the current instance, a file known to have existed or been successfully replaced
  is unexpectedly missing if it cannot be found, including after an uncertain replacement
  failure. A file absent before the operation and still absent may represent the original
  empty inventory when there is no evidence of prior persisted inventory.
- After a process restart, without persistent evidence of prior inventory, the application
  cannot distinguish first-use absence from an unexpected deletion; both are treated as
  empty inventory.
- An error during or after replacement may leave the persisted file invalid or partial.
  After storage recovers, the operator must retrieve the product before deciding whether
  to retry; a malformed, schema-invalid, unreadable, or unexpectedly missing file remains
  a storage error.
- JSON syntax and inventory-schema validation cannot prove logical completeness. After an
  uncertain replacement failure, a structurally valid but logically incomplete inventory
  may remain undetected and be served. Previously acknowledged data may not be recoverable.
- Universal Windows NTFS atomic replacement is not assumed. Crash and power-loss recovery
  are not guaranteed.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The system MUST register a product from a client-supplied identifier, name,
  initial quantity, and reorder threshold; it MUST reject a duplicate identifier.
- **FR-002**: Identifiers MUST be 1-64 ASCII letters, digits, hyphens, or underscores.
  They MUST be compared exactly and case-sensitively. The system MUST NOT generate or
  alter identifiers.
- **FR-003**: Names MUST be strings of 1-200 Unicode scalar values containing at least
  one character outside the Unicode `White_Space` property. Names MUST be preserved as
  submitted, including leading and trailing whitespace; unpaired surrogate values MUST
  be rejected.
- **FR-004**: Quantities and thresholds MUST be integers from 0 through 1,000,000 inclusive.
- **FR-005**: The system MUST retrieve a product by identifier or report that it does
  not exist, and MUST list all registered products.
- **FR-006**: Full and low-stock lists MUST be ordered by ascending identifier using
  ASCII code-point order. Identifiers are unique, so no additional tie-breaker is needed.
- **FR-007**: An increase or decrease MUST accept an integer adjustment from 1 through
  1,000,000 inclusive. An increase that exceeds the maximum quantity and a
  decrease that exceeds current quantity MUST be rejected.
- **FR-008**: A product MUST be included in the low-stock list exactly when its current
  quantity is less than or equal to its threshold.
- **FR-009**: Invalid requests and rejected business operations MUST leave the local
  persisted inventory's file existence and contents byte-for-byte unchanged.
- **FR-010**: Valid successful mutations MUST persist to a local JSON file and MUST be
  acknowledged only after successful persistence. Under ordinary successful persistence,
  acknowledged mutations MUST remain visible after a normal application restart, provided
  no subsequent uncertain replacement failure has compromised the file. A missing file
  MUST behave as empty inventory when the application has no evidence of prior persisted
  inventory; an unreadable or malformed existing file MUST be reported as a storage error
  and MUST NOT be overwritten as empty inventory.
  The persisted JSON root MUST be an object containing exactly one property, `products`,
  which MUST be an array. Every persisted product MUST be an object containing exactly
  `id`, `name`, `quantity`, and `reorderThreshold`. Missing required properties or unknown
  additional properties at either level MUST make the persisted inventory schema-invalid.
  Persisted product values MUST satisfy FR-002 through FR-004, and product identifiers MUST
  be unique. For applicable inventory requests, schema-invalid persisted inventory MUST
  produce `500 STORAGE_ERROR`, subject to the documented error precedence.
- **FR-011**: On a persistence failure during mutation, the API MUST return `500` with
  `STORAGE_ERROR`. Before replacement begins, a failure MUST leave the existing inventory
  file byte-for-byte unchanged; if it was absent, it MUST remain absent.
  If replacement reports an error or its outcome is uncertain, the API MUST return `500`
  with `STORAGE_ERROR` and MUST NOT report the mutation as successful. Before serving
  subsequent inventory requests, the system MUST reopen and validate persisted inventory
  for JSON syntax and inventory schema. Unexpectedly missing, unreadable, malformed, or
  schema-invalid persisted inventory MUST produce `STORAGE_ERROR` and MUST NOT be treated
  as empty inventory. During the current instance, absence is unexpected when the file is
  known to have existed or been successfully replaced, including after an uncertain
  replacement failure. When persisted inventory is readable and passes JSON syntax and
  inventory-schema validation after storage recovers, clients MUST be able to retrieve
  the observable persisted state before deciding whether to retry. Such validation does
  not establish logical completeness after an uncertain replacement failure.
  After an uncertain replacement failure, the persisted file itself is NOT guaranteed to
  contain the complete old or new state; it may be invalid or partial. JSON syntax and
  inventory-schema validation cannot prove logical completeness: a structurally valid but
  logically incomplete inventory may remain undetected and be served. Previously
  acknowledged data may not be recoverable after a later uncertain replacement failure.
  These limitations MUST be documented. Crash and power-loss recovery are not guaranteed.
- **FR-012**: Within one running application instance, overlapping mutations MUST have
  coordinated outcomes so concurrent requests cannot violate stock and identifier
  invariants or lose successfully acknowledged updates. Outcomes under ordinary successful
  persistence MUST be equivalent to some serial ordering. Each successful mutation MUST be
  reflected in the final persisted state, provided no subsequent uncertain replacement
  failure has compromised the file. Reads MUST NOT expose partial updates while mutations
  are in progress; the uncertainty limitation in FR-011 applies after a replacement failure.
  Concurrent access by multiple application instances to the same file is outside the
  guarantee.
  Under ordinary successful persistence, the valid serial order MUST respect real-time
  precedence: if one operation completes before another begins, the first MUST precede
  the second. Overlapping operations may be placed in either order, provided all applicable
  inventory invariants and response requirements are satisfied.
- **FR-013**: Identical requests against identical persisted inventory state and
  identical relevant application recovery/knowledge state, as defined by FR-010 and
  FR-011, with equivalent relevant observed filesystem outcomes and effects, MUST yield
  identical response bodies and resulting state.
  This determinism applies to identical requests evaluated against identical persisted
  inventory and relevant recovery/knowledge state at their respective positions in the
  serial order. Differently ordered concurrent histories are not required to produce
  identical individual outcomes.
  This records the owner's approved interpretation of Constitution Principle II, not
  a constitutional amendment. Successful and failed filesystem operations are not
  required to produce identical responses. Comparisons do not require knowledge of
  unobservable filesystem effects. This interpretation does NOT expand the documented
  application recovery/knowledge state defined by FR-010 and FR-011.
- **FR-014**: All externally supplied identifiers, request bodies, and fields MUST be
  validated against this contract. Malformed JSON and storage failures MUST produce
  controlled responses without exposing internal paths or filesystem details.
- **FR-015**: The application MUST expose the operations and JSON contracts below using
  a REST API. Equivalent errors MUST use the same status and JSON error format.
- **FR-016**: Specification-derived unit, API contract, persistence, boundary, and
  negative-path tests and an independent requirements-derived harness MUST be required
  for acceptance, in accordance with constitution v4.0.0. Harness tooling MUST be chosen
  during planning before implementation.
- **FR-017**: Static, dependency security, and secret checks and human review after an
  automated PASS MUST be required for acceptance, with remaining limitations disclosed.
  The student MUST approve the requirements and perform the final human review.
- **FR-018**: Before harness-driven repairs, the initial AI-generated implementation
  MUST be preserved; genuine initial results, feedback, corrective changes, and final
  results MUST be retained and linked. Tests, acceptance criteria, and harness checks
  MUST NOT be weakened to obtain PASS.

### Observable API Contract

All response bodies are JSON. Product objects contain exactly `id`, `name`, `quantity`,
and `reorderThreshold`, with values constrained by FR-002 through FR-004.

| Operation | Request | Success response |
|---|---|---|
| Register | `POST /products` with `{"id":"A-1","name":"Tea","quantity":0,"reorderThreshold":0}` | `201` and the created product object |
| Retrieve | `GET /products/{id}` | `200` and the product object |
| List | `GET /products` | `200` and an array of product objects |
| Increase | `POST /products/{id}/increase` with `{"quantity":3}` | `200` and the updated product object |
| Decrease | `POST /products/{id}/decrease` with `{"quantity":3}` | `200` and the updated product object |
| Low stock | `GET /low-stock` | `200` and an array of qualifying product objects |

Mutation bodies MUST be JSON objects with exactly the fields shown for the operation;
missing, extra, or wrongly typed fields are invalid. Mutation requests MUST declare
`Content-Type: application/json`, optionally with parameters. Retrieval requests have
no required body. Empty lists are `[]`.

All errors use exactly `{"error":{"code":"CODE","message":"description"}}`, where
`message` is a nonempty, deterministic, client-safe string. The status and code are:

| Condition | HTTP status | Code |
|---|---:|---|
| Malformed JSON, invalid identifier, missing/extra/wrong-type field, invalid value, or quantity overflow | 400 | `INVALID_INPUT` |
| Product does not exist | 404 | `PRODUCT_NOT_FOUND` |
| Duplicate identifier | 409 | `DUPLICATE_PRODUCT` |
| Decrease exceeds available stock | 409 | `INSUFFICIENT_STOCK` |
| Missing or unsupported mutation content type | 415 | `UNSUPPORTED_MEDIA_TYPE` |
| Inventory cannot be read, validated, or written | 500 | `STORAGE_ERROR` |

For mutation requests, media type is checked before body parsing, followed by field and
identifier validation, inventory access, existence or duplicate checks, and business
rules. A failed stage determines the response; later stages MUST NOT change data.
For retrieval, identifier validation precedes inventory access and existence checks.

### Key Entities

- **Product**: A uniquely identified inventory item with a name, nonnegative current
  quantity, and nonnegative reorder threshold.
- **Inventory**: The complete collection of registered products persisted as local JSON.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In all approved registration, retrieval, and listing acceptance cases,
  returned product values and order match the specified contract.
- **SC-002**: In all approved adjustment and low-stock boundary cases, balances remain
  nonnegative and membership matches `quantity <= reorderThreshold`.
- **SC-003**: In all approved invalid-operation cases, the persisted file's existence and
  bytes are unchanged. In all injected failures before replacement, the API reports
  `STORAGE_ERROR` and the file's existence and bytes are unchanged. In all injected errors
  during or after replacement, the API reports `STORAGE_ERROR`; subsequent valid inventory
  requests reopen and validate the inventory and return `STORAGE_ERROR` when persisted
  inventory is unexpectedly missing, unreadable, malformed, or schema-invalid. Structurally
  valid but logically incomplete inventory may remain undetected and be served.
- **SC-004**: Every successful mutation in the approved restart and concurrency
  scenarios remains reflected in the final inventory, with no lost successful updates,
  provided no subsequent uncertain replacement failure has compromised the file.
- **SC-005**: All approved contract, unit, persistence, boundary, negative-path, and
  independent harness checks pass, and the student reviews the results and limitations.

## Assumptions

- One operator uses the service; overlapping requests can still occur.
- The concurrency guarantee covers requests handled by one running application instance;
  concurrent access by multiple instances to the same file is outside the guarantee.
- The student is the requirements approver and final human reviewer.
- Implementation tools, independent harness tooling, and directory structure are planning
  decisions; harness tooling MUST be identified before implementation.
- The application has permission to use its configured local inventory location; a file
  missing without evidence of prior persisted inventory represents a new inventory, not
  evidence that an unreadable or unexpectedly missing file is empty.
- No frontend, authentication, user accounts, database, additional recovery journal,
  supplier management, billing, barcode features, product deletion, or unrelated
  capabilities are in scope.
