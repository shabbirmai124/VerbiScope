from typing import Protocol
from typing import Optional


class ChatProvider(Protocol):
    def generate(self, prompt: str, *, system: Optional[str] = None) -> str: ...
