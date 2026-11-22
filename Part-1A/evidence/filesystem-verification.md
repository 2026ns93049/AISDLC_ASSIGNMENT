# T030: Windows filesystem verification

Date: 2026-11-22. Target: fixed local `D:` volume, NTFS, reported healthy by
`Get-Volume`; project and all T030 fixture files were on that volume. Windows 11 Pro
10.0.26200, build 26200, x64; Node.js v24.22.3, libuv 1.52.1.

Command, from the project root using Node.js v24.22.3:

```powershell
node --test tests\persistence\replacement.test.js
```

Result: exit 0; 4 tests passed, 0 failed, 0 skipped. The application development
tests exercised real same-directory temporary writes and replacements to absent
and existing targets, checked persisted bytes after success, and performed a normal
application-process shutdown and restart through an application-test-owned
lifecycle wrapper. They checked one-instance overlapping updates and reads.
Injected creation, write, and replacement failures verified HTTP `STORAGE_ERROR`,
pre-replacement byte preservation or continued absence, and rereading and
syntax/schema validation after uncertainty. The pre-call and post-success rename
errors were simulated; they do not represent every real operating-system failure.

Platform evidence: the version-specific
[libuv Windows implementation](https://github.com/libuv/libuv/blob/v1.52.1/src/win/fs.c)
uses `MoveFileExW` with `MOVEFILE_REPLACE_EXISTING` for rename.
[Microsoft's MoveFileExW documentation](https://learn.microsoft.com/en-us/windows/win32/api/winbase/nf-winbase-movefileexw)
describes replacement subject to access-control requirements. The
[Node.js filesystem documentation](https://nodejs.org/docs/latest-v24.x/api/fs.html)
states that asynchronous filesystem operations are not automatically synchronized;
the application serializes its state-dependent operations in one instance.

These observations support the tested scenarios on this target only. They do not
prove universal NTFS atomic replacement, the result of every uncertain failure, or
crash/power-loss durability. After an uncertain replacement, the file can be
invalid or partial, and schema-valid logical incompleteness can remain undetected.
Previously acknowledged data may not be recoverable after later uncertainty.
Other filesystems and multi-instance coordination were not verified.

This is an application development and target verification result, not an
independent production harness result or an acceptance decision. The independent
harness and other required final checks remain gated by T035 and human authorization.
