from pydantic import BaseModel, Field
from typing import Dict, List, Optional


class EvaluationCase(BaseModel):
    id: str = Field(min_length=1, max_length=100)
    input: str = Field(min_length=1, max_length=20_000)
    expected_answer: str = Field(default="", max_length=20_000)
    evidence: Optional[str] = Field(default=None, max_length=20_000)


class EvaluationRequest(BaseModel):
    cases: List[EvaluationCase] = Field(min_length=1, max_length=500)
    responses: Dict[str, str]
    threshold: int = Field(default=70, ge=0, le=100)


class QuickEvaluationRequest(BaseModel):
    input: str = Field(min_length=1, max_length=20_000)
    response: str = Field(min_length=1, max_length=20_000)
    expected_answer: str = Field(default="", max_length=20_000)
