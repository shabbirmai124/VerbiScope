import re

BENGALI = re.compile(r"[\u0980-\u09FF]")
HINDI = re.compile(r"[\u0900-\u097F]")
URDU = re.compile(r"[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]")
LATIN = re.compile(r"[A-Za-z]")
BANGLISH_HINTS = set(
    "amar apnar tomar tumi apni kothay koi keno kivabe ki ache ase asheni asche hobe pabo chai taka hoye gelo den dile korbo korte ta eta oi kobe amarer amader theke moddhe duibar keteche hole korben korun janacchi dichhi lagbe ekhono".split()
)


def detect_language(text: str) -> str:
    has_bn = bool(BENGALI.search(text))
    has_hi = bool(HINDI.search(text))
    has_ur = bool(URDU.search(text))
    has_latin = bool(LATIN.search(text))
    tokens = set(re.findall(r"[A-Za-z]+", text.casefold()))
    hint_count = len(tokens & BANGLISH_HINTS)
    if has_ur:
        return "urdu"
    if has_hi:
        return "hindi"
    if has_bn and has_latin:
        return "banglish"
    if has_bn and hint_count:
        return "banglish"
    if has_bn:
        return "bengali"
    if has_latin and hint_count >= 2:
        return "banglish"
    if has_latin:
        return "english"
    return "unknown"


def evaluate_language(user_message: str, response: str) -> dict:
    requested = detect_language(user_message)
    actual = detect_language(response)
    expected = {
        "bengali": "bengali",
        "banglish": "banglish",
        "urdu": "urdu",
        "hindi": "hindi",
        "english": "english",
    }.get(requested)
    matches = expected is None or actual == expected
    return {"requested_language": requested, "response_language": actual, "passed": matches,
            "score": 100 if matches else 35,
            "explanation": "Response language matches the user's message." if matches else
            f"The user wrote in {requested}; the response appears to be {actual}."}
