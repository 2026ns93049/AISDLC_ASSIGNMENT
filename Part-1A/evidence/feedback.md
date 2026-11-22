# T037 initial feedback

The genuine first run is preserved under `initial-results/`; its results were
recorded before any production repair.

1. **Independent normal restart unavailable — FR-010, FR-011, FR-016.** The
   harness restart case failed because `HARNESS_GRACEFUL_STOP` was not
   configured to an independently verified normal-stop executable. The
   production child shared a console with other processes, so broadcasting a
   console signal would not be a safe verification. The application-owned T030
   process-wrapper restart passed, but is not the independent harness check.
   Do not substitute forced termination. An independently verified safe
   normal-stop method is still required.
2. **Supplemental local SAST — three warnings.** `security/detect-object-injection`
   flags `src/app.js` when indexing the fixed error-message map, but the key is
   selected from fixed values or accepted only after an own-property check.
   The same rule flags `src/routes.js`, where the index comes only from the
   fixed `['increase', 'decrease']` loop. `security/detect-unsafe-regex` flags
   the content-type expression in `src/routes.js`; the whitespace repetitions
   are separated by fixed literals, and the final wildcard follows a literal
   semicolon, so no nested repetition or ambiguous repeated alternative is
   apparent. These are reviewed as apparent false positives, not proof of
   vulnerability or safety. The command exited 1 under `--max-warnings 0`;
   the SAST gate remains failed unless separately resolved and rerun.
3. **Supplemental negative-control probe setup.** The first auxiliary probe
   failed before production startup because Windows backslashes in
   `NODE_OPTIONS` were not escaped. The preserved v2 auxiliary probe corrected
   only its quoting and passed all seven production-process unrelated-operation
   controls. Neither the frozen harness nor production was changed.

The other independent harness checks passed, including actual production hook
firing. No genuine production defect was established by these results. The
graceful-stop limitation and nonzero SAST result block automated PASS; absence
of a failing production assertion is not a claim that the implementation is
defect-free.
