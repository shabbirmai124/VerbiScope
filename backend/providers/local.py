from .compatible import CompatibleProvider


class LocalProvider(CompatibleProvider):
    def __init__(self, *, model: str = "qwen2.5:7b", base_url: str = "http://localhost:11434/v1"):
        super().__init__(model=model, base_url=base_url)
