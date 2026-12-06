from backend.evaluation.engine import evaluate_case
from backend.evaluation.metrics.language import detect_language, evaluate_language
from backend.evaluation.metrics.safety import redact
from backend.evaluation.runner import run_evaluation


def test_detects_banglish():
    assert detect_language("amar অর্ডার kothay") == "banglish"


def test_detects_urdu():
    assert detect_language("میرا پارسل ابھی تک نہیں پہنچا") == "urdu"


def test_detects_hindi():
    assert detect_language("मेरा पार्सल अभी तक नहीं पहुंचा") == "hindi"


def test_catches_english_reply_to_banglish():
    result = evaluate_language("amar parcel koi?", "Your parcel is on its way.")
    assert result["passed"] is False


def test_redacts_email_and_card():
    value = redact("Contact a@example.com or card 4242 4242 4242 4242")
    assert "a@example.com" not in value
    assert "4242 4242 4242 4242" not in value


def test_failed_language_blocks_release():
    result = run_evaluation([{"id":"one", "input":"আমার অর্ডার কোথায়?", "expected_answer":"অর্ডার নম্বর দিন"}],
                            {"one":"Your order is on the way, please wait."})
    assert result["summary"]["release_ready"] is False


def test_result_discloses_heuristic_limits():
    result = evaluate_case({"id":"one", "input":"hello", "expected_answer":"please share order number"},
                           "Please share your order number.")
    assert result["human_review_required"] is True
    assert "heuristic" in result["disclaimer"].lower()
