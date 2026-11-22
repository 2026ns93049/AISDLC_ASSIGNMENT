<!--
Sync Impact Report
Version change: 3.0.0 -> 4.0.0
(incompatible amendment approved on 2026-11-22).
Modified principle: III. Data Integrity and Persistence.
Student decision: Option C, a reduced completeness guarantee, explicitly approved on
  2026-11-22.
Impact: After an uncertain replacement failure, a schema-valid but logically incomplete
  file may remain undetected and be served. Syntax and schema validation cannot prove
  logical completeness; detectable storage and validation errors remain errors. Recovery
  of previously acknowledged data after a later uncertain replacement failure is not
  guaranteed.
Rationale: Logical completeness cannot be established by structural validation alone.
Unchanged principles: I, II, IV, V, and VI. No sections added or removed.
Previous amendments: 2.0.0 allowed the persisted file to be invalid or partial after an
  uncertain replacement failure while requiring validation before subsequent requests;
  3.0.0 qualified determinism by narrowly defined recovery/knowledge state.
Downstream synchronization required and pending human review: the specification and
  requirements checklist, plan, research, data model, REST contract, quickstart, and
  tasks. Reconcile completeness and failure guarantees, acceptance scenarios, independent
  harness checks, and the filesystem verification gate before implementation; do not
  silently weaken approved requirements or checks.
Template impact: no templates changed or identified as requiring changes for this amendment.
-->

# Part 1A: Mini Inventory Tracker Constitution

## Core Principles

### I. Simplicity and Modularity

- The application MUST separate REST API handling, input validation, inventory business
  logic, and persistence so each responsibility can be tested independently.
- Dependencies and abstractions MUST have a documented need; the simplest solution that
  satisfies the approved requirements SHOULD be preferred.
- The project MUST NOT include a frontend, authentication, an external database, supplier
  management, or billing.

### II. Deterministic Behaviour

- Identical request inputs, persisted inventory state, and relevant application
  recovery/knowledge state MUST produce identical results, including validation decisions,
  error responses, listing order, generated identifiers, and resulting state.
- Relevant recovery/knowledge state MUST be limited to documented facts about whether the
  inventory file existed or was successfully replaced within the current application
  instance and whether a replacement outcome is uncertain. It MUST change deterministically
  based on observed inventory and documented storage outcomes. Behaviour MUST NOT depend
  on unrecorded randomness, timestamps, or other environmental variation.
- Product identifiers MUST be unique among persisted products. Identifier generation and
  collision handling MUST be documented and tested.
- Product listings MUST use a documented, stable ordering with a deterministic tie-breaker.

### III. Data Integrity and Persistence

- Stock quantities and reorder thresholds MUST be nonnegative integers. Stock reductions
  MUST NOT result in negative inventory.
- Invalid or rejected operations MUST leave the persisted inventory file's existence and
  bytes unchanged. If persistence fails before replacement begins, the existing inventory
  file MUST remain byte-for-byte unchanged.
- A persistence failure MUST be reported. If replacement reports an error or its outcome
  is uncertain, the application MUST return HTTP 500 with `STORAGE_ERROR` and MUST NOT
  report the mutation as successful.
- Before serving subsequent inventory requests after an uncertain replacement failure,
  the application MUST reopen and validate persisted inventory for JSON syntax and
  inventory schema. Unexpectedly missing, unreadable, malformed, or schema-invalid
  persisted inventory MUST produce `STORAGE_ERROR` and MUST NOT be treated as empty
  inventory. A missing file with no evidence of prior persisted inventory MUST be treated
  as empty inventory.
- After an uncertain replacement failure, the persisted file itself is NOT guaranteed to
  contain the complete old or new state; it may be invalid or partial. JSON syntax and
  inventory-schema validation cannot prove logical completeness: a structurally valid but
  logically incomplete persisted file may remain undetected and may subsequently be served.
  These limitations MUST be explicitly documented. Crash and power-loss recovery are not
  guaranteed.
- Mutations MUST be serialized or otherwise coordinated so concurrent requests cannot
  violate inventory invariants or lose successfully acknowledged updates. Single-instance
  behaviour MUST remain deterministic.
- Persisted inventory MUST be validated. Successful mutations MUST be acknowledged only
  after successful persistence. Under ordinary successful persistence, successfully
  acknowledged mutations MUST survive a normal application restart, provided no subsequent
  uncertain replacement failure has compromised the persisted file. Recovery of previously
  acknowledged data after a later uncertain replacement failure is not guaranteed.
  Persistence behaviour and failure guarantees MUST be documented and tested.
- Persistence MUST NOT require a database or an additional recovery journal. Universal
  atomic replacement on Windows NTFS or any other filesystem MUST NOT be assumed without
  supporting evidence.

### IV. REST API Consistency

- Every endpoint MUST have documented JSON request and response contracts, including field
  types, validation rules, and success and error responses.
- HTTP status codes and a consistent JSON error format MUST be documented and applied
  consistently for equivalent conditions.
- All entry points MUST apply the same validation and inventory business rules.

### V. Testing, Security, and Quality

- All external inputs MUST be validated. Malformed JSON and filesystem errors MUST produce
  controlled errors without exposing secrets or internal filesystem details to clients.
- Secrets and credentials MUST NOT be committed.
- Tests MUST be derived from approved specifications and cover unit behaviour, API
  contracts, persistence across restarts, boundaries, and negative paths. They MUST cover
  rejected mutations, insufficient stock, malformed JSON, and persistence failures.
- Before delivery, the project MUST run a static check, a dependency security check, and
  a secret scan. Results and any unresolved findings or unavailable checks MUST be
  documented; unavailable checks MUST NOT be reported as passing.

### VI. Harness Independence and AI Governance

- An independent validation harness MUST be maintained separately from production logic;
  its expected results MUST derive from approved requirements rather than implementation
  behaviour. Harness checks MUST remain independently runnable.
- The initial AI-generated implementation MUST be preserved before harness-driven
  repairs. Genuine initial validation results, feedback, corrective changes, and final
  results MUST also be preserved with traceable links between them.
- AI-generated production code MUST NOT weaken tests, acceptance criteria, or harness
  checks to obtain PASS. A justified change to a requirement or check MUST follow the
  documented approval process and MUST NOT erase prior results.
- An automated PASS MUST be followed by human review before acceptance. Remaining
  limitations and unresolved failures MUST be disclosed.

## Scope and Technical Constraints

- Part 1A MUST be a small Node.js REST API for a single inventory operator, with local
  JSON-file persistence. It MUST NOT require an external database or service to operate.
- The approved specification MUST define the API contracts, identifier strategy, listing
  order, input limits, and persistence failure guarantees before implementation.
- The approved workflow MUST identify the independent harness tooling and human
  review/approval ownership before implementation.

## Development and Validation Workflow

- Requirements, acceptance criteria, tests, harness checks, changes, and validation results
  MUST be traceable to one another. Changes to behaviour MUST update the corresponding
  contracts and documentation.
- Before acceptance, the required tests and harness MUST run against the delivered
  implementation; failures MUST be reported rather than treated as PASS.
- Human review MUST consider the approved requirements, initial and final results,
  corrective changes, security findings, and disclosed limitations.

## Governance

This constitution takes precedence over conflicting project templates and practices.
Compliance MUST be checked during specification, planning, implementation, and review;
any exception MUST be documented and approved by the designated project owner before
acceptance.

Amendments MUST document the proposed change, rationale, impact, and any migration or
follow-up work, and MUST be approved by the designated project owner. The constitution
MUST use semantic versioning: MAJOR for incompatible principle removals or redefinitions,
MINOR for new principles or materially expanded requirements, and PATCH for clarifications
or non-semantic corrections. Each amendment MUST update the version and amendment date
and retain the original ratification date.

**Version**: 4.0.0 | **Ratified**: 2026-11-21 | **Last Amended**: 2026-11-22
