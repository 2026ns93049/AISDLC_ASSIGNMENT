# Independent harness reference: T008

Frozen 2026-11-22 before production implementation. The read-only copies in
`harness-frozen/` preserve this version. SHA-256 values below are over the exact
file bytes; compare the runnable files with these values before execution.

| File in `validation/harness/` and `harness-frozen/` | SHA-256 |
|---|---|
| `api.test.js` | `E14E183707C52EACC634C63423F9B9329173DCAFDFD14541E63353F5DE48AEA2` |
| `persistence.test.js` | `7531DBB2B8EA2770B0BE3434BB0D37EC04463356380B7FDD23218C0C37D02CEB` |
| `support.js` | `B1DCB240A16433A20D964BE6BC711C3E9C307B79C7EB7C0BF357BA7824BA0D01` |
| `fault-preload.js` | `7BE565E225C32E82E2ED8BBC974E159693F1370CF5C192ED5F7FCCCD0BDB4BDA` |
| `fault-preload.test.js` | `E5F5990A805AC075DCE18C226C50207161A20C49CA06B0527AE82A75D1367BD1` |
| `run.js` | `3807ACF4B2EAC495B3D9A7617100E865A53156F01502C1E60DA0433BF19EEB12` |

## Requirements and review

- `api.test.js`: FR-001-009 and FR-013-015; six operations, ordering,
  low-stock boundaries, input limits, error envelopes and precedence.
- `persistence.test.js`: FR-009-013 and FR-014; restart, persistence and
  schema fixtures, concurrent serial outcomes, failure injection, uncertainty,
  and rejected-operation preservation. It does not assert logical completeness
  or a universal old/new replacement guarantee.
- `fault-preload.js` and `fault-preload.test.js`: FR-011 and FR-016; isolated
  synthetic fault injection and unrelated-file controls. Namespace ownership
  and actual production hook coverage require independent T036 verification.
- `support.js` and `run.js`: process and HTTP isolation, authorization,
  fail-closed check collection and tool availability reporting. They do not
  import production modules or application test assertions.

The expected results were reviewed against the approved constitution,
specification, REST contract, data model, plan and tasks. A T008 review corrected
the direct-service snapshot guard and enabled independent combined write and
cleanup fault checks. No independent harness case was run against production.

Synthetic verification used Node.js v24.22.3: `node --test
validation/harness/fault-preload.test.js` passed 2 tests, including seven hooks,
combined write/cleanup failures and unrelated-file negative controls.
Harness ESLint passed. Direct-service and runner guards refused execution without
the T035 snapshot. Mocked runner checks verified failed/unavailable checks block
PASS and audit is not run without permission; no actual audit or secret scan ran.

## Outstanding integration limitations

The preload supports the documented subset of promise-based filesystem calls;
other API paths are not verified. T036 must independently verify the namespace
against the snapshot and production operations before setting
`HARNESS_NAMESPACE_VERIFIED=yes`; that flag alone is not proof. Verify every
intended hook and unrelated-operation negative control against production, and
report unverified checks unavailable, never PASS.

The normal-restart case requires a separately verified
`HARNESS_GRACEFUL_STOP` executable. No such executable has been verified here.
On this Windows environment a synthetic detached child had no attachable
console (Windows error 6); this does not establish that another normal-stop
method is unavailable. Do not substitute forced termination for normal restart.
Until a genuine normal-stop method is independently verified, that required check
is unavailable and automated PASS is blocked.

## Approved artifact identity

| Artifact | SHA-256 |
|---|---|
| `.specify/memory/constitution.md` v4.0.0 | `F6E40699BDFD0FE26E038E33C96322025BDFA1B2D28735DF80DF22A382626A23` |
| `specs/001-mini-inventory-tracker/spec.md` | `D7996E1803B2E943D4FD308F3E45B7B7D8D2336740E2ABCB8D93B5594AE9AC15` |
| `specs/001-mini-inventory-tracker/contracts/rest-api.md` | `4FF8576312D2E12C7B15D1FBCD8C30C4A87B84612B634A1E52DF1B8CD63D98C4` |
| `specs/001-mini-inventory-tracker/data-model.md` | `9222839547A8CAC9379DBBFB2FFAB576CB0B5322A6E7B688CC3D7230A8054F04` |
| `specs/001-mini-inventory-tracker/plan.md` | `CBAF877D8AC7C55DF3E192076C0A7070DF9FD4EDBF67619B285F96DD548535B5` |
| `specs/001-mini-inventory-tracker/tasks.md` | `C54A411A52F082C4B194CF8037290BCDF128CD915ECCEFFC02DBBE1A2CB7C4F3` |
