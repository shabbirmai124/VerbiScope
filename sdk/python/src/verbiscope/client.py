import httpx
from typing import Dict, List


class VerbiScope:
    def __init__(self, api_key: str, base_url: str = "http://localhost:8000"):
        headers = {"Authorization": f"Bearer {api_key}"} if api_key else {}
        self._client = httpx.Client(base_url=base_url.rstrip("/"), headers=headers, timeout=30)

    def evaluate(self, cases: List[dict], responses: Dict[str, str], threshold: int = 70) -> dict:
        result = self._client.post("/api/v1/evaluations", json={
            "cases": cases, "responses": responses, "threshold": threshold,
        })
        result.raise_for_status()
        return result.json()

    def close(self) -> None:
        self._client.close()

    def __enter__(self):
        return self

    def __exit__(self, *_exc):
        self.close()
