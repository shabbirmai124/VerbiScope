import hashlib
import hmac
import os
from typing import Optional


def verify_api_key(candidate: str, expected: Optional[str] = None) -> bool:
    """Compare a bearer token with VERBISCOPE_API_KEY using constant-time comparison."""
    configured = expected or os.getenv("VERBISCOPE_API_KEY", "")
    if not configured or not candidate:
        return False
    return hmac.compare_digest(hashlib.sha256(candidate.encode()).digest(),
                               hashlib.sha256(configured.encode()).digest())
