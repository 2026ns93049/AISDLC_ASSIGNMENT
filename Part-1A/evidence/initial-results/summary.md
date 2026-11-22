# T036 initial results

Date: 2026-11-22. Windows 11 Pro x64, build 26200; fixed NTFS `D:` target;
Node.js v24.22.3, npm 11.19.1, libuv 1.52.1. `TEMP` and `TMP` were set to
the isolated `initial-results/temp` directory on `D:`. Production and frozen
harness hash and inventory verification passed: see `hash-verification.log`.
The pre-injection source review is in `namespace-review.md`.

| Check | Result | Raw evidence |
|---|---|---|
| Application `npm test` | exit 0; 25 passed | `npm-test.stdout.log`, `npm-test.stderr.log`, `npm-test.exit.txt` |
| Independent harness cases | 18 passed, 1 failed; combined runner exit 1 | `harness.stdout.log`, `harness.stderr.log`, `harness.exit.txt` |
| `npm run lint` | exit 0, as reported by runner | `harness.stdout.log` |
| `npm audit` | exit 0; 0 vulnerabilities | `harness.stdout.log` |
| `gitleaks dir --redact .` | exit 0; no leaks found | `harness.stdout.log`, `harness.stderr.log` |
| `node --check` | exit 0; 27 files checked | `syntax.log`, `syntax.exit.txt` |
| Local security-rule SAST | exit 1; three warnings under `--max-warnings 0` | `sast.stdout.log`, `sast.stderr.log`, `sast.exit.txt` |

Audit sent dependency metadata to the configured public npm registry, as
authorized by the validation request. The local Gitleaks binary was version
8.30.1; its downloaded release archive SHA-256 was
`D29144DEFF3A68AA93CED33DDDF84B7FDC26070ADD4AA0F4513094C8332AFC4E`,
matching the official release metadata. The executable SHA-256 was
`17157E2EE8B76FC8B1D8BEE607A250E34B8A8023C8BC81822D4B5EE4D78FCB7C`.

The supplemental SAST command used the project's ESLint and an isolated
`eslint-plugin-security` 4.2.1 recommended configuration, with
`--max-warnings 0`, against `src`. The warnings are reviewed in
`../feedback.md`; the nonzero result remains a failed gate, not a PASS.

The harness's qualified-restart case failed because no independently verified
graceful-stop executable was available. It did not establish an application
restart failure. The separate application T030 normal-restart test passed, but
does not substitute for the independent check. `graceful-observation.stdout.log`
records that the actual production child shared an attachable console with other
processes; no console signal was sent. Forced cleanup was not counted as normal
shutdown.

All seven intended hooks fired against production with simulated faults; the
runner's passing fault cases require their `fired` events. A separate supplemental
negative-control probe exercised unrelated filesystem operations within the
same production process while each hook was armed:
`production-negative-controls-v2.stdout.log` records seven passes. Its first
version failed before service readiness due to Windows `NODE_OPTIONS` path
escaping; its unchanged script and logs are retained separately. The v2 probe
was supplemental, not a change to the frozen harness or a replacement for it.

The T030 target checks passed in the application suite. Their documented
limitations remain in `../filesystem-verification.md`. Real replacement failures
can have effects not represented by these simulations; no universal atomicity,
logical-completeness or crash/power-loss guarantee is asserted.
