<!--
Sync Impact Report
Version change: unversioned scaffold -> 1.0.0 (initial adoption)
Modified principles: none; the scaffold contained placeholders only.
Added principles:
- I. Simplicity and Modularity
- II. Deterministic Behaviour
- III. Data Integrity and Persistence
- IV. REST API Consistency
- V. Testing, Security, and Quality
- VI. Harness Independence and AI Governance
Added sections: Scope and Technical Constraints; Development and Validation Workflow;
  populated Governance.
Removed sections: none; placeholder headings were replaced.
Template impact: plan, specification, and task templates remain unchanged. The task template
  describes tests as optional; this constitution requires them and takes precedence.
Deferred decisions: API contracts, identifier generation, listing order, validation limits,
  harness tooling, and review/approval ownership must be specified before implementation.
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

- Identical valid inputs and persisted state MUST produce identical results, including
  generated identifiers and resulting state. Behaviour MUST NOT depend on unrecorded
  randomness, timestamps, or other environmental variation.
- Product identifiers MUST be unique among persisted products. Identifier generation and
  collision handling MUST be documented and tested.
- Product listings MUST use a documented, stable ordering with a deterministic tie-breaker.

### III. Data Integrity and Persistence

- Stock quantities and reorder thresholds MUST be nonnegative integers. Stock reductions
  MUST NOT result in negative inventory.
- Invalid operations MUST leave persisted data unchanged. A persistence failure MUST be
  reported and MUST NOT leave a partial update visible in the persisted data.
- Mutations MUST be serialized or otherwise coordinated so concurrent requests cannot
  violate inventory invariants or lose successful updates.
- Valid, successfully persisted data MUST survive an application restart. Persistence
  behaviour and failure guarantees MUST be documented and tested.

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

**Version**: 1.0.0 | **Ratified**: 2026-11-21 | **Last Amended**: 2026-11-21
