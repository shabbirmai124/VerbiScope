# VerbiScope

**Test every language before you ship.** VerbiScope is a developer tool for evaluating multilingual chatbot responses before a prompt or model change reaches customers. The starter focuses on Bengali, English, and Bengali-English conversations, including Bangla transliterated into Latin script.

> **Project maturity:** this repository is a runnable MVP scaffold, not a production SaaS. The evaluation API and CLI work today. Dashboard records are sample data, and the SQL schema is a design artifact: projects, datasets, runs, reports, and review decisions are not yet backed by a live database. No customer data is retained by the API.

## Product scope

The initial customer is an AI agency delivering multilingual support chatbots. VerbiScope accepts a reviewed test set and the chatbot responses for each case, checks language/script consistency, code switching, answer overlap, evidence overlap and common personal-data patterns, then emits per-case results and a release decision. Use deterministic checks where possible. A machine score is not a substitute for native-speaker judgment.

Implemented in this repository:

- Responsive Next.js/TypeScript dashboard prototype with workspace navigation, sample metrics, case search/filter, case detail drawer, CSV export, and project/suite dialogs.
- FastAPI endpoints: `GET /health`, `GET /api/v1/evaluations/health`, `POST /api/v1/evaluations`, and `POST /api/v1/evaluations/quick`.
- Evaluation engine with language, code-switch, lexical-baseline accuracy, evidence-overlap grounding, and email/phone/card pattern detection/redaction.
- Bengali, English and Banglish sample support cases; Python CLI and SDK; OpenAI-compatible provider adapters; PostgreSQL schema; Dockerfiles/Compose; composite GitHub Action; CI workflow.

Not yet implemented: dashboard-to-API data loading, project/dataset CRUD APIs, run persistence, background jobs, human review workflow, prompt/model comparisons, subscription billing, organization login, key management UI, or multi-tenant authorization. Provider adapters generate a model response when called from your integration; they are not exposed as a public “connect any chatbot” feature.

## Requirements

- Python **3.11 or newer** (the package metadata and CI target Python 3.11/3.12).
- Node.js **22 or newer** and npm.
- Docker Desktop is optional for local API/dashboard development and required only for the Compose stack.
- Internet access is needed once to install npm and Python dependencies.

## Quick start: API

PowerShell from the repository root:

```powershell
py -3.11 -m venv .venv
.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install -e ".[dev]"
$env:VERBISCOPE_API_KEY = "local-development-key"
uvicorn backend.api.main:app --reload
```

The API listens on `http://localhost:8000`; interactive documentation is at `http://localhost:8000/docs`. API routes require a bearer key by default. The local development example above sets the key; send it as `Authorization: Bearer local-development-key`. Set `VERBISCOPE_REQUIRE_AUTH=false` only for isolated local work. Do not disable authentication on a network-facing instance. This starter uses one shared key, not user accounts, scoped keys, or tenant isolation.

Example quick check:

```powershell
Invoke-RestMethod -Method Post `
  -Uri http://localhost:8000/api/v1/evaluations/quick `
  -Headers @{ Authorization = "Bearer local-development-key" } `
  -ContentType application/json `
  -Body '{"input":"amar parcel ta asheni","response":"Sorry, apnar order ID dile tracking check kore janacchi.","expected_answer":"Ask for order ID and check tracking."}'
```

Example batch request:

```json
{
  "cases": [
    {"id":"mix-1","input":"amar parcel koi?","expected_answer":"Order ID dile tracking check korbo.","evidence":"Delivery updates require an order ID."}
  ],
  "responses": {"mix-1":"Order ID dile ami tracking check kore janacchi."},
  "threshold": 70
}
```

Send it to `POST /api/v1/evaluations` with JSON content type and bearer authorization. The response includes per-check details and `summary.release_ready`. Missing responses count as empty responses and fail the relevant checks. Invalid requests receive standard FastAPI validation errors.

## Dashboard

```powershell
npm install
npm run dev
```

Open `http://localhost:3000`. This dashboard currently displays seeded example results. Search, filtering, case details, dialogs, quick local language preview and CSV export are interactive; the “run evaluation” button is a demo interaction and does not call the batch API. Do not interpret the shown KPI totals or language breakdown as live measurements. The quick checker is a simple client-side preview; the API quick endpoint is available separately.

## CLI and Python SDK

The CLI calls a running API and returns exit code 1 when the configured quality gate fails:

```powershell
$env:VERBISCOPE_API_KEY = "local-development-key"
$responses = '{"mix-delivery-001":"Sorry, apnar order number dile tracking check kore janacchi."}'
python cli/main.py datasets/banglish/customer_support.json --responses $responses --threshold 70
```

Install the SDK from the repository root with `python -m pip install -e sdk/python`, then:

```python
from verbiscope import VerbiScope

cases = [{"id": "mix-1", "input": "amar parcel koi?", "expected_answer": "Order ID dile tracking check korbo."}]
with VerbiScope(api_key="local-development-key") as client:
    report = client.evaluate(cases, {"mix-1": "Order ID dile tracking check kore janacchi."})
    print(report["summary"])
```

## Scoring, privacy, and release gates

- Script detection is deterministic for Bengali Unicode. Banglish transliteration uses a small editable word list and will misclassify unseen spellings, names, and short messages. It is not a general language-identification model.
- Accuracy is token overlap plus string similarity. Grounding is word overlap with supplied evidence. Both are weak baselines and can reward fluent but incorrect answers.
- Language mismatch and unsafe personal-data patterns fail a case. Accuracy is also required for release readiness when an expected answer is supplied. Grounding currently contributes a score but is not a factuality guarantee.
- Safety scanning catches common email, phone and payment-card-shaped strings only. It is not comprehensive DLP. The response field is redacted in API results; submitted requests are processed in memory and are not persisted by this code.
- Every result says human review is required. Review and calibrate against native-speaker labels before using any threshold to block production. Do not submit confidential customer content without appropriate consent and controls.
- Shared-key API authentication is not enterprise authentication. Put the service behind a properly configured TLS reverse proxy, rotate secrets, restrict access, and implement identity/tenant isolation before a public launch.

## Docker Compose

Set a strong local API key first. Compose starts Postgres, API, and dashboard:

```powershell
$env:VERBISCOPE_API_KEY = "replace-with-a-long-random-secret"
$env:POSTGRES_PASSWORD = "replace-with-a-local-database-password"
docker compose up --build
```

Dashboard: `http://localhost:3000`; API: `http://localhost:8000`. Compose initializes the schema but the current API does not connect to Postgres yet. The database is therefore reserved for the next persistence implementation. The compose defaults are for local development only; do not reuse them in deployment.

## GitHub Action

The composite action in `integrations/github-action` expects a reachable VerbiScope API, a Python installation with this project’s dependencies installed, and case responses. Add `VERBISCOPE_API_KEY` as a GitHub secret. Example workflow step:

```yaml
- uses: actions/checkout@v4
- uses: actions/setup-python@v5
  with:
    python-version: "3.11"
- run: pip install -e .
- uses: your-org/verbiscope/integrations/github-action@main
  with:
    dataset: datasets/banglish/customer_support.json
    responses: '{"mix-delivery-001":"Sorry, apnar order ID dile tracking check korbo."}'
    base-url: ${{ vars.VERBISCOPE_API_URL }}
  env:
    VERBISCOPE_API_KEY: ${{ secrets.VERBISCOPE_API_KEY }}
```

The sample action currently interpolates response JSON into a shell command. Use only trusted workflow input; before distributing this action broadly, change it to pass data through an environment file or a dedicated action script to avoid shell-injection risks.

## Repository map

```text
apps/dashboard/       Next.js dashboard prototype
backend/api/          FastAPI app, routes, schemas and shared-key auth
backend/evaluation/   Evaluation runner and metric implementations
backend/providers/    OpenAI-compatible, OpenAI and local provider adapters
cli/                  Batch CLI and dataset loader
sdk/python/           Synchronous Python HTTP client
datasets/{bengali,english,banglish}/  Starter customer-support cases
database/             Initial PostgreSQL schema (not wired to API yet)
integrations/         GitHub composite action
docker/               API and dashboard container definitions
tests/                Engine and API tests
```

## Development checks

```powershell
python -m pytest -q
python -m compileall -q backend cli sdk/python/src/verbiscope tests
npm --workspace apps/dashboard run lint
npm --workspace apps/dashboard run build
```

Backend tests cover language mismatch, privacy redaction, API validation, authentication and release blocking. Frontend lint/build require installed npm dependencies. CI installs and runs both sets on GitHub Actions.

## Next milestones

1. Validate willingness to pay with 15–20 multilingual chatbot agencies before expanding the product.
2. Native-speaker curate and label 60–100 Bengali, English and Banglish support cases.
3. Wire project/dataset/run APIs to Postgres, add migrations and retention controls.
4. Add real provider/chatbot adapters, version comparisons, auditable human review, and a secure organization identity model.
5. Calibrate release thresholds against reviewer agreement and pilot customer requirements.

Pricing in the original idea brief is a hypothesis. Validate with customers. VerbiScope is a working name; independently check domains and relevant trademark databases before branding investment.
