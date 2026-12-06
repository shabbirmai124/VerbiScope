from .language import BENGALI, LATIN, detect_language


def evaluate_code_switch(user_message: str, response: str) -> dict:
    requested = detect_language(user_message)
    mixed = requested == "banglish"
    response_mixed = bool(BENGALI.search(response) and LATIN.search(response))
    passed = not mixed or response_mixed
    return {"applicable": mixed, "passed": passed if mixed else True,
            "score": (100 if passed else 35) if mixed else None,
            "explanation": "Mixed Bengali and Latin writing was preserved." if passed else
            "The Banglish input was answered without mixed-language text."}
