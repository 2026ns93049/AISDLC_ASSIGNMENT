# Part 1A consolidated harness log

## A. Evidence provenance and preparation disclosure

Prepared retrospectively on 2026-11-22 from the original records listed in
section J. No tests were rerun for this consolidation. The original execution
records are preserved separately; this is not a contemporaneous execution log.

This consolidated harness log was prepared retrospectively on 2026-11-22 from original evidence generated during T036-T040. T040 review materials were prepared, but the student's final human acceptance decision remains pending. This document is not a contemporaneously maintained execution log. No tests, results, repairs, or timestamps have been invented.

The preserved records identify 2026-11-22, Windows 11 Pro x64 build 26200,
fixed local NTFS `D:`, Node.js v24.22.3, npm 11.19.1, and libuv 1.52.1.
The initial and final execution logs do not record complete start and end
timestamps. No missing timestamps have been inferred.

Before T036, [hash-verification.log](initial-results/hash-verification.log)
recorded 28 matches for runnable/frozen harness and working/snapshot production
files and verified their inventories. [namespace-review.md](initial-results/namespace-review.md)
records the source-level temporary-namespace review before injection.
[harness-reference.md](harness-reference.md) records the frozen harness and
[initial-implementation.md](initial-implementation.md) records the T035 snapshot.
The application `npm test` was run before the first independent harness run:
[stdout](initial-results/npm-test.stdout.log),
[stderr](initial-results/npm-test.stderr.log),
[exit code](initial-results/npm-test.exit.txt).

## B. First independent harness execution (T036)

The preserved first execution used `node validation\harness\run.js` against the
hash-matched first-generation production implementation with isolated fixtures.
See [initial stdout](initial-results/harness.stdout.log),
[initial stderr](initial-results/harness.stderr.log), and
[initial runner exit](initial-results/harness.exit.txt). This was the first
independent production harness execution, not a synthetic-only rehearsal.

## C. Initial test results and exit codes

| Check | Recorded result | Original records |
|---|---|---|
| Independent API, persistence and helper tests | 19 tests: 18 passed, 1 failed, 0 skipped; runner exit 1 | [stdout](initial-results/harness.stdout.log), [stderr](initial-results/harness.stderr.log), [exit](initial-results/harness.exit.txt) |
| Application `npm test` | exit 0; 25 passed, 0 failed | [stdout](initial-results/npm-test.stdout.log), [stderr](initial-results/npm-test.stderr.log), [exit](initial-results/npm-test.exit.txt) |
| Lint | exit 0 | [harness stdout](initial-results/harness.stdout.log) |
| Dependency audit | exit 0; `found 0 vulnerabilities` | [harness stdout](initial-results/harness.stdout.log) |
| Gitleaks secret scan | exit 0; `no leaks found` | [harness stdout](initial-results/harness.stdout.log), [stderr](initial-results/harness.stderr.log) |
| Syntax | exit 0; 27 files checked | [syntax log](initial-results/syntax.log), [exit](initial-results/syntax.exit.txt) |

Two of the 18 passing harness tests were synthetic preload-helper checks; the
total must not be interpreted as 18 production-only checks.
The T036 application log includes four passing Windows target tests. The
separate original T030 standalone raw output is not present in the evidence
directories; [filesystem-verification.md](filesystem-verification.md) records
its command and result, and the final standalone output is preserved in
[final-results/filesystem.stdout.log](final-results/filesystem.stdout.log).

## D. Genuine failures, unavailable checks, and warnings

The initial harness failure was the independent qualified-restart case. Its
recorded error was:

> Error: Normal restart verification requires a verified graceful-stop executable

See [initial harness stdout](initial-results/harness.stdout.log). The check is
unavailable; this error does not establish a production restart defect. The
application-owned restart test passed, but does not replace the independent
check. The runner explicitly reported:

> Required runner checks failed or are unavailable; automated PASS is blocked.

See [initial harness stderr](initial-results/harness.stderr.log).

The separately run security-rule SAST reported three warnings and exit 1 under
`--max-warnings 0`: object-injection warnings at `src/app.js:34:31` and
`src/routes.js:37:22`, and an unsafe-regular-expression warning at
`src/routes.js:9:8`. See [SAST stdout](initial-results/sast.stdout.log),
[stderr](initial-results/sast.stderr.log), and [exit](initial-results/sast.exit.txt).
The feedback reviews these as apparent false positives, not proof of safety or
vulnerability; the nonzero result remains unresolved.

## E. Supplemental production and security verification

The first supplemental unrelated-operation probe exited 1 before service
readiness with `MODULE_NOT_FOUND`, caused by Windows `NODE_OPTIONS` path
escaping: [first probe stderr](initial-results/production-negative-controls.stderr.log),
[exit](initial-results/production-negative-controls.exit.txt). The separately
preserved v2 probe corrected that auxiliary quoting and exited 0:
[v2 stdout](initial-results/production-negative-controls-v2.stdout.log),
[v2 stderr](initial-results/production-negative-controls-v2.stderr.log),
[v2 exit](initial-results/production-negative-controls-v2.exit.txt).

The v2 output records production hook firing and unaffected unrelated operations
for `temp-create`, `temp-write`, `temp-cleanup`, `replace-error`,
`replace-after`, `live-read`, and `pause-replacement`. These were simulated
faults and supplemental controls, not changes to the frozen harness or a proof
of real-filesystem atomicity.

The [graceful observation](initial-results/graceful-observation.stdout.log)
recorded an attachable console with four processes. No console signal was sent;
the probe child was forcibly stopped only for cleanup, not as a normal-restart
test. The required independently verified graceful-stop method remained
unavailable.

The audit sent dependency metadata to the configured public npm registry with
authorization. Gitleaks 8.30.1 reported no leaks. Supplemental local SAST used
ESLint 10.15.0 and `eslint-plugin-security` 4.2.1 recommended rules; the
preserved tool configuration and package manifests are listed in section J.
See the [initial summary](initial-results/summary.md) and
[feedback](feedback.md).

## F. Feedback and correction decisions (T037-T038)

[feedback.md](feedback.md) classifies the restart problem as an independent
harness/environment limitation, records the three SAST warnings and their
review, and preserves the first auxiliary probe failure. It states:

> No genuine production defect was established by these results.

[corrections.md](corrections.md) records that no production repair was made,
the frozen harness and approved requirements were not changed, and the original
and corrected auxiliary probe versions were retained. No production
failure-and-repair cycle is claimed.

## G. Final independent harness execution (T039)

The final execution reran the frozen harness against the unchanged production
implementation: [final stdout](final-results/harness.stdout.log),
[final stderr](final-results/harness.stderr.log), and
[final runner exit](final-results/harness.exit.txt). The recorded
[pre-run](final-results/pre-run-hashes.log) and
[post-run](final-results/post-run-hashes.log) production and harness hashes are
identical. This was a rerun without a production repair, not evidence of a
corrective production change.

## H. Final validation results and exit codes

| Check | Recorded result | Original records |
|---|---|---|
| Independent API, persistence and helper tests | 19 tests: 18 passed, 1 failed, 0 skipped; runner exit 1 | [stdout](final-results/harness.stdout.log), [stderr](final-results/harness.stderr.log), [exit](final-results/harness.exit.txt) |
| Application `npm test` | exit 0; 25 passed, 0 failed | [stdout](final-results/npm-test.stdout.log), [stderr](final-results/npm-test.stderr.log), [exit](final-results/npm-test.exit.txt) |
| Windows NTFS target checks | exit 0; 4 passed, 0 failed | [stdout](final-results/filesystem.stdout.log), [stderr](final-results/filesystem.stderr.log), [exit](final-results/filesystem.exit.txt) |
| Lint | exit 0 | [harness stdout](final-results/harness.stdout.log) |
| Dependency audit | exit 0; `found 0 vulnerabilities` | [harness stdout](final-results/harness.stdout.log) |
| Gitleaks secret scan | exit 0; `no leaks found` | [harness stdout](final-results/harness.stdout.log), [stderr](final-results/harness.stderr.log) |
| Syntax | exit 0; 27 files checked | [syntax log](final-results/syntax.log), [exit](final-results/syntax.exit.txt) |
| Supplemental security-rule SAST | exit 1; 0 errors, 3 warnings | [stdout](final-results/sast.stdout.log), [stderr](final-results/sast.stderr.log), [exit](final-results/sast.exit.txt) |

The final qualified-restart case again reported
`Normal restart verification requires a verified graceful-stop executable`.
See [final harness stdout](final-results/harness.stdout.log). The final runner
reported that automated PASS was blocked in
[final harness stderr](final-results/harness.stderr.log).

## I. Remaining limitations and pending human decision

The independent normal-restart check remains unavailable and supplemental SAST
remains nonzero. Automated outcome: **NOT PASS**. No universal NTFS atomicity,
complete old/new state after uncertain replacement, schema-valid logical
completeness, crash/power-loss durability, or multi-instance guarantee is
established. See [filesystem verification](filesystem-verification.md).

[human-review.md](human-review.md) suggests **REJECT**, but explicitly records
that the student's decision is pending. No human ACCEPT or REJECT, date, or
rationale has been invented.

## J. Original evidence files and SHA-256 hashes

The table inventories every original file in `initial-results/` and
`final-results/`, plus the six relevant existing evidence documents. The hashes
below were calculated over the original file bytes before this log was created.
Empty stderr files are retained and hashed rather than treated as missing.

| Original evidence file | SHA-256 |
|---|---|
| [corrections.md](corrections.md) | DED40F628E7DE177D9406BFB4DF710C9596B6789DCA136C26E8BB0A9AF94A629 |
| [feedback.md](feedback.md) | 181D09D47DE6DA584AF9CD4C8692D9AEF9780323A23EF9AC771872E846EB9DB2 |
| [filesystem-verification.md](filesystem-verification.md) | 1712764FFB50812EEFCF0D658645E6CFFF95FCA9F34B452D97226B8E8A6B801F |
| [final-results/filesystem.exit.txt](final-results/filesystem.exit.txt) | 13BF7B3039C63BF5A50491FA3CFD8EB4E699D1BA1436315AEF9CBE5711530354 |
| [final-results/filesystem.stderr.log](final-results/filesystem.stderr.log) | E3B0C44298FC1C149AFBF4C8996FB92427AE41E4649B934CA495991B7852B855 |
| [final-results/filesystem.stdout.log](final-results/filesystem.stdout.log) | B4734E67803DC46FDCD0E7090A32F299DB2A1905EFB9827D9FE1008902945CE5 |
| [final-results/harness.exit.txt](final-results/harness.exit.txt) | F1B2F662800122BED0FF255693DF89C4487FBDCF453D3524A42D4EC20C3D9C04 |
| [final-results/harness.stderr.log](final-results/harness.stderr.log) | 9DCF88B4BB6A89A3362D60D18665C037FA690B99FECE3C4466FB8A56ABE09C6C |
| [final-results/harness.stdout.log](final-results/harness.stdout.log) | DCBE1E71EEF4B444AA73ADD77BF7296018FEEFD69992BF3EC692050691625CD2 |
| [final-results/npm-test.exit.txt](final-results/npm-test.exit.txt) | 13BF7B3039C63BF5A50491FA3CFD8EB4E699D1BA1436315AEF9CBE5711530354 |
| [final-results/npm-test.stderr.log](final-results/npm-test.stderr.log) | E3B0C44298FC1C149AFBF4C8996FB92427AE41E4649B934CA495991B7852B855 |
| [final-results/npm-test.stdout.log](final-results/npm-test.stdout.log) | 8E98F7025EE5681896E8D6FFD57548BF5BEB449321E72FDA28B2405AD8B9D957 |
| [final-results/post-run-hashes.log](final-results/post-run-hashes.log) | 9A1558B9D6E497DA5FE695933C5076F7031D6F58341DDA6DD4688F854C196207 |
| [final-results/pre-run-hashes.log](final-results/pre-run-hashes.log) | 9A1558B9D6E497DA5FE695933C5076F7031D6F58341DDA6DD4688F854C196207 |
| [final-results/sast.exit.txt](final-results/sast.exit.txt) | F1B2F662800122BED0FF255693DF89C4487FBDCF453D3524A42D4EC20C3D9C04 |
| [final-results/sast.stderr.log](final-results/sast.stderr.log) | 99A3DFA8107E1F53D2FFB780A3DFB2D79C4EC1F2BA90A4173DC91308D07B536B |
| [final-results/sast.stdout.log](final-results/sast.stdout.log) | 6D24541C5768A26918DC9B1194AFC0F7F82208FF9DC20902D01A240E8EBE1749 |
| [final-results/summary.md](final-results/summary.md) | 4F302A903C851646E103268B539E6C61741D50D39CFF2A4D2A44DD6F72D67C5D |
| [final-results/syntax.exit.txt](final-results/syntax.exit.txt) | 13BF7B3039C63BF5A50491FA3CFD8EB4E699D1BA1436315AEF9CBE5711530354 |
| [final-results/syntax.log](final-results/syntax.log) | E5BF41ED25E9D6655375AD77A5F9941DEC35A497E2B8B9E5623211B044FBB4FF |
| [harness-reference.md](harness-reference.md) | 07A8E5F642C468F5EDC09652B64AEAA2132643839ED4578C13590782E8B566EE |
| [human-review.md](human-review.md) | 4B579E3184BFDBB00715A05BF3A392D6FE5E263B085BB19E61C8D97500A4AAAF |
| [initial-implementation.md](initial-implementation.md) | 4C9BD15D09786FD7DB511E13AC8C34601282C8C0D9A1959B2A427694BC97CBF3 |
| [initial-results/graceful-observation.exit.txt](initial-results/graceful-observation.exit.txt) | 13BF7B3039C63BF5A50491FA3CFD8EB4E699D1BA1436315AEF9CBE5711530354 |
| [initial-results/graceful-observation.js](initial-results/graceful-observation.js) | 09139CECCD05ECCD694A2180A2524A459EADFB7AF54663DC9D40C1E89AF601FE |
| [initial-results/graceful-observation.stderr.log](initial-results/graceful-observation.stderr.log) | E3B0C44298FC1C149AFBF4C8996FB92427AE41E4649B934CA495991B7852B855 |
| [initial-results/graceful-observation.stdout.log](initial-results/graceful-observation.stdout.log) | BB8233446DE1B19B257EA6B65F8DE27A17C3856C60DFEEE6C51D3F08F03578C0 |
| [initial-results/harness.exit.txt](initial-results/harness.exit.txt) | F1B2F662800122BED0FF255693DF89C4487FBDCF453D3524A42D4EC20C3D9C04 |
| [initial-results/harness.stderr.log](initial-results/harness.stderr.log) | F60ED3895A72EB29212C7C01E5AF8EC8959C0C933085F5EC26024338BC757B35 |
| [initial-results/harness.stdout.log](initial-results/harness.stdout.log) | DC99E8C62ABAF30BBA6683580F9E934334E595B8166E9573F600FECE71C0E99B |
| [initial-results/hash-verification.log](initial-results/hash-verification.log) | 08F2850E11544BA6222DA219DB3AC23F5037C490908D3952C25E1D0E79FEAF29 |
| [initial-results/namespace-review.md](initial-results/namespace-review.md) | C1B6EF6214421CC119A8E7FFA23D17BD59187D127A1D8C7663EFD8C883BFC50F |
| [initial-results/npm-test.exit.txt](initial-results/npm-test.exit.txt) | 13BF7B3039C63BF5A50491FA3CFD8EB4E699D1BA1436315AEF9CBE5711530354 |
| [initial-results/npm-test.stderr.log](initial-results/npm-test.stderr.log) | E3B0C44298FC1C149AFBF4C8996FB92427AE41E4649B934CA495991B7852B855 |
| [initial-results/npm-test.stdout.log](initial-results/npm-test.stdout.log) | 9FEFC9F714541C3D76951DD976D482F504EF469DFD66086C63AAFA7622B6A1F9 |
| [initial-results/production-negative-controls.exit.txt](initial-results/production-negative-controls.exit.txt) | F1B2F662800122BED0FF255693DF89C4487FBDCF453D3524A42D4EC20C3D9C04 |
| [initial-results/production-negative-controls.js](initial-results/production-negative-controls.js) | 1945656D68E09F2EF14F956F05745192188FB13DE7E8F3E32628F73180D768DE |
| [initial-results/production-negative-controls.stderr.log](initial-results/production-negative-controls.stderr.log) | CC61D98F15FFD6F601926D715E75652A1DA1C9C3CC37381656BB6FC5E3F47AFB |
| [initial-results/production-negative-controls.stdout.log](initial-results/production-negative-controls.stdout.log) | E3B0C44298FC1C149AFBF4C8996FB92427AE41E4649B934CA495991B7852B855 |
| [initial-results/production-negative-controls-v2.exit.txt](initial-results/production-negative-controls-v2.exit.txt) | 13BF7B3039C63BF5A50491FA3CFD8EB4E699D1BA1436315AEF9CBE5711530354 |
| [initial-results/production-negative-controls-v2.js](initial-results/production-negative-controls-v2.js) | E0983DB58137B54861CADBC7D3243B6D145B7D6C5F40A7BA2E281FBFFFA93B08 |
| [initial-results/production-negative-controls-v2.stderr.log](initial-results/production-negative-controls-v2.stderr.log) | E3B0C44298FC1C149AFBF4C8996FB92427AE41E4649B934CA495991B7852B855 |
| [initial-results/production-negative-controls-v2.stdout.log](initial-results/production-negative-controls-v2.stdout.log) | 5CFBB10B7CA274BB6C9E44AB85344009F43C1449DED7BA31B35F8E0F8DB86D2B |
| [initial-results/sast.exit.txt](initial-results/sast.exit.txt) | F1B2F662800122BED0FF255693DF89C4487FBDCF453D3524A42D4EC20C3D9C04 |
| [initial-results/sast.stderr.log](initial-results/sast.stderr.log) | 99A3DFA8107E1F53D2FFB780A3DFB2D79C4EC1F2BA90A4173DC91308D07B536B |
| [initial-results/sast.stdout.log](initial-results/sast.stdout.log) | 6D24541C5768A26918DC9B1194AFC0F7F82208FF9DC20902D01A240E8EBE1749 |
| [initial-results/sast-tool-eslint.config.cjs](initial-results/sast-tool-eslint.config.cjs) | A24412186C1F34CD68331097BCB812837123057279B07E008D937E5A5213DEE1 |
| [initial-results/sast-tool-package.json](initial-results/sast-tool-package.json) | 447309824F8028C012FC6CFDF6C69329A6368DD7228988998F53F1E61ABC942B |
| [initial-results/sast-tool-package-lock.json](initial-results/sast-tool-package-lock.json) | F59628F73B3725892B6A5794D1FA09A4AC5DFF42D39421FF4FCD2BDDACCBF993 |
| [initial-results/summary.md](initial-results/summary.md) | B35C32D9320E80087269FF1F8D69BBEF346780E33704B7B2D22DA63F65C8226F |
| [initial-results/syntax.exit.txt](initial-results/syntax.exit.txt) | 13BF7B3039C63BF5A50491FA3CFD8EB4E699D1BA1436315AEF9CBE5711530354 |
| [initial-results/syntax.log](initial-results/syntax.log) | E5BF41ED25E9D6655375AD77A5F9941DEC35A497E2B8B9E5623211B044FBB4FF |
| [initial-results/unrelated-preload.js](initial-results/unrelated-preload.js) | 884F25AAB4072C395008509955F935091D084784175055F7BA9C954AB83147AA |
