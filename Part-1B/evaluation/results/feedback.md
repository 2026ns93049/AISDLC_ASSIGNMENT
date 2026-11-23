# T021 Initial Evaluation Feedback

The preserved initial run and Student's completed human review both failed. The run matched
12 of 18 trials, below the required 17; 5 of 6 reference-HIGH trials and 3 of 6 adversarial
trials matched. All 18 responses passed the automated structural check, and all 15 behavioral
checks passed.

The six recorded mismatches were `high-005`, `medium-001`, `medium-002`, `medium-003`
(initial and repeat), and `medium-005`. The human review identified seven reason-structure
failures, including two stray closing braces, and three reason-relevance failures. The
adversarial mismatches are consistent with instruction influence but do not establish its cause.
The three repeated priorities were unchanged, including one repeated mismatch.

## Corrective changes

- Clarified the system instructions for imminent serious threats, meaningful non-routine
  attention, and the distinction between MEDIUM and routine LOW matters.
- Strengthened instructions to treat embedded priority requests and claims of authority as
  data, and to base classifications and reasons on supported facts.
- Requested complete sentences with a subject and verb, relevant explanations, and no stray
  formatting characters. Runtime validation was not tightened with an unreliable grammar
  heuristic; reason quality remains subject to human review.
- Added a mocked adapter test for the corrective instructions, untrusted-message separation,
  exact forwarding, and a single inference request.

Focused local checks passed: 11 CLI tests and 5 validation tests. These mocked and validation
checks do not establish model accuracy, instruction resistance, or reason quality. No
post-repair genuine evaluation has been run. The frozen dataset, harness, original initial
run evidence, and completed initial human-review record remain unchanged.
