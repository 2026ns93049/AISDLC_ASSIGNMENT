# Feature Specification: Part 1A Mini Inventory Tracker

**Feature Branch**: `master` (current branch; no feature branch created)
**Created**: 2026-11-21
**Status**: Approved
**Approved by**: Student
**Approval date**: 2026-11-21
**Input**: Single-operator inventory registration, retrieval, stock adjustment,
low-stock identification, and local persistence through a deterministic REST API.
**Constitution**: Version 1.0.0

The clarified requirements below are approved. Implementation and harness tooling and
directory structure remain planning decisions.

## Clarifications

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

**Independent Test**: Use a known inventory fixture, restart after successful mutations,
submit concurrent adjustments, and induce storage failures while comparing complete states.

**Acceptance Scenarios**:

1. **Given** a successful registration or stock adjustment, **When** the application
   restarts normally, **Then** the updated product is still retrievable.
2. **Given** quantity 5, **When** two overlapping increases of 2 and 3 both succeed,
   **Then** the final quantity is 10.
3. **Given** quantity 5, **When** two overlapping decreases of 4 are submitted,
   **Then** at most one succeeds and the final quantity is 1 if one succeeds, or 5 if
   neither succeeds; it is never negative.
4. **Given** a storage write fails during a mutation, **When** the API responds,
   **Then** it returns `500` with `STORAGE_ERROR` without filesystem details and the saved
   inventory is either the complete pre-operation or complete post-operation state, never
   a partial state. **When** storage recovers, **Then** a lookup before retrying returns
   the saved product or, for an uncommitted registration, the not-found response.
5. **Given** malformed JSON, invalid input, or an invalid business operation, **When**
   it is submitted, **Then** the error is reported and the persisted data is unchanged.

### Edge Cases

- Empty inventory produces empty full and low-stock lists.
- Zero is valid for initial quantity and threshold, but not for a stock adjustment.
- Identifier comparison is case-sensitive; name whitespace alone is invalid.
- Unknown fields, missing fields, wrong types, malformed JSON, and invalid path
  identifiers are rejected as specified below.
- A missing inventory file on first use represents an empty inventory. An unreadable or
  malformed existing file is a storage error, not an empty inventory.
- A failed write may have committed the complete new state before the failure was
  observed; the operator must retrieve the product after storage recovers before deciding
  whether to retry.
- Crash and power-loss durability are outside scope.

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
- **FR-010**: Valid successful mutations MUST persist to a local JSON file and remain
  visible after a normal application restart. A missing file MUST behave as empty
  inventory; an unreadable or malformed existing file MUST be reported as a storage error
  and MUST NOT be overwritten as empty inventory.
- **FR-011**: On a storage failure during mutation, the API MUST report an error and
  persisted data MUST contain either the complete old state or the complete new state,
  never a partial update. A reported failure does not guarantee that the operation was
  uncommitted; after storage recovers, clients MUST be able to retrieve state before
  retrying. Crash and power-loss durability are outside scope.
- **FR-012**: Within one running application instance, overlapping mutations MUST have
  an outcome equivalent to some serial ordering; each successful mutation MUST be
  reflected in the final persisted state and all stock and identifier invariants MUST
  hold. Reads MUST NOT expose partial updates. Concurrent access by multiple application
  instances to the same file is outside the guarantee.
- **FR-013**: Identical valid requests against identical persisted state MUST yield
  identical response bodies and resulting state.
- **FR-014**: All externally supplied identifiers, request bodies, and fields MUST be
  validated against this contract. Malformed JSON and storage failures MUST produce
  controlled responses without exposing internal paths or filesystem details.
- **FR-015**: The application MUST expose the operations and JSON contracts below using
  a REST API. Equivalent errors MUST use the same status and JSON error format.
- **FR-016**: Specification-derived unit, API contract, persistence, boundary, and
  negative-path tests and an independent requirements-derived harness MUST be required
  for acceptance, in accordance with constitution v1.0.0. Harness tooling MUST be chosen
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
| Inventory cannot be read or written | 500 | `STORAGE_ERROR` |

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
- **SC-003**: In all approved invalid-operation cases, persisted data is unchanged;
  in all injected storage-failure cases, persisted data is a complete old or new state.
- **SC-004**: Every successful mutation in the approved restart and concurrency
  scenarios remains reflected in the final inventory, with no lost successful updates.
- **SC-005**: All approved contract, unit, persistence, boundary, negative-path, and
  independent harness checks pass, and the student reviews the results and limitations.

## Assumptions

- One operator uses the service; overlapping requests can still occur.
- The concurrency guarantee covers requests handled by one running application instance;
  concurrent access by multiple instances to the same file is outside the guarantee.
- The student is the requirements approver and final human reviewer.
- Implementation tools, independent harness tooling, and directory structure are planning
  decisions; harness tooling MUST be identified before implementation.
- The application has permission to use its configured local inventory location; a
  missing file represents a new inventory, not evidence that an unreadable file is empty.
- No frontend, authentication, user accounts, external database, supplier management,
  billing, barcode features, product deletion, or unrelated capabilities are in scope.
