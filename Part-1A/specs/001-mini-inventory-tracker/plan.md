# Implementation Plan: Part 1A Mini Inventory Tracker

**Branch**: `master` (current Git branch; Spec Kit feature: `001-mini-inventory-tracker`) | **Date**: 2026-11-21 | **Spec**: [spec.md](./spec.md)

**Input**: Student-approved amended feature specification and constitution v4.0.0.

## Summary

Implement the six approved REST operations as a small, single-instance Node.js and
Express service. Separate HTTP handling, validation, inventory rules, and local JSON
persistence. Serialize state-dependent operations and replace the complete inventory
file rather than writing it in place. Validate the delivered implementation with
specification-derived application tests and a separately maintained black-box harness;
preserve the initial implementation and genuine validation evidence before any
harness-driven repairs.

## Technical Context

**Language/Version**: JavaScript, CommonJS, Node.js 24 LTS.
**Primary Dependencies**: Express 5 for runtime; ESLint for static checks. Pin resolved
versions in the future package lock; use the built-in Node.js test runner and HTTP client.
**Storage**: One local JSON inventory file; same-directory temporary file and replacement.
**Testing**: `node:test` and `node:assert/strict`; independent harness uses its own
`node:test` cases and built-in HTTP client, not production modules or application tests.
**Target Platform**: Windows local filesystem initially; other local filesystems only after
the approved persistence and concurrency guarantees are verified there.
**Project Type**: Single-instance REST service; no frontend or external database.
**Performance Goals**: No latency or throughput targets are specified; correctness and
serializable updates take priority over throughput.
**Constraints**: Exact approved API, deterministic output and approved persistence
guarantees on supported storage, no crash/power-loss recovery promise, no authentication.
**Scale/Scope**: One operator, one application instance, concurrent requests permitted;
quantity and threshold maximum 1,000,000.

## Constitution Check

*GATE: Pass before Phase 0 research; re-check after Phase 1 design.*

| Principle | Pre-research and post-design assessment |
|---|---|
| I. Simplicity and Modularity | PASS: Four distinct responsibilities, Express as the only planned runtime dependency, and excluded features remain out of scope. |
| II. Deterministic Behaviour | PASS by design under the owner's approved FR-013 interpretation: Identical requests, persisted inventory state, and relevant recovery/knowledge state, with equivalent relevant observed filesystem outcomes and effects, yield identical results. Successful and failed filesystem operations need not yield identical responses; comparisons do not require knowledge of unobservable filesystem effects. This interpretation does not expand recovery/knowledge state, which is limited to documented current-instance file existence or successful replacement and replacement uncertainty, and changes deterministically with observed inventory and storage outcomes. IDs, ordering, and errors are deterministic without clock or randomness dependence. This interpretation neither amends constitution v4.0.0 nor eliminates its acknowledged literal wording ambiguity. |
| III. Data Integrity and Persistence | PASS by design: Bounds, queued operations, pre-replacement protection, validation after uncertainty, qualified restart durability, and the approved logical-completeness limitation are planned. Required guarantees remain subject to verification. |
| IV. REST API Consistency | PASS by design: The approved specification defines exact statuses and response shape; [contracts/rest-api.md](./contracts/rest-api.md) MUST remain consistent with it. |
| V. Testing, Security, and Quality | PASS by design: Required test categories, input validation, safe errors, ESLint, dependency audit, and local secret scan are planned; no checks have run yet. |
| VI. Harness Independence and AI Governance | PASS by design: Separate harness, spec-derived expectations, preserved initial and final evidence, student review, and explicit failure/limitation reporting. |
| Governance | PASS: Specification is approved by the student; harness tools and reviewer are identified. Actual implementation, verification, and approval remain future gates. |

No constitutional exception is proposed. A planned PASS is not a claim that the
application or harness has been implemented or verified. The specification, requirements
checklist, plan, research, data model, REST contract, quickstart, and tasks have subsequently
been updated or reviewed against constitution v4.0.0. These artifacts MUST remain synchronized
with approved requirements; subsequent amendments require appropriate consistency review.
This plan does not change the existing execution sequence.

## Project Structure

### Documentation (this feature)

```text
specs/001-mini-inventory-tracker/
  spec.md
  plan.md
  research.md
  data-model.md
  contracts/rest-api.md
  quickstart.md
  checklists/requirements.md
```

### Source Code (project root; planned, not created)

```text
Part-1A/
  package.json and package-lock.json
  src/
    server.js              # startup and configuration
    app.js                 # Express application and error mapping
    routes.js              # six approved operations
    validation.js          # request and persisted-data validation
    inventory.js           # inventory rules and serialized operations
    persistence.js         # local JSON reads and candidate replacement
  tests/                   # application unit and integration tests
  validation/harness/      # independent black-box cases and fault-injection helper
  evidence/                # future snapshots, results, feedback, changes, review
```

**Structure Decision**: One project rooted at `Part-1A`. `tests/`, the independent
`validation/harness/`, and `evidence/` have different purposes and MUST remain separate.
The inventory location is configurable for isolation; a default local path is chosen at
implementation. Runtime inventory, temporary files, and sensitive raw evidence MUST NOT
be committed. The tree describes future artifacts only; none are created by this plan.

## Design and Execution Approach

1. **HTTP and validation**: Express routes enforce the approved content-type, parsing,
   validation, storage, existence/duplicate, and business-rule order. One central mapping
   emits the documented JSON error envelope and status with fixed client-safe messages.
   The JSON parser's default size limit MUST NOT introduce an undocumented rejection of
   otherwise valid requests; request-size risk is disclosed in the validation evidence.
2. **Inventory rules**: Validate IDs as 1-64 allowed ASCII characters without
   normalization; count Unicode scalar values for names and reject unpaired surrogates.
   Validate integers and boundaries explicitly. Sort IDs with ASCII code-point comparison,
   never locale-dependent collation. Low-stock filtering uses `quantity <= reorderThreshold`.
3. **Serialized state transitions**: A single instance owns one operation queue; reads and
   mutations enter it so reads do not expose partial updates while mutations are in progress.
   Concurrent requests cannot lose acknowledged updates or violate inventory invariants;
   under ordinary successful persistence, outcomes follow a serial order. Within a mutation,
   read and validate persisted state, apply existence/duplicate and stock rules,
   then persist the complete candidate. Invalid operations return before any write,
   preserving file existence and bytes. A rejected operation MUST NOT poison the queue.
   The post-uncertainty limitation below applies to subsequent reads.
4. **Persistence**: A missing file is treated as empty inventory when there is no evidence of
   prior persisted inventory. In the current instance, a file known to have existed or
   been successfully replaced is unexpectedly missing if absent, including after an
   uncertain replacement failure; return `STORAGE_ERROR`. A fresh process without
   persistent evidence cannot distinguish first use from unexpected deletion; both are
   treated as empty.
   Write the entire candidate JSON to a unique temporary file in the same directory using
   exclusive creation; close the write, then replace the target by same-directory rename.
   For a live inventory basename, reserve `.<basename>.inventory-tmp-<digits>.tmp` in
   that directory exclusively for its inventory temporary files, where `<digits>` is a
   nonempty sequence of ASCII decimal digits. Each temporary filename remains unique;
   unrelated files and operations MUST NOT use this inventory-specific namespace.
   Do not truncate or write the live file in place. Return success only after replacement
   succeeds. Under ordinary successful persistence, acknowledged mutations survive a
   normal restart provided no later uncertain replacement failure has compromised the file.
   A failure before replacement begins returns `500 STORAGE_ERROR` and leaves existing
   inventory bytes unchanged, or leaves an absent file absent. If replacement reports an
   error or its outcome is uncertain, return `500 STORAGE_ERROR`, never success, and do
   not claim rollback or a complete old-or-new file. Reload the live file for the next
   inventory request rather than using a possibly stale cache; after uncertainty, reopen
   and validate JSON syntax and inventory schema before serving data. Unexpectedly missing,
   unreadable, malformed, or schema-invalid inventory produces `STORAGE_ERROR` and is not
   reset to empty. Schema-valid but logically incomplete inventory may remain undetected
   and be served; syntax and schema validation cannot establish logical completeness.
   Previously acknowledged data may not be recoverable after a later uncertain replacement
   failure. Remove only the operation's own temporary file when safe; report cleanup
   errors locally, not to clients.
5. **Filesystem gate**: Same-directory rename is the intended commit point, not a universal
   proof of atomic replacement. The initial target is the Windows local filesystem used
   for this assignment. Verify the remaining approved persistence and concurrency guarantees
   on that target, including absent and existing targets, and document platform evidence
   and limitations. Additional filesystems require equivalent verification only if support
   for them is subsequently introduced; unsupported or untested filesystems are not
   automatically in the initial acceptance scope. Fault injection or stress tests alone
   do not prove atomicity; universal Windows NTFS or other filesystem atomicity MUST NOT
   be assumed. Do not silently fall back to in-place writes. Failed or unavailable checks
   required for the declared supported target block automated PASS; proof of an
   unconditional complete-old-or-new-file guarantee is not required. Crash and power-loss
   recovery are not guaranteed.
6. **Security**: Do not add authentication or expose internal paths. Do not commit
   credentials or live inventory. Keep local fault-injection controls outside the public
   HTTP API and use only isolated synthetic test data.

## Validation and Evidence Strategy

| Requirement trace | Required verification |
|---|---|
| FR-001-004, FR-007-009 | Unit and black-box cases for duplicate/case-sensitive IDs, name Unicode and whitespace, 0/1/1,000,000/1,000,001, stock underflow/overflow, and byte-for-byte unchanged rejected mutations. |
| FR-005-006, FR-008, FR-013 | All six API operations, empty/missing responses, `A`/`a`/`b` ordering, low-stock equality and zero, and identical responses and resulting state for identical requests against identical persisted and relevant recovery/knowledge states with equivalent relevant observed filesystem outcomes and effects. Do not require identical responses when filesystem outcomes differ or knowledge of unobservable filesystem effects. |
| FR-010-012 | Verify acknowledged mutations across normal restart without later compromising uncertainty; overlapping increments and competing decrements; first-use and known-unexpected absence, including the fresh-process limitation. Inject failures before, during, and after replacement: check unchanged existence and bytes before replacement, `500 STORAGE_ERROR` on failures, and reopening and syntax/schema validation after uncertainty. Check known-unexpected missing, unreadable, malformed, and schema-invalid errors; check observable state for readable schema-valid fixtures, including logically incomplete fixtures without requiring their detection, and the new values after a reported error following successful replacement. |
| FR-014-015 | Exact statuses, envelope, body fields, content type, malformed JSON, unknown fields, precedence, and no filesystem details. |
| FR-016-018 | Independent harness execution; ESLint, `npm audit`, local Gitleaks scan; immutable first snapshot, genuine initial/final results, feedback and repairs; student ACCEPT/REJECT after automated PASS. |

**Harness independence**: The harness lives separately, starts the service as a child
process with an isolated inventory path, and issues HTTP requests with its own
spec-derived fixtures and expected results. It MUST NOT import production validators,
business logic, persistence helpers, or application test assertions. A harness-owned
preload/fault helper may intercept only filesystem operations attributable to the configured
isolated live inventory and its associated same-directory temporary inventory files,
including their file handles, temporary-file creation, writing and cleanup,
replacement/rename calls involving the associated temporary source and live destination,
and filesystem operations for reopening and validation after uncertainty. The harness
MUST establish and verify file association using the configured live path, its reserved
namespace, and tracked inventory temporary files and handles; sharing the inventory
directory alone is insufficient. Verify the namespace's exclusive inventory ownership
with synthetic targets before freeze and against the T035 snapshot and production
operations in T036. If ownership or an intended hook cannot be verified, report the
check as unavailable and do not report PASS. It MUST NOT intercept unrelated filesystem
activity. The helper injects
deterministic failures before, during, and after replacement; it MUST NOT add routes or
modify production files. The harness MUST verify its hook actually fired and
label simulated faults as such. Application unit tests may additionally inject a
persistence adapter. Harness expectations are derived from approved FRs and scenarios.
An independent harness runner MUST execute its API/persistence cases and collect the
static, dependency audit, and secret-scan outcomes, including exit codes and unavailable
checks; it MUST NOT convert an unavailable or failed check into PASS. The runner MUST
skip the registry audit and report it unavailable unless disclosure is permitted.

**Evidence sequence**:

1. Independently define and preserve harness checks and their requirement mapping; record
   the versions of the specification and harness used.
2. Preserve the first AI-generated production implementation, including its dependency
   manifest and lock, in an identifiable immutable snapshot before any harness-driven
   repairs. Record its reference and content hash; do not capture secrets or live data.
   Immediately after T035, automation MUST stop for a mandatory human checkpoint;
   T036-T040 MUST NOT execute without explicit human authorization.
3. Run the initial harness and checks against that snapshot. Preserve actual commands,
   environment/tool versions, exit codes, test counts, output, failure feedback, and
   explicit unavailable checks; do not manufacture or overwrite results.
4. Preserve a traceable change record linking each correction to its failure and the
   initial snapshot. Never weaken approved requirements, tests, or harness to obtain PASS.
   Independently approved check corrections retain both versions and their rationale.
5. Re-run all required checks against the final implementation and preserve final results
   separately. Automated PASS requires every required check to run and pass; missing
   tools, blocked scans, and failed or unavailable required filesystem checks are not PASS.
6. After automated PASS, the student reviews the spec, both runs, changes, security
   findings, and limitations, and records ACCEPT or REJECT with date and rationale.

Keep genuine raw outputs in access-controlled local evidence storage; avoid secrets and
personal data, and do not commit sensitive raw material. If a report requires redaction,
label the redacted copy and preserve a safe reference to the original. `npm audit`
submits dependency metadata to the configured registry; use it only where that disclosure
is permitted, otherwise record the check as unavailable, never as passed.

## Complexity Tracking

No constitutional violations or extra architecture layers are proposed.
