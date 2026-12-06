from .compatible import CompatibleProvider
from typing import Optional


class OpenAIProvider(CompatibleProvider):
    def __init__(self, *, model: Optional[str] = None):
        super().__init__(model=model, base_url="https://api.openai.com/v1")
