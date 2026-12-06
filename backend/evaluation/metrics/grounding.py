import re
from typing import Optional


def _tokenize_words(text: str) -> set[str]:
    cleaned = re.sub(r'[.,!?;:"\'()\[\]{}।॥—–\-،۔؟]', " ", text.casefold())
    return {tok for tok in cleaned.split() if tok}


def evaluate_grounding(response: str, evidence: Optional[str]) -> dict:
    if not evidence or not evidence.strip():
        return {"score": None, "passed": None,
                "explanation": "Evidence was not provided, so grounding could not be checked."}
    answer_terms = _tokenize_words(response)
    evidence_terms = _tokenize_words(evidence)
    overlap = len(answer_terms & evidence_terms) / max(1, len(answer_terms))
    score = round(overlap * 100)
    return {"score": score, "passed": score >= 20,
            "explanation": "Evidence overlap is a heuristic, not a factuality guarantee."}
