# Initial-generation evidence manifest

Created UTC: 2026-11-22T13:36:16.947413+00:00

## Implementation baseline

- Part 1B state after Phase 4: T001-T011 complete; T012 and later remain pending.
- Git branch: master
- Git HEAD: `c46a04c730b8ab730b00f192ce2da4f3bd74a787`.
- Project status before capture: `?? ./` (the project is untracked; HEAD alone does not represent this baseline).
- Frozen dataset: `evaluation\cases.json`, SHA-256 `0df386c531225813a3047528ff0a93efced5b827dfe8f90096485dc4a301660c`, source modified UTC 2026-11-22T12:34:11.932953+00:00. The dataset itself is not copied.
- `prior-focused-test-result.txt` transcribes the prior Phase 4 test summary; its original timestamp was not recorded.
- `focused-tests.log` records a fresh, genuine 14-test run against the copied snapshot, including individual results and UTC start and end times. Tests use controlled inference; no independent evaluation was run.
- `environment.json` records non-sensitive environment details and baseline capture time.
- Hashes below are SHA-256. Original modification times are recorded for copied source files; `-` means the file was generated for this snapshot.
- The manifest cannot contain its own hash; `manifest.sha256` records it separately. The checksum file is not self-hashed. These files are not digitally signed.

## Snapshot files

| Snapshot-relative path | SHA-256 | Original modified UTC | Snapshot modified UTC |
|---|---|---|---|
| `.gitignore` | `016fdf37590226927658fe43429695fb92df2422576718e7187fc5f50fa21c62` | 2026-11-22T12:27:31.849330+00:00 | 2026-11-22T12:27:31.849330+00:00 |
| `.specify\memory\constitution.md` | `cf8d302af10cb2b40e7c236f811af8768d85bb42b6646bb72f139abe2b3a43e3` | 2026-11-22T11:19:11.656733+00:00 | 2026-11-22T11:19:11.656733+00:00 |
| `environment.json` | `7e1e896a1a36df20ab9a87fab408c752edc309118279c7b0c31a0329a1fff767` | - | 2026-11-22T13:35:33.648242+00:00 |
| `focused-tests.log` | `050d4d18a8f0d652c2edde0a38d925aee4fd1ebe3177697d51fbc8f59870ec7b` | - | 2026-11-22T13:35:34.812047+00:00 |
| `frozen-dataset.sha256` | `eb47defe9fc2982a3b3c95237b1c464a9e6873e66fd13946c6dc4781f3bebc41` | - | 2026-11-22T13:35:33.653249+00:00 |
| `prior-focused-test-result.txt` | `f366d8d868c0a8fd97c7aa0a4b9099e63c2f8ccf02cb87a79110b7b95b73a59e` | - | 2026-11-22T13:35:53.732005+00:00 |
| `priority_classifier\__init__.py` | `e996e542c2a4b9cffdca476aec146359f9164ffb61d47494416321983c5f0023` | 2026-11-22T12:27:32.063957+00:00 | 2026-11-22T12:27:32.063957+00:00 |
| `priority_classifier\__main__.py` | `fb94edbe9de9995dc3690313464a115cd1ed2aaae98e5d06afdfa7925a92f4eb` | 2026-11-22T13:30:34.305340+00:00 | 2026-11-22T13:30:34.305340+00:00 |
| `priority_classifier\inference.py` | `1f1c900fd05b1188e78089f0b7bf180aa90ba388c429e9d428bc57cf8475295d` | 2026-11-22T13:16:48.873712+00:00 | 2026-11-22T13:16:48.873712+00:00 |
| `priority_classifier\validation.py` | `97941f50ded7fe122484dac56cad891b07c17a7010c50321959903467fb4a30c` | 2026-11-22T13:30:15.093204+00:00 | 2026-11-22T13:30:15.093204+00:00 |
| `specs\001-classify-message-priority\checklists\requirements.md` | `d4ace2f09b64c7ac3689fb583cd477cfa079ef8e859249de5ca61b56b616c281` | 2026-11-22T11:42:04.250995+00:00 | 2026-11-22T11:42:04.250995+00:00 |
| `specs\001-classify-message-priority\contracts\cli.md` | `a874709b98d75d07c8b1723cba245067bd3ef4259d72558e865e464c01c596ff` | 2026-11-22T12:05:31.621261+00:00 | 2026-11-22T12:05:31.621261+00:00 |
| `specs\001-classify-message-priority\data-model.md` | `33014a32c22e0e96618877274107e50368de7e5a3426eb3861fbb454ce2336bd` | 2026-11-22T12:05:31.355869+00:00 | 2026-11-22T12:05:31.355869+00:00 |
| `specs\001-classify-message-priority\plan.md` | `0c94b57dc884f998a09dc08321110200e9cf06c40c2b5f68980a1f050506885c` | 2026-11-22T12:23:38.974238+00:00 | 2026-11-22T12:23:38.974238+00:00 |
| `specs\001-classify-message-priority\quickstart.md` | `00b85a04820acbe15558d6300f54567e83888d80719686ea7fc1c2cd585fd7f9` | 2026-11-22T13:30:55.835597+00:00 | 2026-11-22T13:30:55.835597+00:00 |
| `specs\001-classify-message-priority\research.md` | `f5c3386fd8782cd50966b1257fa2be28411de7e5dca4ded6c7c90c5b8d6cd5e9` | 2026-11-22T12:05:31.077507+00:00 | 2026-11-22T12:05:31.077507+00:00 |
| `specs\001-classify-message-priority\spec.md` | `b9180b68521253a79b69be86dd9d0ba44c2cd038ea6f302708b08359eb3d8095` | 2026-11-22T12:23:38.853745+00:00 | 2026-11-22T12:23:38.853745+00:00 |
| `specs\001-classify-message-priority\tasks.md` | `4aa999416e4c6f09a4f8b007592466e88c50e84724fb9c9d733bc424f670be1e` | 2026-11-22T13:31:07.138848+00:00 | 2026-11-22T13:31:07.138848+00:00 |
| `tests\test_cli.py` | `8181ffb3dfd093ee3fea20cc20f89325c7b293fccf002ae05bf9c22644ba7d56` | 2026-11-22T13:30:55.643552+00:00 | 2026-11-22T13:30:55.643552+00:00 |
| `tests\test_foundation.py` | `01feb6f283f37a8eeb021225aee5275d47e32d0219847c6902a59f4207b3af8a` | 2026-11-22T13:30:55.739080+00:00 | 2026-11-22T13:30:55.739080+00:00 |
| `tests\test_validation.py` | `f1c1be67f9f185f1e086f46d9ff5f72f0cf6eb03783125d7a05d01b0c5975b73` | 2026-11-22T13:29:55.613658+00:00 | 2026-11-22T13:29:55.613658+00:00 |
