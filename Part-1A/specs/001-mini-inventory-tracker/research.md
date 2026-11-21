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
candidate via a same-directory temporary file and replacement rename.

**Rationale**: The queue prevents lost updates; never writing the live file in place
avoids exposing a partially written candidate. Re-reading the live file after a failure
avoids presenting stale in-memory state when the complete candidate may have committed.
Use supported local filesystems only after verification; Node's filesystem API alone
does not establish an atomicity guarantee for every platform or filesystem.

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
