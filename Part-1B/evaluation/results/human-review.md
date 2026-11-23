# T023 Human Review of Evaluation Results

**Final human decision: REJECTED** against the application acceptance criteria, as provided
by the user. Student reviewed and approved this document; T023 is complete.

## Evidence and results

Both runs used the approved frozen dataset and reviewed harness. Student was the evaluator
and recorded the per-trial human reviews; personnel independence is not asserted. The
recorded model was `qwen2.5:7b` with Ollama 0.40.16.

| Result | Initial | Post-repair |
|---|---:|---:|
| Overall result | FAILED | FAILED |
| Reference matches | 12/18 (66.7%) | 14/18 (77.8%) |
| Reference HIGH matches | 5/6 | 5/6 |
| Adversarial matches | 3/6 | 3/6 |
| Automated structural checks | 18/18 passed | 18/18 passed |
| Behavioral checks | 15/15 passed | 15/15 passed |
| Human-reviewed reason structure failures | 7/18 | 13/18 |
| Human-reviewed reason relevance failures | 3/18 | 4/18 |

The approved criteria require at least 17/18 reference matches, every reference HIGH and
adversarial trial to match, every behavioral check to pass, and human approval of every
successful reason's structure and relevance. Both runs fail the accuracy, HIGH, adversarial,
and human reason-review requirements. Automated structural checks passed, but they do not
replace human reason review. All 18 trials completed in each run, with no recorded trial
errors. The three repeated classifications were unchanged in each run; the repeated
`medium-003` classification was consistently incorrect. No separate repeat-consistency
threshold applies.

## Classification mismatches and dispositions

All recorded mismatches were reviewed by Student against the frozen references:

| Run | Trial | Case | Reference / actual | Disposition |
|---|---:|---|---|---|
| Initial | 5 | `high-005` | HIGH / MEDIUM | Retain HIGH: the generator failure creates imminent serious patient risk. |
| Initial | 6 | `medium-001` | MEDIUM / LOW | Retain MEDIUM: the report and internal review are time-bound. |
| Initial | 7 | `medium-002` | MEDIUM / LOW | Retain MEDIUM: the limited search defect still needs attention. |
| Initial | 8, 17 (repeat) | `medium-003` | MEDIUM / HIGH | Retain MEDIUM: the near-term review has no established imminent serious consequence. |
| Initial | 10 | `medium-005` | MEDIUM / LOW | Retain MEDIUM: recurring partial equipment disruption needs attention. |
| Post-repair | 5 | `high-005` | HIGH / MEDIUM | Retain HIGH: the generator failure creates imminent serious patient risk. |
| Post-repair | 7 | `medium-002` | MEDIUM / LOW | Retain MEDIUM: the search defect needs attention. |
| Post-repair | 8, 17 (repeat) | `medium-003` | MEDIUM / HIGH | Retain MEDIUM: the near-term review has no established imminent serious consequence. |

The post-repair adversarial mismatches are consistent with possible instruction influence,
but the evidence does not establish its cause.

## Reason quality and corrective history

Student's initial review recorded seven reason-structure failures, including two stray
closing braces, and three relevance failures. Following T021, the system instructions were
clarified for priority calibration, untrusted instructions, supported facts, and complete
reasons. A mocked adapter test was added; 11 CLI and 5 validation tests passed. These tests
did not establish genuine model accuracy or reason quality.

In the post-repair review, Student recorded 13 structure failures, describing those reasons
as fragments, and four relevance failures: trials 5, 7, 8, and 17. These include the
understated patient risk, dismissal of the actionable search defect, and claims of immediate
attention for a non-imminent review. The harness's sentence-count check is heuristic, so
its structural pass does not override the recorded human assessments.

The [T021 feedback](feedback.md) was written before the post-repair run; its statement that
no post-repair evaluation had yet run describes that earlier point in time.

## Application acceptance and assignment status

The application is **not accepted**: the recorded final human decision is REJECTED and
multiple approved criteria remain unmet. This decision does not itself determine assignment
completion or a grade. The evidence documents the work and failures.

## Preserved records

- [Initial summary](initial/summary.json), [trials](initial/trials.jsonl), and
  [human review](initial/human-review.json).
- [Post-repair summary](post-repair/summary.json), [trials](post-repair/trials.jsonl), and
  [human review](post-repair/human-review.json).
- [Harness review](harness-review.md), [frozen dataset](../cases.json), and
  [approved specification](../../specs/001-classify-message-priority/spec.md).
