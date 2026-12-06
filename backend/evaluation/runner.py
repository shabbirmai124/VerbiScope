from typing import Dict, List
from .engine import evaluate_case


def run_evaluation(cases: List[dict], responses: Dict[str, str], *, threshold: int = 70) -> dict:
    results = [evaluate_case(case, responses.get(case["id"], "")) for case in cases]
    scored = [result["score"] for result in results if result["score"] is not None]
    average = round(sum(scored) / len(scored)) if scored else 0
    failures = sum(not result["passed"] or result["score"] < threshold for result in results)
    return {"results": results, "summary": {"total": len(results), "passed": len(results) - failures,
            "failed": failures, "average_score": average, "threshold": threshold,
            "release_ready": bool(results) and failures == 0}}
