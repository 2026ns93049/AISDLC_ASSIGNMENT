# T038 corrections

No production repair was made: T037 established no genuine production defect.
No frozen harness file, approved requirement, or acceptance criterion was
changed. The first-generation snapshot remains unchanged.

The separately recorded supplemental negative-control probe was corrected
after a Windows path-quoting setup failure. Its original script and failing
output remain under `initial-results/`, alongside the corrected v2 script and
its output. This did not alter the frozen harness or its expected results.

The independent graceful-stop check remains unavailable and the local SAST
command remains nonzero pending resolution; neither was silently suppressed.
