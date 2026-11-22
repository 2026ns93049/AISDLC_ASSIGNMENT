# T039 final validation results

Date: 2026-11-22. Windows 11 Pro x64 build 26200, fixed NTFS `D:`; Node.js
v24.22.3, npm 11.19.1, ESLint 10.15.0, Gitleaks 8.30.1. Temporary fixtures
were isolated under `final-results/temp` on `D:`. No production repair was made.
`pre-run-hashes.log` and `post-run-hashes.log` record the production and
executed harness hashes; both match the preserved first-generation and frozen
copies. See `../initial-implementation.md` and `../harness-reference.md`.

| Check and command | Result | Raw evidence |
|---|---|---|
| `npm test` | exit 0; 25 passed | `npm-test.stdout.log`, `npm-test.stderr.log`, `npm-test.exit.txt` |
| `node --test tests\persistence\replacement.test.js` | exit 0; 4 passed on NTFS `D:` | `filesystem.stdout.log`, `filesystem.stderr.log`, `filesystem.exit.txt` |
| `node validation\harness\run.js` | exit 1; independent cases: 18 passed, 1 failed | `harness.stdout.log`, `harness.stderr.log`, `harness.exit.txt` |
| `npm run lint`, run by the harness runner | exit 0 | `harness.stdout.log` |
| `npm audit`, run by the harness runner | exit 0; 0 vulnerabilities | `harness.stdout.log` |
| `gitleaks dir --redact .`, run by the harness runner | exit 0; no leaks found | `harness.stdout.log`, `harness.stderr.log` |
| `node --check` over production, application tests and harness | exit 0; 27 files checked | `syntax.log`, `syntax.exit.txt` |
| Local security-rule SAST, `eslint --no-config-lookup --config <local-sast-config> --max-warnings 0 src` | exit 1; three warnings | `sast.stdout.log`, `sast.stderr.log`, `sast.exit.txt` |

Audit sent dependency metadata to the configured public npm registry with
authorization. The SAST configuration and tool package manifests are preserved
under `../initial-results/sast-tool-*`; the tool is
`eslint-plugin-security` 4.2.1 using its recommended rules. See
`../feedback.md` for analysis of its three warnings; its exit remains nonzero.

The independent restart case remains unavailable because a safe, independently
verified graceful-stop executable was not available. The runner correctly blocks
automated PASS. Application-owned T030 restart verification does not substitute
for this independent check.

The first production run and supplemental production-process negative controls
verified all seven intended simulated hooks. See `../initial-results/summary.md`
for their limitations and the preserved failed first auxiliary probe. The
T030 platform limitations remain in `../filesystem-verification.md`; fault
simulation and stress testing do not prove universal replacement atomicity,
logical completeness, or crash/power-loss durability.

**Automated outcome: NOT PASS.** The independent normal-restart requirement is
unavailable and the security-rule SAST command returned nonzero.
