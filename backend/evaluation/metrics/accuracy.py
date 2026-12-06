from difflib import SequenceMatcher


def evaluate_accuracy(response: str, expected_answer: str) -> dict:
    """Transparent lexical baseline; use human-verified answers for release gates."""
    expected_tokens = set(expected_answer.casefold().split())
    response_tokens = set(response.casefold().split())
    if not expected_tokens:
        return {"score": None, "passed": None, "explanation": "No expected answer was supplied."}
    overlap = len(expected_tokens & response_tokens) / len(expected_tokens)
    sequence = SequenceMatcher(None, expected_answer.casefold(), response.casefold()).ratio()
    score = round((0.7 * overlap + 0.3 * sequence) * 100)
    return {"score": score, "passed": score >= 35,
            "explanation": "Lexical similarity baseline; not a verified correctness judgment."}
