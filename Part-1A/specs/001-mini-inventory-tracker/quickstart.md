# Quickstart and Validation: Part 1A Mini Inventory Tracker

This is a future validation guide. The application, package scripts, harness, and evidence
locations do not exist yet; do not interpret these commands as already executed.
Use the approved [specification](./spec.md) and [REST contract](./contracts/rest-api.md)
as the source of expected behavior.

## Prerequisites and setup

- Node.js 24 LTS and npm; Gitleaks available locally for secret scanning.
- The initial Windows local filesystem used for this assignment; verify the approved
  persistence and concurrency guarantees there and document platform limitations.
  Failed or unavailable required checks prevent automated PASS. Additional filesystems
  require equivalent verification only if support is subsequently introduced. Universal
  atomic replacement is not assumed; crash and power-loss recovery are not guaranteed.
- From the `Part-1A` project root, after implementation creates and locks dependencies,
  run `npm ci`. This contacts the configured package registry.
- Run against a fresh, isolated inventory location with synthetic data. Configure the
  inventory path and port through the future application's startup configuration; never
  point validation at live inventory.

## Future commands

The implementation must supply the named npm scripts and harness files; these are
planned interfaces, not existing commands.

**Mandatory human checkpoint**: Immediately after T035 preserves the first-generation
implementation snapshot, automation MUST stop. T036-T040 MUST NOT execute without
explicit human authorization.

```powershell
npm test
node validation\harness\run.js
```

The harness runner executes its independent `node:test` cases and collects `npm run lint`,
`npm audit`, and `gitleaks dir --redact .` results. `npm audit` sends dependency metadata
to the configured registry; the runner MUST skip it unless disclosure is permitted. If
disclosure is not permitted, or a required tool is unavailable, record the check as
unavailable and do not report an automated PASS.

## End-to-end scenarios

The independent harness MUST start and stop its own service against its isolated file,
check process readiness, and clean up only its own resolved temporary paths.

1. Register `A-1` with zero quantity and threshold, expect `201` only after successful
   persistence, retrieve it, then restart normally and retrieve the same values under
   ordinary successful persistence with no later compromising uncertain failure.
2. Register `b`, `A`, and `a`; full and qualifying low-stock lists must use `A`, `a`, `b`
   order. Test threshold equality and the `0/0` case.
3. Increase and decrease valid stock, including an exact reduction to zero; test a
   reduction beyond stock and an increase beyond 1,000,000. Rejections must leave file
   bytes and existence unchanged.
4. Submit duplicate IDs, invalid ID/name/number fields, unknown fields, malformed JSON,
   and unsupported media types; verify exact documented status and error code without
   internal paths, and unchanged file existence and bytes.
5. Submit overlapping increments and competing decreases, then verify the final result
   matches a valid serial order and no successful update is lost under ordinary successful
   persistence.
6. Independently inject failures before, during, and after replacement. Before replacement,
   verify `500 STORAGE_ERROR` and unchanged existing bytes or continued file absence.
   For a replacement error or uncertain outcome, verify `500 STORAGE_ERROR`, never success,
   and that subsequent inventory requests reopen the file and validate JSON syntax and
   inventory schema before serving data. Verify known-unexpected missing, unreadable,
   malformed, and schema-invalid inventory produces `STORAGE_ERROR`, not empty inventory.
   For FR-010, also check persisted fixtures with unknown root or product properties and
   missing required properties at either level, including after uncertainty; applicable
   inventory requests return `500 STORAGE_ERROR` subject to documented error precedence.
   After a reported error following successful replacement, verify that a fresh lookup
   returns the new values when the inventory remains valid.
7. Verify a missing file with no evidence of prior persisted inventory is treated as empty.
   A file known by the current instance to have existed or been successfully replaced
   must instead produce `STORAGE_ERROR` if missing. A fresh process without persistent
   evidence cannot distinguish first use from unexpected deletion; both are treated as empty.
8. Repeat identical requests against identical persisted and relevant recovery/knowledge
   states and verify identical responses and resulting state. After uncertainty, a schema-valid
   but logically incomplete file may remain undetected and be served; validation cannot prove
   logical completeness. Check the observable state of such fixtures without requiring
   detection for PASS. Previously acknowledged data may not be recoverable after a later
   uncertain replacement failure.

Independently prepare and freeze the harness and its requirements mapping, then preserve
the first AI-generated implementation before harness execution against production or
harness-driven repairs. After the T035 checkpoint and explicit authorization, run the initial
harness and checks, preserve the genuine results and feedback, record corrective changes,
rerun required checks, and preserve final results and the student's final ACCEPT/REJECT
review as described in [plan.md](./plan.md). All validation must use approved requirements
as its oracle; no check may be weakened to obtain PASS.
