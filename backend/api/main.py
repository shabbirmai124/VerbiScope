import os
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from backend.api.routes.evaluations import router as evaluations_router

app = FastAPI(
    title="VerbiScope API",
    version="0.1.0",
    description="Language-aware, explainable chatbot quality evaluations.",
    contact={"name": "Md Shabbir Mia", "email": "shabbirmia520@gmail.com"},
)
app.add_middleware(CORSMiddleware, allow_origins=["http://localhost:3000"],
                   allow_credentials=True, allow_methods=["GET", "POST"], allow_headers=["Authorization", "Content-Type"])
app.include_router(evaluations_router)


@app.middleware("http")
async def require_api_key_for_evaluations(request: Request, call_next):
    configured_key = os.getenv("VERBISCOPE_API_KEY", "")
    if request.url.path.startswith("/api/v1/") and os.getenv("VERBISCOPE_REQUIRE_AUTH", "true").lower() == "true":
        if not configured_key:
            return JSONResponse({"detail": "API authentication is enabled but VERBISCOPE_API_KEY is not configured."}, status_code=503)
        from backend.api.auth.security import verify_api_key
        authorization = request.headers.get("authorization", "")
        candidate = authorization[len("Bearer "):] if authorization.startswith("Bearer ") else ""
        if not verify_api_key(candidate, configured_key):
            return JSONResponse({"detail": "A valid bearer API key is required."}, status_code=401)
    return await call_next(request)


@app.get("/health")
def health():
    return {"status": "ok", "service": "verbiscope-api"}
