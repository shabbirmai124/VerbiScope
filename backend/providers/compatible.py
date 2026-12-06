import os
from typing import Optional
from urllib.parse import urlparse
from openai import OpenAI


class CompatibleProvider:
    """OpenAI-compatible chat endpoint; credentials are read from the environment."""

    def __init__(self, *, model: Optional[str] = None, base_url: Optional[str] = None):
        resolved_url = base_url or os.getenv("MODEL_BASE_URL") or "https://api.openai.com/v1"
        parsed = urlparse(resolved_url)
        if parsed.scheme not in ("http", "https") or not parsed.netloc:
            raise ValueError("MODEL_BASE_URL must be a valid http or https URL.")

        api_key = os.environ.get("MODEL_API_KEY", "").strip()
        is_local = parsed.hostname in ("localhost", "127.0.0.1", "::1")
        if not api_key and not is_local:
            raise RuntimeError("MODEL_API_KEY must be configured for remote model providers.")

        self.client = OpenAI(api_key=api_key or "local-ollama", base_url=resolved_url)
        self.model = model or os.getenv("MODEL_NAME", "gpt-4o-mini")

    def generate(self, prompt: str, *, system: Optional[str] = None) -> str:
        messages = ([{"role": "system", "content": system}] if system else [])
        messages.append({"role": "user", "content": prompt})
        result = self.client.chat.completions.create(model=self.model, messages=messages)
        return result.choices[0].message.content or ""
