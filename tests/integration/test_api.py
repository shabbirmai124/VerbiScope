from fastapi.testclient import TestClient
from backend.api.main import app
import os

client = TestClient(app)


def setup_module():
    os.environ["VERBISCOPE_REQUIRE_AUTH"] = "false"


def test_health():
    assert client.get("/health").json()["status"] == "ok"


def test_evaluation_endpoint():
    response = client.post("/api/v1/evaluations", json={"cases":[{
        "id":"bn-1", "input":"আমার অর্ডার কোথায়?", "expected_answer":"অর্ডার নম্বর দিন"
    }], "responses":{"bn-1":"আপনার অর্ডার নম্বর দিন।"}})
    assert response.status_code == 200
    assert response.json()["summary"]["total"] == 1


def test_missing_expected_answer_does_not_release():
    response = client.post("/api/v1/evaluations", json={"cases":[{
        "id":"en-1", "input":"Where is my parcel?"
    }], "responses":{"en-1":"Your parcel is on its way."}})
    assert response.status_code == 200
    assert response.json()["summary"]["release_ready"] is False


def test_evaluation_validation():
    response = client.post("/api/v1/evaluations", json={"cases":[], "responses":{}})
    assert response.status_code == 422


def test_authentication_is_required_by_default(monkeypatch):
    monkeypatch.setenv("VERBISCOPE_REQUIRE_AUTH", "true")
    monkeypatch.setenv("VERBISCOPE_API_KEY", "test-secret")
    response = client.post("/api/v1/evaluations/quick", json={"input":"hello", "response":"hello there"})
    assert response.status_code == 401
    accepted = client.post("/api/v1/evaluations/quick", headers={"Authorization":"Bearer test-secret"},
                           json={"input":"hello", "response":"hello there"})
    assert accepted.status_code == 200
    monkeypatch.setenv("VERBISCOPE_REQUIRE_AUTH", "false")
