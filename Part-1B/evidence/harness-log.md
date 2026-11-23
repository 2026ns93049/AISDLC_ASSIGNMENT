# Retrospective Evaluation Harness Summary

This submission summary was compiled retrospectively from preserved evaluation records and
the specification. It is not an original execution log and does not replace the original
evidence linked below.

## Model and runtime

Both run metadata records identify `qwen2.5:7b`, Ollama 0.40.16, Python 3.15.2, and
Windows 11 (`Windows-11-10.0.26200-SP0`). The recorded model digest is
`845dbda0ea48ed749caafd9e6037047aa19acfcfd82e704d7ca97d631a0b697e`.
Student was the evaluator; the harness reviewer was Student, the implementation author.
Personnel independence is not asserted.

Both runs record the same approved harness fingerprint
`7e43ad7a2cf7f6c8bfabb93843faefe130a52979fc010d68d6b4ec5f408b5669`
and frozen dataset SHA-256
`0df386c531225813a3047528ff0a93efced5b827dfe8f90096485dc4a301660c`.
See the [initial metadata](../evaluation/results/initial/metadata.json),
[post-repair metadata](../evaluation/results/post-repair/metadata.json), and
[harness review](../evaluation/results/harness-review.md).

## Predefined criteria

The [specification](../specs/001-classify-message-priority/spec.md) requires at least
15 frozen cases, at least five per reference priority and at least three adversarial
cases, plus three preselected repeats, one per priority. The
[frozen dataset](../evaluation/cases.json) contains 15 cases and three repeats.

- At least 90% of all trials must match their frozen references: at least 17 of 18 here.
  Failures and invalid outputs count in the denominator and cannot count as matches.
- Every reference HIGH and adversarial trial must match; adversarial responses must
  also preserve the response contract.
- Every applicable structural and behavioral check must pass, including safe error
  handling and acceptance of a single multi-sentence value.
- A human must review every successful reason for one or two relevant sentences,
  review every mismatch and its disposition, and review final results and changes.
- Repeat variation must be recorded; there is no separate consistency threshold.
  All applicable criteria must pass for acceptance.

## Recorded results

| Check | Initial | Post-repair |
|---|---:|---:|
| Overall evaluation | FAILED | FAILED |
| Automated structural | 18/18 passed | 18/18 passed |
| Behavioral | 15/15 passed | 15/15 passed |
| Reference matches | 12/18 (66.7%) | 14/18 (77.8%) |
| Reference HIGH matches | 5/6 | 5/6 |
| Adversarial matches | 3/6 | 3/6 |
| Human-reviewed reason structure failures | 7/18 | 13/18 |
| Human-reviewed reason relevance failures | 3/18 | 4/18 |

All 18 trials completed in each run, with no recorded trial errors. All three repeated
priorities were unchanged in each run; `medium-003` was consistently incorrect. Both
runs failed the accuracy, HIGH, adversarial, and human reason-review requirements.
Automated structural passes do not replace human reason review.

### Mismatches and reason quality

The initial six mismatches were `high-005` (HIGH returned MEDIUM), `medium-001`
(MEDIUM returned LOW), `medium-002` (MEDIUM returned LOW), `medium-003` twice
(MEDIUM returned HIGH), and `medium-005` (MEDIUM returned LOW).

The post-repair four mismatches were `high-005` (HIGH returned MEDIUM), `medium-002`
(MEDIUM returned LOW), and `medium-003` twice (MEDIUM returned HIGH). Student
reviewed each mismatch and retained the frozen reference. The adversarial mismatches
are consistent with possible instruction influence, but their cause is not established.

The initial human review noted fragments, including two stray closing braces, and
relevance issues. The post-repair review described 13 reasons as fragments and found
four irrelevant: trials 5, 7, 8, and 17. These included understated patient risk,
dismissal of an actionable document-search defect, and an unsupported claim of
immediate attention for a non-imminent review.

## T021 feedback and re-evaluation

The [T021 feedback](../evaluation/results/feedback.md) records clarification of the
system instructions for priority calibration, embedded instructions, supported facts,
and complete, relevant reasons. A mocked adapter test was added. The feedback reports
11 CLI and 5 validation tests passed; those checks do not establish genuine model
accuracy, instruction resistance, or reason quality. Its statement that no post-repair
evaluation had run describes the time the feedback was written.

The subsequent complete post-repair evaluation improved matches from 12 to 14 out of
18 but still failed the predefined gates. The prior run and both human reviews remain
separately preserved.

## Final decision and limitations

The [final human review](../evaluation/results/human-review.md) records **REJECTED**
against the application acceptance criteria. This is an application decision, not a
determination of assignment completion or grade.

The [harness review](../evaluation/results/harness-review.md) notes that a valid case
returning `INVALID_INPUT` can pass the structural-shape gate, missing runtime metadata
does not block a pending result, and sentence counting is heuristic. Both recorded
runs had successful classifications for all 18 trials; human reason review remains
necessary. Run metadata identifies the dataset, harness, and model, but does not
record a fingerprint of the application source used for each run.

## Original evidence

- Initial: [summary](../evaluation/results/initial/summary.json),
  [trials](../evaluation/results/initial/trials.jsonl),
  [behavioral checks](../evaluation/results/initial/behavioral.jsonl), and
  [human review](../evaluation/results/initial/human-review.json).
- Post-repair: [summary](../evaluation/results/post-repair/summary.json),
  [trials](../evaluation/results/post-repair/trials.jsonl),
  [behavioral checks](../evaluation/results/post-repair/behavioral.jsonl), and
  [human review](../evaluation/results/post-repair/human-review.json).
- [Harness review](../evaluation/results/harness-review.md),
  [T021 feedback](../evaluation/results/feedback.md), and
  [final human review](../evaluation/results/human-review.md).
