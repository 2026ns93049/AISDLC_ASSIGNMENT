---
description: "Implementation tasks for Part 1A Mini Inventory Tracker"
---

# Tasks: Part 1A Mini Inventory Tracker

**Input**: [spec.md](./spec.md), [plan.md](./plan.md), [research.md](./research.md),
[data-model.md](./data-model.md), [REST contract](./contracts/rest-api.md), and
[quickstart.md](./quickstart.md); constitution v4.0.0.
**Status**: Planning only; no task below has been performed.
**Paths**: Relative to the `Part-1A` project root. Evidence paths are future artifacts.
**Tests**: Required by FR-016 and the constitution. Write application tests before the
corresponding implementation and run targeted tests during development. Do not execute
the independent harness against production until the first implementation is preserved.
**Format**: `[P]` means a task can run in parallel with the other tasks in its stated
batch after shared prerequisites are met; `[USn]` identifies the specification story.
`USn-An` refers to acceptance scenario n in story n.

## Phase 1: Setup

- [ ] T001 Create `package.json` and `package-lock.json` for Node.js 24 LTS, CommonJS, Express 5, ESLint, `npm test`, `npm start`, and `npm run lint`; lock the selected versions without adding other runtime dependencies. (FR-016, FR-017)
- [ ] T002 [P] Configure `eslint.config.js` for static checks on production, application tests, and harness JavaScript, with a failing exit on errors. (FR-017)
- [ ] T003 [P] Configure `.gitignore` to exclude local inventory, temporary files, dependency directories, and sensitive raw evidence without excluding approved requirements or source. (FR-010, FR-017, FR-018)

## Phase 2: Foundation and Independent Harness

**Purpose**: Establish shared validation, persistence, operation serialization, HTTP
error handling, and independent requirements-derived checks.

- [ ] T004 [P] Author `validation/harness/api.test.js` from the approved specification, with independently written fixtures and assertions for all six operations, exact HTTP statuses, specified response envelope and error codes, and fields and values explicitly prescribed by the contract, plus validation precedence, ordering, and low-stock boundaries. Where error-message text is not specified exactly, verify that it is a nonempty, client-safe, deterministic string without inventing literal message text. Check deterministic output for identical requests, persisted state, and documented relevant recovery/knowledge state with equivalent relevant observed filesystem outcomes and effects. Do not require identical responses when filesystem outcomes differ or knowledge of unobservable filesystem effects; do not expand the documented recovery/knowledge state. Never import production modules or reuse application test assertions. (FR-001 through FR-009, FR-013 through FR-016; US1-A1 through A7, US2-A1 through A6, US3-A1 through A3)
- [ ] T005 [P] Author `validation/harness/persistence.test.js` to start and stop the service with isolated synthetic inventory and verify readiness, acknowledgement only after persistence, qualified normal restart, concurrent mutations without lost acknowledged updates under ordinary successful persistence, invalid-operation file existence and byte equality, and pre-replacement failures returning `500 STORAGE_ERROR` with byte equality or continued absence. Cover failures during or after replacement returning `500 STORAGE_ERROR`, reopening and JSON syntax/schema validation after uncertainty, known-unexpected missing, malformed, unreadable and schema-invalid files, first-use absence and the fresh-process limitation. From FR-010, check existing valid persisted inventory and fixtures with unknown or missing required root properties and unknown or missing required product properties, including after uncertainty; schema-invalid fixtures produce `500 STORAGE_ERROR` for applicable requests subject to documented error precedence. Check identical requests against identical persisted and documented relevant recovery/knowledge states with equivalent relevant observed filesystem outcomes and effects for identical responses and resulting state. Do not require identical responses when filesystem outcomes differ or knowledge of unobservable filesystem effects; do not expand the documented recovery/knowledge state. Check observable schema-valid fixtures, including logically incomplete inventory that may remain undetected and be served; do not require detecting logical incompleteness for PASS. Never import production modules or application test assertions. (FR-009 through FR-013, FR-014, FR-016; US4-A1 through A6)

  Under ordinary successful persistence, independently check two concurrent valid
  registrations of the same previously unused ID: exactly one returns `201` and one
  returns `409 DUPLICATE_PRODUCT`; final inventory contains exactly one matching product
  corresponding to the successful registration, with no additional state change caused
  by the rejected registration. Also check a read overlapping an in-progress mutation:
  the read returns a complete state consistent with a valid serial order, never a partial
  update; a read after successful mutation completion reflects the committed change absent
  a later relevant operation or failure. Accept any valid serial order that places an
  operation completed before another begins first; do not prescribe the winner or
  deterministic scheduling, or require identical results for differently ordered concurrent
  histories. Preserve FR-013 determinism as qualified above.
- [ ] T006 [P] Author `validation/harness/fault-preload.js` as a harness-owned filesystem interception helper limited to operations attributable to the configured isolated live inventory and its associated same-directory temporary inventory files, including their file handles, temporary-file creation, writing and cleanup, replacement/rename calls involving the associated temporary source and live destination, and filesystem operations for reopening and validation after uncertainty. For live basename `<basename>`, identify its reserved temporary namespace as `.<basename>.inventory-tmp-<digits>.tmp` in the same directory, where `<digits>` is a nonempty ASCII decimal sequence. Establish and verify file association using the configured live path, that exclusive namespace, and tracked inventory temporary files and handles; sharing the inventory directory alone does not establish association. Verify namespace ownership and each intended hook using a synthetic target, including unrelated-file negative controls, before the harness is frozen. Do not intercept unrelated filesystem operations. Inject and record failures before, during, and after replacement without adding production routes or modifying production files. Do not execute the independent harness against production before T035 and human authorization; verify namespace ownership and production interception in T036. Report unverifiable ownership or hooks as unavailable, not PASS. (FR-011, FR-016; US4-A4)
- [ ] T007 After T004-T006, author `validation/harness/run.js` to run the independent cases and collect `npm run lint`, `npm audit`, and `gitleaks dir --redact .` outcomes and exit codes; skip registry audit unless dependency-metadata disclosure is permitted, mark unavailable checks explicitly, and never report them as PASS. (FR-016, FR-017)
- [ ] T008 Review the independently authored harness and its specification-to-check mapping, verify independence, and freeze them before production implementation, preserving the version and recording its hash in `evidence/harness-reference.md` before its first execution against production; do not run it against production before T035 and the human authorization checkpoint. (FR-016, FR-018)
- [ ] T009 [P] Write `tests/unit/validation.test.js` covering the exact field constraints, Unicode whitespace and unpaired-surrogate handling, invalid types, extra/missing fields, and number boundaries; run it before implementing the validation module. (FR-002 through FR-004, FR-007, FR-014; US1-A5 through A7, US2-A4 through A6)
- [ ] T010 [P] Write `tests/unit/persistence.test.js` for first-use and known-unexpected absence, valid, malformed, schema-invalid, and unreadable inventory, including existing valid inventory and unknown or missing required properties at the root and product levels; exclusive temporary creation, pre-replacement byte preservation or continued absence, uncertain replacement errors, and reopening and syntax/schema validation after uncertainty; run it before implementing persistence. Do not require detection of schema-valid logical incompleteness. (FR-009 through FR-011; US4-A4 through A6)
- [ ] T011 [P] Write `tests/api/errors.test.js` for JSON parsing, unsupported media type, exact status/code/envelope, stage precedence, and omission of filesystem details; run targeted checks before implementing HTTP error handling. (FR-014, FR-015; US4-A4, US4-A5)
- [ ] T012 Implement `src/validation.js`: IDs are 1-64 ASCII letters, digits, hyphens, or underscores, exact and case-sensitive; names are 1-200 Unicode scalar values with at least one character outside Unicode `White_Space`, preserved exactly, rejecting unpaired surrogates; quantities and thresholds are integers 0-1,000,000 inclusive; adjustment amounts are integers 1-1,000,000 inclusive. (FR-002 through FR-004, FR-007, FR-014)
- [ ] T013 Implement `src/persistence.js` to validate the local JSON inventory under FR-010: the root is an object containing exactly a `products` array, and each product is an object containing exactly `id`, `name`, `quantity`, and `reorderThreshold`, with FR-002 through FR-004 values and unique IDs; missing required or unknown additional properties at either level are schema-invalid. Treat missing inventory as empty only without evidence of prior inventory, and report known-unexpected missing, malformed, schema-invalid, or unreadable inventory as storage errors. Write complete candidates to unique exclusively created same-directory temporary files in the reserved `.<basename>.inventory-tmp-<digits>.tmp` namespace, where `<basename>` is the live inventory basename and `<digits>` is a nonempty ASCII decimal sequence; use this namespace exclusively for that inventory's temporary files, never unrelated files or operations. Replace by rename, never writing the live file in place or claiming rollback after failure; report persistence failures as `500 STORAGE_ERROR`, preserve existing bytes or absence before replacement, and reopen and validate syntax/schema before subsequent inventory requests after uncertainty. Never report replacement errors or uncertainty as success; acknowledge success only after persistence. Do not claim detection of schema-valid logical incompleteness. (FR-009 through FR-011)
- [ ] T014 Implement `src/inventory.js` shared state-access foundation: serialize reads and mutations within one instance, read the live state for each operation, preserve file existence and bytes on rejected operations, and ensure failures do not poison the queue. Maintain deterministic recovery/knowledge state limited to documented current-instance file existence or successful replacement and uncertainty; prevent concurrent requests from losing acknowledged updates or violating inventory invariants. (FR-009 through FR-013)
- [ ] T015 Implement `src/app.js` and `src/server.js` with Express setup, isolated configurable inventory path, approved media-type/parsing/validation order, centralized deterministic client-safe JSON errors, and no undocumented request-size rejection or extra endpoint. (FR-013 through FR-015)

## Phase 3: User Story 1 - Register and Find Products (P1)

**Goal**: Register unique products and retrieve one or all in stable order.
**Independent test**: Starting empty, register, retrieve and list products; reject
duplicates and invalid inputs without changing persisted bytes.

- [ ] T016 [P] [US1] Write `tests/unit/registration.test.js` for unique case-sensitive IDs, exact names and allowed integer boundaries, duplicates, and unchanged rejected mutations. (FR-001 through FR-004, FR-009; US1-A1, A2, A5 through A7)
- [ ] T017 [P] [US1] Write `tests/api/products.test.js` for `POST /products`, `GET /products/{id}`, and `GET /products`, including `201`, `200`, `404`, `409`, empty list, and `A`/`a`/`b` ordering. (FR-001, FR-005, FR-006, FR-015; US1-A1 through A4)
- [ ] T018 [US1] Implement registration, exact identifier lookup, and ASCII code-point ordered listing in `src/inventory.js`, coordinating validation and persisted-state changes through the shared queue. (FR-001, FR-005, FR-006, FR-009; US1-A1 through A7)
- [ ] T019 [US1] Implement the three product registration/retrieval routes in `src/routes.js`, using the approved JSON contracts and shared validation/error mapping. (FR-001 through FR-006, FR-014, FR-015; US1-A1 through A7)
- [ ] T020 [US1] Run the focused application cases in `tests/unit/registration.test.js` and `tests/api/products.test.js`; verify all US1 scenarios without invoking the independent harness. (FR-016; US1-A1 through A7)

## Phase 4: User Story 2 - Adjust Stock Safely (P1)

**Goal**: Increase or decrease stock without overflow, underflow, or invalid writes.
**Independent test**: Seed a product at quantity 5 and independently verify successful,
boundary, and rejected adjustments.

- [ ] T021 [P] [US2] Write `tests/unit/stock.test.js` for positive integer adjustments, increase/decrease results, exact-zero reduction, 1,000,000 maximum, overflow/underflow, and unchanged rejected state. (FR-007, FR-009; US2-A1 through A6)
- [ ] T022 [P] [US2] Write `tests/api/stock.test.js` for `POST /products/{id}/increase` and `POST /products/{id}/decrease`, valid response objects, missing IDs, invalid quantities, and `409 INSUFFICIENT_STOCK`. (FR-005, FR-007, FR-014, FR-015; US2-A1 through A6)
- [ ] T023 [US2] Implement queued increase and decrease rules in `src/inventory.js`: accept integer amounts 1-1,000,000, reject resulting quantities above 1,000,000 or below zero, and leave rejected inventory untouched. (FR-007, FR-009, FR-012; US2-A1 through A6)
- [ ] T024 [US2] Implement both stock-adjustment routes in `src/routes.js` with the approved request fields, statuses, and deterministic error mapping. (FR-007, FR-014, FR-015; US2-A1 through A6)
- [ ] T025 [US2] Run the focused application cases in `tests/unit/stock.test.js` and `tests/api/stock.test.js`; verify all US2 scenarios without invoking the independent harness. (FR-016; US2-A1 through A6)

## Phase 5: User Story 4 - Preserve Inventory Through Failures and Restarts (P1)

**Goal**: Preserve approved persistence guarantees and serialize overlapping operations in one instance.
**Independent test**: Use an isolated file and product fixture to verify restart,
concurrency, rejected mutations, and failures before, during, and after replacement.

- [ ] T026 [P] [US4] Write `tests/persistence/restart.test.js` for successful registration and stock changes across normal restart under ordinary successful persistence without later compromising uncertainty; first-use absence and fresh-process absence without prior evidence as empty; and malformed, schema-invalid, or unreadable existing files as errors without reset. (FR-010, FR-011; US4-A1, A4, A6)
- [ ] T027 [P] [US4] Write `tests/api/concurrency.test.js` for overlapping +2/+3 increments from 5, competing -4 reductions from 5, no partial reads during mutations, failed-operation queue recovery, and unchanged invalid mutations; verify serial outcomes and no lost acknowledged updates under ordinary successful persistence. (FR-009, FR-012; US4-A2, A3, A5)
- [ ] T028 [P] [US4] Write `tests/persistence/failure.test.js` for failed temporary writes and pre-replacement failures returning `500 STORAGE_ERROR` and preserving bytes or absence; replacement errors or uncertainty returning `500 STORAGE_ERROR`; reopening and syntax/schema validation; known-unexpected missing, unreadable, malformed, and schema-invalid inventory; and observable schema-valid state after recovery, including new values after a reported error following successful replacement. Include FR-010 fixtures with unknown or missing required root and product properties after uncertainty, returning `500 STORAGE_ERROR` for applicable requests subject to documented error precedence. Schema-valid logically incomplete inventory may remain undetected and served; do not require its detection for PASS. (FR-009 through FR-011, FR-014; US4-A4, A5)
- [ ] T029 [US4] Verify `src/inventory.js` and `src/persistence.js` satisfy T026-T028: one-instance serialization, no lost acknowledged updates or partial reads during mutations, acknowledgement only after persistence, safe temp cleanup, live-state reload and syntax/schema validation after uncertain failure, and no in-place fallback. Preserve the approved post-uncertainty completeness and durability limitations. (FR-009 through FR-012; US4-A1 through A6)
- [ ] T030 [US4] Create `tests/persistence/replacement.test.js`, then execute applicable checks for the approved persistence and concurrency guarantees on the initial Windows local filesystem, including absent and existing targets, pre-replacement preservation, acknowledgement and qualified restart, uncertain-outcome handling and validation, and coordinated mutations; record target, platform evidence, results, and limitations in `evidence/filesystem-verification.md`. Do not assume universal Windows NTFS atomicity; fault injection or stress tests alone do not prove atomicity. Unconditional complete-old-or-new-file atomicity is not required. Failed or unavailable checks required for the declared supported target block automated PASS. Additional filesystems require equivalent verification only if support is subsequently introduced. (FR-010 through FR-012; US4-A1 through A4, A6)
- [ ] T031 [US4] Run `tests/persistence/restart.test.js`, `tests/persistence/failure.test.js`, and `tests/api/concurrency.test.js` against isolated paths; verify US4 without invoking the independent harness. (FR-016; US4-A1 through A6)

## Phase 6: User Story 3 - Identify Products to Restock (P2)

**Goal**: Return precisely the products at or below threshold in the same list order.
**Independent test**: Seed products below, equal to, and above thresholds, including
`0/0`, and verify membership and ordering.

- [ ] T032 [P] [US3] Write `tests/unit/low-stock.test.js` for `quantity <= reorderThreshold`, equality, `0/0`, exclusion above threshold, empty result, and ASCII ID ordering. (FR-006, FR-008; US3-A1 through A3)
- [ ] T033 [P] [US3] Write `tests/api/low-stock.test.js` for `GET /low-stock`, exact product objects, empty array, membership, and order consistent with `GET /products`. (FR-006, FR-008, FR-015; US3-A1 through A3)
- [ ] T034 [US3] Implement low-stock filtering and the `GET /low-stock` route in `src/inventory.js` and `src/routes.js`, reusing the approved ordering and response handling; run `tests/unit/low-stock.test.js` and `tests/api/low-stock.test.js` to verify US3. (FR-006, FR-008, FR-015, FR-016; US3-A1 through A3)

## Phase 7: Initial Snapshot, Validation, Repairs, and Human Review

**Hard sequence**: Finish the first production implementation and application tests
before T035; freeze the independent harness and record its hash in T008 before its first
execution against production. No harness-driven repair may precede T035 and the genuine
initial harness run in T036.

- [ ] T035 Preserve the complete first AI-generated production implementation, manifest, and lock in an immutable snapshot referenced by `evidence/initial-implementation.md`, including source identity and content hashes; exclude secrets and live inventory. (FR-018)

**Mandatory human checkpoint**: Immediately after T035, stop implementation automation.
Do not execute T036-T040 without explicit human authorization to proceed.

- [ ] T036 Verify the executed production files match the T035 snapshot hashes, then independently verify from that snapshot that the reserved temporary namespace belongs exclusively to inventory persistence before injecting faults. Run `npm test` and the frozen `validation/harness/run.js` against that implementation on the actual target; verify the intended fault hooks intercept the associated production filesystem operations and do not intercept unrelated operations. Report unverifiable namespace ownership or hooks as unavailable, not PASS, and preserve T030's approved-guarantee verification status and platform limitations, commands, tool versions, exit codes, test counts, raw results, failure feedback, and unavailable checks under `evidence/initial-results/` without overwriting them. (FR-016 through FR-018)
- [ ] T037 Analyze genuine initial results and record each failure, affected requirement, feedback, and proposed corrective action in `evidence/feedback.md`; if no failures exist, explicitly record that no repair is needed. (FR-016 through FR-018)
- [ ] T038 Make only traceable corrective changes to the affected `src/`, `tests/`, or independently approved `validation/harness/` files; link each change to T037 in `evidence/corrections.md`, preserve prior versions and rationale, and never weaken approved requirements, tests, or harness checks to obtain PASS. For any harness correction, preserve the previous harness version and an independently documented rationale; do not change expected results merely to match observed production behavior. (FR-016 through FR-018)
- [ ] T039 Re-run `npm test`, `validation/harness/run.js`, and applicable T030 approved-guarantee checks in `tests/persistence/replacement.test.js` against the final implementation; preserve distinct final results, platform limitations, and hashes of the final production implementation and executed harness version in `evidence/final-results/`. Missing tools, blocked audits, or any failed or unavailable required checks, including T030 checks for the declared supported target, MUST NOT be reported as automated PASS. (FR-010 through FR-018)
- [ ] T040 After T039, have the student review the approved specification, initial/final results, corrections, security findings, and limitations; record dated ACCEPT or REJECT and rationale in `evidence/human-review.md`. ACCEPT requires automated PASS; on failed or unavailable checks the student may REJECT, but acceptance MUST remain blocked. (FR-017, FR-018)

## Dependencies & Execution Order

### Phase dependencies

1. T001 precedes application setup; T002 and T003 can run in parallel after T001.
2. T004-T006 and T009-T011 are independently authorable after setup; T007 follows
   T004-T006, and T008 reviews and freezes the harness and records its hash after T007
   and before production implementation and its first execution against production.
   No harness execution against production is allowed until T035 and explicit human authorization.
3. T012-T015 follow T008 and their corresponding foundation tests. T013 and T014 provide the
   persistence and queue required for story implementations.
4. US1 follows the foundation; US2 follows the foundation and US1's registration support.
   US4 follows US1 and US2 for end-to-end checks; US3 follows US1 for listing and may
   use isolated fixtures. Shared edits to `src/inventory.js` and `src/routes.js` MUST be
   serialized even where test authoring is parallel.
5. T035 requires the complete initial implementation across US1, US2, US4, and US3,
   their application tests, and the frozen harness reference T008. Stop immediately after
   T035; explicit human authorization is required before T036-T040. After authorization,
   T036 → T037 → T038 → T039 → T040 is mandatory. T038 records a no-repair outcome if
   appropriate.

### Parallel opportunities

- Setup: T002 and T003.
- Foundation: T004-T006 and T009-T011 write distinct files; T007 waits for T004-T006.
- US1: T016 and T017; US2: T021 and T022; US4: T026-T028; US3: T032 and T033.
- These are test-authoring opportunities, not permission to run the independent harness
  before T035. Shared production files and evidence steps remain sequential.

## Implementation Strategy

Start with US1 as the smallest useful increment, then implement US2 and US4 (both P1),
followed by US3 (P2). US1 is an incremental checkpoint, not a release or substitute for
the full approved scope. Each story uses isolated fixtures for its independent test.
The first-generation snapshot is taken only after all four stories are implemented and
before any harness-driven repair. Final acceptance requires the full evidence sequence,
required checks, and student review.

## Requirement and Acceptance Traceability

| Requirement | Implementation / validation tasks | Acceptance scenarios |
|---|---|---|
| FR-001 | T004, T016-T020 | US1-A1, A2 |
| FR-002 | T004, T009, T012, T016-T019 | US1-A2, A5 |
| FR-003 | T004, T009, T012, T016-T019 | US1-A5, A7 |
| FR-004 | T004, T009, T012, T016-T019 | US1-A5, A6 |
| FR-005 | T004, T017-T019, T022 | US1-A1, A3 |
| FR-006 | T004, T017-T019, T032-T034 | US1-A4; US3-A2 |
| FR-007 | T004, T009, T012, T021-T024 | US2-A1 through A6 |
| FR-008 | T004, T032-T034 | US3-A1 through A3 |
| FR-009 | T005, T010, T013-T014, T016, T018, T021, T023, T027-T029 | US1-A2, A5-A7; US2-A3-A6; US4-A5 |
| FR-010 | T005, T010, T013, T026, T028-T031 | US4-A1, A4, A6 |
| FR-011 | T005-T006, T010, T013-T014, T026, T028-T031 | US4-A4, A5, A6 |
| FR-012 | T005, T014, T023, T027-T031 | US4-A2, A3 |
| FR-013 | T004-T005, T014-T015 | US1-A4; US3-A2; US4-A4, A6 |
| FR-014 | T004-T005, T009, T011-T012, T015, T019, T022, T024, T028 | US1-A5-A7; US2-A4; US4-A4, A5 |
| FR-015 | T004, T011, T015, T017, T019, T022, T024, T033-T034 | US1-A1-A4; US2-A1-A6; US3-A1-A3 |
| FR-016 | T001, T004-T011, T020, T025, T031-T033, T036-T039 | US1-A1-A7; US2-A1-A6; US3-A1-A3; US4-A1-A6 |
| FR-017 | T001-T003, T007, T036-T040 | Quality and student review gate |
| FR-018 | T003, T008, T035-T040 | Evidence and governance gate |

## Pending Execution Decisions and Gates

- The initial Windows local filesystem and its applicable approved persistence and
  concurrency guarantees must be identified and verified in T030; simulated faults alone
  do not prove universal atomicity, which is not a required guarantee.
- `npm audit` sends dependency metadata to the configured registry. Permission for this
  disclosure and availability of the selected tools must be determined at execution;
  otherwise record the audit or tool as unavailable and block automated PASS.
- Final acceptance is the student's decision after all required checks pass; crash and
  power-loss durability and multi-instance coordination remain outside approved scope.
