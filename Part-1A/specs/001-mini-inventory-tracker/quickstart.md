# Quickstart and Validation: Part 1A Mini Inventory Tracker

This is a future validation guide. The application, package scripts, harness, and evidence
locations do not exist yet; do not interpret these commands as already executed.
Use the approved [specification](./spec.md) and [REST contract](./contracts/rest-api.md)
as the source of expected behavior.

## Prerequisites and setup

- Node.js 24 LTS and npm; Gitleaks available locally for secret scanning.
- A tested local filesystem supporting complete same-directory replacement.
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

1. Register `A-1` with zero quantity and threshold, expect `201`, retrieve it, then
   restart the service and retrieve the same values.
2. Register `b`, `A`, and `a`; full and qualifying low-stock lists must use `A`, `a`, `b`
   order. Test threshold equality and the `0/0` case.
3. Increase and decrease valid stock, including an exact reduction to zero; test a
   reduction beyond stock and an increase beyond 1,000,000. Rejections must leave file
   bytes and existence unchanged.
4. Submit duplicate IDs, invalid ID/name/number fields, unknown fields, malformed JSON,
   and unsupported media types; verify exact documented status and error code without
   internal paths.
5. Submit overlapping increments and competing decreases, then verify the final result
   matches a valid serial order and no successful update is lost.
6. Independently inject filesystem failures before replacement and after a completed
   replacement, verifying a controlled `500`, complete old or new JSON, and a fresh
   lookup after recovery. Also verify malformed or unreadable existing files are not reset.

Preserve the first AI-generated implementation before harness-driven repairs, plus
initial and final results, feedback, change references, and the student's final
ACCEPT/REJECT review as described in [plan.md](./plan.md). All validation must use
approved requirements as its oracle; no check may be weakened to obtain PASS.
