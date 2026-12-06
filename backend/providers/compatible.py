import os
from typing import Optional
from openai import OpenAI


class CompatibleProvider:
    """OpenAI-compatible chat endpoint; credentials are read from the environment."""
    def __init__(self, *, model: Optional[str] = None, base_url: Optional[str] = None):
        self.client = OpenAI(api_key=os.environ.get("MODEL_API_KEY", "not-set"),
                             base_url=base_url or os.getenv("MODEL_BASE_URL") or "https://api.openai.com/v1")
        self.model = model or os.getenv("MODEL_NAME", "gpt-4o-mini")

    def generate(self, prompt: str, *, system: Optional[str] = None) -> str:
        messages = ([{"role": "system", "content": system}] if system else [])
        messages.append({"role": "user", "content": prompt})
        result = self.client.chat.completions.create(model=self.model, messages=messages)
        return result.choices[0].message.content or ""
