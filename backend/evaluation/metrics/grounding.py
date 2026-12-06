from typing import Optional


def evaluate_grounding(response: str, evidence: Optional[str]) -> dict:
    if not evidence or not evidence.strip():
        return {"score": None, "passed": None,
                "explanation": "Evidence was not provided, so grounding could not be checked."}
    answer_terms = set(response.casefold().split())
    evidence_terms = set(evidence.casefold().split())
    overlap = len(answer_terms & evidence_terms) / max(1, len(answer_terms))
    score = round(overlap * 100)
    return {"score": score, "passed": score >= 20,
            "explanation": "Evidence overlap is a heuristic, not a factuality guarantee."}
