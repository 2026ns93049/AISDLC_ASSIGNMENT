# Research: Part 1A Mini Inventory Tracker

## Runtime and REST

**Decision**: JavaScript with Node.js 24 LTS, Express 5, and CommonJS.

**Rationale**: Express is requested, supports focused middleware and routing, and
requires Node.js 18 or later. Node 24 is an LTS release; the built-in test runner avoids
another test framework. CommonJS makes the separately owned filesystem fault-injection
preload straightforward. Pin actual dependency versions in the future lock file.

**Alternatives considered**: Node's HTTP server avoids Express but conflicts with the
preferred approach; a larger framework adds unnecessary dependencies.

## Persistence and concurrency

**Decision**: Queue all state-dependent requests in one instance and commit a complete
candidate via a same-directory temporary file and replacement rename, without writing the
live file in place. This strategy is not proof of universal atomic replacement.

**Rationale**: The queue coordinates operations to prevent concurrent requests from losing
acknowledged updates or violating inventory invariants; reads do not expose partial updates
while mutations are in progress. Invalid or rejected operations leave inventory file
existence and bytes unchanged. A failure before replacement begins leaves existing bytes
unchanged, or leaves an absent file absent. A successful mutation is acknowledged only
after persistence succeeds. Under ordinary successful persistence, acknowledged mutations
survive normal restart provided no later uncertain replacement failure compromises the file.

If replacement reports an error or its outcome is uncertain, return `500 STORAGE_ERROR`,
never success. The persisted file is not guaranteed to contain the complete old or new
state and may be invalid or partial. Before serving subsequent inventory requests, reopen
the persisted inventory and validate JSON syntax and inventory schema. Unexpectedly missing,
unreadable, malformed, or schema-invalid inventory produces `STORAGE_ERROR`, not empty
inventory. Syntax and schema validation cannot establish logical completeness: a schema-valid
but logically incomplete inventory may remain undetected and be served. Previously
acknowledged data may not be recoverable after a later uncertain replacement failure.

An absent file with no evidence of prior persisted inventory represents empty inventory.
In the current instance, absence is unexpected if the file is known to have existed or
been successfully replaced. After restart, a fresh process without persistent evidence
cannot distinguish first use from unexpected deletion; both are treated as empty.

Verify the approved persistence and concurrency guarantees on the initial Windows local
filesystem used for this assignment and document platform limitations; failed or unavailable
required checks block automated PASS. Additional filesystems require equivalent verification
only if support is subsequently introduced. Node's filesystem API and fault injection alone
do not prove universal atomic replacement; universal Windows NTFS atomicity is not assumed.
Crash and power-loss recovery are not guaranteed.

**Alternatives considered**: In-place writes risk partial data; an external database
violates scope; cross-process locking adds guarantees not requested.

## Test and harness tooling

**Decision**: `node:test`, `node:assert/strict`, and Node's HTTP client for application
tests and a separate black-box harness; ESLint for static analysis, `npm audit` for
dependency security, and local Gitleaks directory scanning for secrets.

**Rationale**: Built-in testing minimizes dependencies while allowing an independently
maintained suite. The harness launches the service and checks specification-derived
outputs without importing production code. A separate local scanner inspects source
without sending source contents to a service. `npm audit` sends dependency metadata to
the configured registry, so a blocked or impermissible audit is explicitly unavailable.

**Alternatives considered**: Reusing production validators or application test helpers
would compromise independence; relying on only unit tests misses HTTP, restart, and
real-file behavior. A hosted scanner adds unnecessary external data exposure.

## API input limits

**Decision**: Enforce the approved ID, name, and integer limits without adding a new
request-body size limit or new status code.

**Rationale**: Express parser defaults must not silently reject requests that the approved
contract accepts. Large JSON payloads or whitespace can consume resources; disclose this
limitation rather than silently changing the contract. Any new bound requires requirements
approval before implementation.

**Alternatives considered**: The default parser size limit is simpler but would create an
undocumented rejection; adding a 413 contract would change the approved specification.

## Sources

- [Node.js release schedule](https://nodejs.org/en/about/previous-releases)
- [Node.js filesystem API](https://nodejs.org/api/fs.html)
- [Node.js test runner](https://nodejs.org/api/test.html)
- [Express 5 API](https://expressjs.com/en/api.html) and
  [error handling](https://expressjs.com/en/guide/error-handling.html)
- [npm audit](https://docs.npmjs.com/cli/v11/commands/npm-audit/)
- [Gitleaks](https://github.com/gitleaks/gitleaks)
