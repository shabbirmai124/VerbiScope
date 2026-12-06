from fastapi import APIRouter
from backend.api.schemas.evaluations import EvaluationRequest, QuickEvaluationRequest
from backend.evaluation.engine import evaluate_case
from backend.evaluation.runner import run_evaluation

router = APIRouter(prefix="/api/v1/evaluations", tags=["evaluations"])


@router.post("")
def create_evaluation(payload: EvaluationRequest):
    cases = [case.model_dump() for case in payload.cases]
    return run_evaluation(cases, payload.responses, threshold=payload.threshold)


@router.post("/quick")
def quick_evaluation(payload: QuickEvaluationRequest):
    result = evaluate_case({"input": payload.input, "expected_answer": payload.expected_answer}, payload.response)
    return result


@router.get("/health")
def evaluations_health():
    return {"status": "ready", "persistence": "not-configured"}
