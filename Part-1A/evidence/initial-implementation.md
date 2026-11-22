# First-generation implementation: T035

Preserved 2026-11-22 before any independent production harness run or
harness-driven repair. The source was untracked in the working tree; the base Git
commit was `804a2590dffffe691814c91e49ba1fb7342f1788`. That commit does not
contain this implementation. The exact preserved files are in
`initial-implementation/`; no live inventory or secrets are included.

The copied files were checked against the working files by SHA-256 and marked
read-only. Their hashes provide tamper detection; ordinary filesystem read-only
attributes are not hardware-enforced write-once storage. Do not alter the
preserved files. Verify these hashes before the authorized initial validation.

| File in project and snapshot | SHA-256 |
|---|---|
| `package.json` | `05A44DAA325B959C46FD68F64F38C7ED3448274B1F4D2C1F1695382C51AFB3D4` |
| `package-lock.json` | `AB26C832042EE7055C5D61CE074C08ED28531FCC1DE0552AD630D869F073281B` |
| `src/app.js` | `5416638E3B12EF82D0AF7A9E69505484CB51EB9914A877F783F718D94E6A3405` |
| `src/inventory.js` | `7642A092E4EECF01923CB279426EDE252357ECF7E45DEE41E9B9A432F592F0FD` |
| `src/persistence.js` | `852849236F62B71748C3ACCC2122B4A481670BA110B68A6A657E411D066EBE5B` |
| `src/routes.js` | `C4DC3A1A3F0A9266CF2FE554E9B14C1B00BFB9F8478597970D1E3E1C2AFEA267` |
| `src/server.js` | `DEF3CB16A6B884FC9642692BF4FEFCD93AC996D9380BA7459CB313BC9AC7B66C` |
| `src/validation.js` | `D08E400D01A8702EB81B87A094F563092E8069C5F23A46D3134F9BE06A454DDF` |

Harness version and hashes: [harness-reference.md](harness-reference.md).
Target verification and limitations: [filesystem-verification.md](filesystem-verification.md).
The mandatory human authorization gate applies before T036-T040.
