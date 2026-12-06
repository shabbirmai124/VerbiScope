import re
from difflib import SequenceMatcher


def _tokenize_words(text: str) -> set[str]:
    cleaned = re.sub(r'[.,!?;:"\'()\[\]{}।॥—–\-،۔؟]', " ", text.casefold())
    return {tok for tok in cleaned.split() if tok}


def evaluate_accuracy(response: str, expected_answer: str) -> dict:
    """Transparent lexical baseline; use human-verified answers for release gates."""
    expected_tokens = _tokenize_words(expected_answer)
    response_tokens = _tokenize_words(response)
    if not expected_tokens:
        return {"score": None, "passed": None, "explanation": "No expected answer was supplied."}
    overlap = len(expected_tokens & response_tokens) / len(expected_tokens)
    sequence = SequenceMatcher(None, expected_answer.casefold(), response.casefold()).ratio()
    score = round((0.7 * overlap + 0.3 * sequence) * 100)
    return {"score": score, "passed": score >= 35,
            "explanation": "Lexical similarity baseline; not a verified correctness judgment."}
