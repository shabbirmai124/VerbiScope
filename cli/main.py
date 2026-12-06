import argparse
import json
import os
import sys
import httpx
from typing import Dict
from config import load_cases


def main() -> int:
    parser = argparse.ArgumentParser(description="Run VerbiScope multilingual evaluations")
    parser.add_argument("dataset", help="Path to a JSON array of test cases")
    parser.add_argument("--responses", required=True, help="JSON object mapping case IDs to chatbot responses")
    parser.add_argument("--base-url", default=os.getenv("VERBISCOPE_URL", "http://localhost:8000"))
    parser.add_argument("--threshold", type=int, default=70)
    args = parser.parse_args()
    cases = load_cases(args.dataset)
    responses: Dict[str, str] = json.loads(args.responses)
    if not 0 <= args.threshold <= 100:
        parser.error("--threshold must be between 0 and 100")
    headers = {}
    if os.getenv("VERBISCOPE_API_KEY"):
        headers["Authorization"] = f"Bearer {os.environ['VERBISCOPE_API_KEY']}"
    response = httpx.post(f"{args.base_url.rstrip('/')}/api/v1/evaluations",
                          json={"cases": cases, "responses": responses, "threshold": args.threshold},
                          headers=headers, timeout=60)
    response.raise_for_status()
    result = response.json()
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0 if result["summary"]["release_ready"] else 1


if __name__ == "__main__":
    sys.exit(main())
