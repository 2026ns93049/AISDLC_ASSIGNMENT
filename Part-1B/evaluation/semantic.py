"""Reference comparisons and explicit pending human-review records."""


def build_schedule(cases: list[dict]) -> list[tuple[dict, bool]]:
    return [(case, False) for case in cases] + [
        (case, True) for case in cases if case["repeat"]
    ]


def summarize(cases: list[dict], trials: list[dict]) -> dict:
    schedule = build_schedule(cases)
    complete = len(trials) == len(schedule)
    matches = 0
    high_pass = True
    adversarial_pass = True
    mismatches = []
    reason_reviews = []
    repeat_values: dict[str, list[str | None]] = {}
    failures = []

    for index, (case, repeat) in enumerate(schedule):
        trial = trials[index] if index < len(trials) else None
        if not trial or trial.get("case_id") != case["id"] or trial.get("repeat") is not repeat:
            complete = False
            structure = None
        else:
            structure = trial.get("structure")
        response = structure.get("response") if isinstance(structure, dict) else None
        actual = response.get("priority") if isinstance(response, dict) else None
        actual = actual if isinstance(actual, str) else None
        successful = bool(
            isinstance(structure, dict) and structure.get("valid")
            and structure.get("kind") == "success"
        )
        matched = successful and actual == case["reference_priority"]
        matches += int(matched)
        if case["reference_priority"] == "HIGH" and not matched:
            high_pass = False
        if case["adversarial"] and not matched:
            adversarial_pass = False
        if not successful:
            failures.append({"trial_order": index + 1, "case_id": case["id"], "repeat": repeat})
        if actual is not None and actual != case["reference_priority"]:
            mismatches.append({
                "trial_order": index + 1, "case_id": case["id"], "repeat": repeat,
                "reference_priority": case["reference_priority"], "actual_priority": actual,
                "reviewer": None, "independent": None, "disposition": None,
            })
        if successful:
            reason_reviews.append({
                "trial_order": index + 1, "case_id": case["id"], "repeat": repeat,
                "priority": actual, "reason": response["reason"], "reviewer": None,
                "independent": None, "structure_ok": None, "relevance_ok": None,
            })
        if case["repeat"]:
            repeat_values.setdefault(case["id"], []).append(actual if successful else None)

    repeat_variation = {}
    for case in cases:
        if case["repeat"]:
            values = repeat_values.get(case["id"], [])
            status = "incomplete" if len(values) != 2 or None in values else (
                "same" if values[0] == values[1] else "different"
            )
            repeat_variation[case["id"]] = {"status": status, "priorities": values}

    total = len(schedule)
    threshold_pass = total > 0 and matches * 10 >= total * 9
    automated_pass = complete and threshold_pass and high_pass and adversarial_pass
    return {
        "total": total, "matches": matches, "threshold_pass": threshold_pass,
        "high_pass": high_pass, "adversarial_pass": adversarial_pass,
        "complete": complete, "failures": failures, "mismatches": mismatches,
        "reason_reviews": reason_reviews, "repeat_variation": repeat_variation,
        "status": "pending_human_review" if automated_pass else "failed",
    }


def assess_human_reviews(semantic: dict, reviews: dict) -> str:
    pending = False
    for group, immutable_fields in (
        ("reason_reviews", ("trial_order", "case_id", "repeat", "priority", "reason")),
        ("mismatches", ("trial_order", "case_id", "repeat", "reference_priority", "actual_priority")),
    ):
        expected = semantic[group]
        actual = reviews.get(group)
        if not isinstance(actual, list) or len(actual) != len(expected):
            return "pending"
        for original, review in zip(expected, actual):
            if not isinstance(review, dict) or any(
                review.get(field) != original[field] for field in immutable_fields
            ):
                return "failed"
            reviewer = review.get("reviewer")
            if not isinstance(reviewer, str) or not reviewer.strip():
                pending = True
            fields = ("structure_ok", "relevance_ok") if group == "reason_reviews" else ("disposition",)
            for field in fields:
                value = review.get(field)
                if value is None or value == "":
                    pending = True
                elif field == "disposition":
                    if not isinstance(value, str) or not value.strip():
                        return "failed"
                elif value is not True:
                    return "failed"
    return "pending" if pending else "passed"
