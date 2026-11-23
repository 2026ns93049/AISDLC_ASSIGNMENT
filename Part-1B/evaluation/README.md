# Independent evaluation harness

The harness is constructed but has not been approved for execution or executed. The evaluator
and reviewer may also have implemented the application; the evaluation checks remain independent
of the application implementation. The frozen cases and acceptance criteria must not be changed,
and no trial may be retried selectively.

## Required review before execution

An evaluator must review the entire harness, including its tests, then obtain the
fingerprint from the project root:

```powershell
python -m evaluation.run --fingerprint
```

After review, the reviewer records the following fields as plain lines in
`evaluation\results\harness-review.md`, replacing the placeholders with their own review
identifier and the actual hashes. Add any substantive review notes to that file as needed.
The runner refuses to start if this record is absent, unapproved, or does not match the
current harness and frozen dataset.

```text
Reviewer: reviewer-identifier
Decision: APPROVED
Harness-SHA256: fingerprint-from-command
Dataset-SHA256: 0df386c531225813a3047528ff0a93efced5b827dfe8f90096485dc4a301660c
```

The fingerprint covers the four harness modules, this document, and `tests\test_evaluation.py`.
Changing any of them invalidates the approval. Reviewer and evaluator identification remain
required; the software cannot verify human identity.

## Future execution

Before any run, restrict access to `evaluation\results` using the host's appropriate access
controls. The harness stores exact CLI stdout and stderr, encoded as base64, as well as parsed
responses and reasons. Base64 is not encryption. Use only the approved synthetic cases and
protect any unexpected sensitive output; the runner cannot verify host permissions.

After the review and required preceding tasks, an evaluator can run:

```powershell
python -m evaluation.run --run-id initial --evaluator evaluator-identifier --confirm-protected
```

`--run-id` must name a new directory. Existing runs are never overwritten. The protection
confirmation attests protected evidence; it does not prove it. The optional
`--confirm-independent` records an independence attestation when applicable; otherwise the
metadata records it as unknown. The run makes
one genuine CLI inference attempt for each frozen case, then one for each of the three
preselected repeats, without retries. The behavioral probes instead intercept HTTP transport
in separate processes, check the exact message sent to inference, and block unexpected network
and subprocess operations via Python audit events; they do not call Ollama. These controls are
not an operating-system security sandbox.

Each run directory contains:

- `metadata.json`: evaluator, review and dataset hashes, harness fingerprint, runtime and model
  information or explicit metadata errors, frozen criteria, and trial order.
- `behavioral.jsonl` and `trials.jsonl`: individual outcomes and genuine failures, flushed after
  each check or trial.
- `behavioral-starts.jsonl`: a flushed start record before each behavioral probe process.
- `trial-starts.jsonl`: a flushed start record before each inference invocation. Compare it with
  completed trials to identify a possible interrupted attempt; a start alone does not prove that
  inference actually began. An interrupted run remains incomplete and must not be treated as a pass
  or resumed by retrying an attempted trial.
- `summary.json`: structural and behavioral outcomes, semantic match counts and gates,
  mismatches, failures, and repeat variation.
- `human-review.json`: initially pending entries for human review of every successful reason
  and every classification mismatch. Reviewers must record their identifier, assess reason
  structure and relevance, and provide mismatch dispositions.

Automated success is reported as `pending_human_review`, not final acceptance. The process
returns exit code 2 for that pending state and 1 for an automated failure. The reason sentence
check is heuristic; human review remains authoritative. To check completed reason
and mismatch entries without changing the saved summary:

```powershell
python -c "import json; from evaluation.semantic import assess_human_reviews; from pathlib import Path; p=Path(r'evaluation\results\initial'); s=json.loads((p/'summary.json').read_text(encoding='utf-8')); r=json.loads((p/'human-review.json').read_text(encoding='utf-8')); print(assess_human_reviews(s['semantic'], r))"
```

Per-reason and mismatch review does not replace the required human review of final results and
corrective history. Preserve all initial, intermediate, and final runs, including failures.
