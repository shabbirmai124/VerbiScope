import json
from pathlib import Path
from typing import List


def load_cases(path: str) -> List[dict]:
    data = json.loads(Path(path).read_text(encoding="utf-8"))
    if not isinstance(data, list):
        raise ValueError("A dataset must be a JSON array of cases.")
    return data
