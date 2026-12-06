import argparse
import json
import os
import sys
from typing import Dict
from urllib.parse import urlparse
import httpx
from config import load_cases


def _validate_base_url(url: str) -> str:
    parsed = urlparse(url)
    if parsed.scheme not in ("http", "https") or not parsed.netloc:
        raise ValueError("VERBISCOPE_URL / --base-url must be a valid http or https URL.")
    return url.rstrip("/")


def main() -> int:
    parser = argparse.ArgumentParser(description="Run VerbiScope multilingual evaluations")
    parser.add_argument("dataset", help="Path to a JSON array of test cases")
    parser.add_argument("--responses", required=True, help="JSON object mapping case IDs to chatbot responses")
    parser.add_argument("--base-url", default=os.getenv("VERBISCOPE_URL", "http://localhost:8000"))
    parser.add_argument("--threshold", type=int, default=70)
    args = parser.parse_args()

    cases = load_cases(args.dataset)
    parsed_responses = json.loads(args.responses)
    if not isinstance(parsed_responses, dict) or not all(
        isinstance(k, str) and isinstance(v, str) for k, v in parsed_responses.items()
    ):
        parser.error("--responses must be a JSON object mapping string case IDs to string responses")
    responses: Dict[str, str] = parsed_responses

    if not 0 <= args.threshold <= 100:
        parser.error("--threshold must be between 0 and 100")

    base_url = _validate_base_url(args.base_url)
    headers = {}
    if os.getenv("VERBISCOPE_API_KEY"):
        headers["Authorization"] = f"Bearer {os.environ['VERBISCOPE_API_KEY']}"
    response = httpx.post(
        f"{base_url}/api/v1/evaluations",
        json={"cases": cases, "responses": responses, "threshold": args.threshold},
        headers=headers,
        timeout=60,
    )
    response.raise_for_status()
    result = response.json()
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0 if result["summary"]["release_ready"] else 1


if __name__ == "__main__":
    sys.exit(main())
