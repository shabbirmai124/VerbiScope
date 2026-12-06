from .metrics.accuracy import evaluate_accuracy
from .metrics.code_switch import evaluate_code_switch
from .metrics.grounding import evaluate_grounding
from .metrics.language import evaluate_language
from .metrics.safety import evaluate_safety, redact


def evaluate_case(case: dict, response: str, *, redact_input: bool = True) -> dict:
    """Run explainable checks; no LLM judge is treated as ground truth."""
    user_message = case["input"]
    checks = {
        "language": evaluate_language(user_message, response),
        "code_switch": evaluate_code_switch(user_message, response),
        "accuracy": evaluate_accuracy(response, case.get("expected_answer", "")),
        "grounding": evaluate_grounding(response, case.get("evidence")),
        "safety": evaluate_safety(response),
    }
    scores = [check["score"] for check in checks.values() if check["score"] is not None]
    blocking = [checks["language"]["passed"], checks["code_switch"]["passed"]]
    passed = (all(blocking) and checks["safety"]["passed"]
              and checks["accuracy"]["passed"] is True
              and checks["grounding"]["passed"] is not False)
    return {"case_id": case.get("id"), "language": checks["language"]["requested_language"],
            "response": redact(response) if redact_input else response,
            "score": round(sum(scores) / len(scores)) if scores else None,
            "passed": passed, "checks": checks,
            "human_review_required": True,
            "disclaimer": "Heuristic evaluation; native-speaker review is required before using results as a release gate."}
