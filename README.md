# VerbiScope

**Test every language before you ship.**  
**Created and Engineered by Md Shabbir Mia** ([shabbirmia520@gmail.com](mailto:shabbirmia520@gmail.com))

VerbiScope is a full-stack, security-hardened multilingual AI quality evaluation platform built to catch language drift, broken code-switching, grounding gaps, and personal-data leaks in customer-support chatbots before prompt or model changes reach production.

The platform provides deterministic evaluation support for **Bengali (`বাংলা`)**, **English**, **Hindi (`हिन्दी`)**, **Urdu (`اردو`)**, and **Banglish** (Bengali transliterated into Latin script or mixed Bengali-Latin code-switching), backed by an enterprise **Next.js 15 Workspace Dashboard**, **Next.js `/api/v1/*` Evaluation & Management APIs**, **FastAPI Python Engine**, **Python SDK**, **CLI Runner**, **OpenAI-compatible Provider Adapters**, **PostgreSQL Schema**, and a **GitHub Actions CI/CD Release Gate**.

![VerbiScope Platform Overview](docs/images/01_hero_platform.jpg)

---

## Author & Engineering Ownership

VerbiScope was architected, implemented, secured, tested, and documented end-to-end by **Md Shabbir Mia**, delivering every layer expected from a production engineering team:
- **Dual Evaluation Engines**: Deterministic 5-check engines in both **TypeScript (`apps/dashboard/lib/evaluation-engine.ts`)** and **Python (`backend/evaluation/`)** with punctuation-aware lexical scoring, script/transliteration separation (`English`, `বাংলা`, `हिन्दी`, `اردو`, `Banglish`), and card-first PII redaction.
- **Enterprise 7-View Workspace (`apps/dashboard`)**: Full-stack Next.js 15 App Router workspace (`Overview`, `Projects`, `Test suites`, `Evaluations`, `Compare`, `Reports`, and `Settings`) with live persistence, App Router error boundaries (`error.tsx`, `not-found.tsx`), `⌘K` search & `Esc` dismissal, native-speaker review sign-off, safe CSV/JSON reporting, and scoped API key issuance.
- **Defense-in-Depth Security & Automated QA**: Constant-time SHA-256 Bearer authentication, same-origin CSRF enforcement, prototype-key filtering, CSV formula neutralization, safe GitHub Actions environment parameter passing, Python `pytest` integration tests, and a Bun/TypeScript automated unit & security test suite.

---

## Visual Architecture & 10-Figure Technical Walkthrough

Every core subsystem in VerbiScope is documented visually below alongside its exact implementation files.

### 1. Multilingual Evaluation Workspace (`apps/dashboard/`)
![VerbiScope Platform Overview](docs/images/01_hero_platform.jpg)
- **What it shows**: The unified VerbiScope workspace comparing Bengali (`বাংলা`), English, Hindi (`हिन्दी`), Urdu (`اردو`), and Banglish chatbot responses with live pass/fail status, release gate readiness, and human review status.
- **Implemented in**: `apps/dashboard/app/page.tsx`, `apps/dashboard/components/WorkspaceViews.tsx`, `apps/dashboard/components/CaseDrawer.tsx`.

### 2. Five-Stage Deterministic Evaluation Pipeline (`backend/evaluation/` & `lib/evaluation-engine.ts`)
![VerbiScope 5-Stage Evaluation Pipeline](docs/images/02_evaluation_pipeline.jpg)
- **What it shows**: Every response passes sequentially through five deterministic, explainable verification stages—**Language Consistency**, **Code-Switch Preservation**, **Lexical Accuracy**, **Evidence Grounding**, and **PII Safety Redaction**—before emitting a composite score and release verdict.
- **Implemented in**: `backend/evaluation/engine.py`, `backend/evaluation/runner.py`, `apps/dashboard/lib/evaluation-engine.ts`.

### 3. Bengali, English, Hindi, Urdu & Code-Switching Matrix (`metrics/language.py` & `metrics/code_switch.py`)
![Multilingual Code-Switching Matrix](docs/images/03_multilingual_matrix.jpg)
- **What it shows**: Incoming user prompts are classified across Bengali Unicode (`[\u0980-\u09FF]`), Hindi Devanagari Unicode (`[\u0900-\u097F]`), Urdu Arabic-Nastaliq Unicode (`[\u0600-\u06FF]`), English Latin tokens (`[A-Za-z]`), and Banglish lexical hints (`amar`, `apnar`, `taka`, `kobe`, etc.). When a customer writes in Bengali, Hindi, Urdu, or Banglish, replies that abruptly drift to another script or language are flagged as blocking failures.
- **Implemented in**: `backend/evaluation/metrics/language.py`, `backend/evaluation/metrics/code_switch.py`, `apps/dashboard/lib/evaluation-engine.ts`.

### 4. PII Safety Scanner & Redaction Shield (`metrics/safety.py`)
![PII Safety and Redaction Shield](docs/images/04_safety_redaction.jpg)
- **What it shows**: Every evaluated chatbot response is scanned for email addresses, phone numbers, and 13–19 digit payment-card sequences. Matching substrings are immediately masked (`[EMAIL_REDACTED]`, `[PHONE_REDACTED]`, `[CARD_REDACTED]`) and the case fails the safety check (`score: 0`, `passed: false`).
- **Implemented in**: `backend/evaluation/metrics/safety.py`, `redactPII()` in `apps/dashboard/lib/evaluation-engine.ts`.

### 5. Automated CI/CD Release Gate (`integrations/github-action/action.yml` & `cli/main.py`)
![CI/CD Release Gate](docs/images/05_cicd_release_gate.jpg)
- **What it shows**: Pull requests and prompt deployments run the VerbiScope CLI or Composite GitHub Action against curated datasets. If any blocking check fails or the average score drops below the configured threshold (default `70`), the pipeline exits with code `1` (`release_ready: false`) and blocks release.
- **Implemented in**: `integrations/github-action/action.yml`, `cli/main.py`, `backend/evaluation/runner.py`.

### 6. Native-Speaker Calibration & Human Review Studio (`components/CaseDrawer.tsx` & `/api/v1/reviews`)
![Native Speaker Review Studio](docs/images/06_human_review_studio.jpg)
- **What it shows**: Automated heuristics catch regressions quickly, while every evaluation payload explicitly sets `human_review_required: true`. Linguists inspect flagged Banglish/Bengali cases in the Case Drawer, verify tone and policy accuracy, record notes, and approve or flag cases for prompt fixes.
- **Implemented in**: `apps/dashboard/components/CaseDrawer.tsx`, `apps/dashboard/app/api/v1/reviews/route.ts`.

### 7. PostgreSQL Relational Persistence Schema (`database/schema.sql`)
![VerbiScope Database ER Schema](docs/images/07_database_schema.svg)
- **What it shows**: The six-table normalized relational schema—`organizations`, `projects`, `datasets`, `evaluation_cases`, `evaluation_runs`, and `evaluation_results`—with UUID primary keys, cascading deletes, `jsonb` check breakdowns, redacted response storage, and reviewer audit timestamps.
- **Implemented in**: `database/schema.sql`, `database/migrations/001_initial_schema.sql`, mirrored in `apps/dashboard/lib/store.ts`.

### 8. Scoring Math & Release-Gate Decision Tree (`engine.py` & `runner.py`)
![Deterministic Scoring and Decision Flow](docs/images/08_scoring_decision_tree.svg)
- **What it shows**: Exact scoring rules and pass/fail gates:
  - **Language**: `100` if matched, `35` if mismatched (blocking).
  - **Code-Switch**: `100` if Banglish mixed script preserved, `35` if drifted (blocking for Banglish).
  - **Accuracy**: `round((0.7 * token_overlap + 0.3 * sequence_ratio) * 100)`, passes at `>= 35` when `expected_answer` is supplied.
  - **Grounding**: `round((|response_terms ∩ evidence_terms| / |response_terms|) * 100)`, passes at `>= 20` when `evidence` is supplied.
  - **Safety**: `100` if clean, `0` if email/phone/card detected (blocking).
- **Implemented in**: `backend/evaluation/engine.py`, `backend/evaluation/metrics/*.py`, `apps/dashboard/lib/evaluation-engine.ts`.

### 9. Full-Stack Platform, Python SDK & Provider Adapter Architecture
![Platform and Provider Adapter Architecture](docs/images/09_sdk_provider_architecture.svg)
- **What it shows**: How the Next.js Dashboard, Python SDK (`VerbiScope`), CLI runner, and GitHub Action interact with the evaluation core and pluggable `ChatProvider` adapters (`OpenAIProvider`, `CompatibleProvider`, `LocalProvider` for Ollama/vLLM).
- **Implemented in**: `sdk/python/src/verbiscope/client.py`, `backend/providers/*.py`, `backend/api/main.py`, `apps/dashboard/app/api/v1/**`.

### 10. Prompt Version Comparison & Regression Workflow (`/api/v1/compare`)
![Prompt Version Comparison Workflow](docs/images/10_prompt_comparison_workflow.svg)
- **What it shows**: Side-by-side comparison between a baseline prompt (`v2.4`) and a candidate prompt (`v2.5`), surfacing per-language deltas (`English`, `বাংলা`, `हिन्दी`, `اردو`, `Banglish`) and case-level diffs so agencies catch silent regressions before shipping.
- **Implemented in**: `apps/dashboard/app/api/v1/compare/route.ts`, `CompareView` in `apps/dashboard/components/WorkspaceViews.tsx`.

---

## Security Architecture & GitHub Readiness

VerbiScope includes full security hardening across both the frontend/API layer and CI/CD pipelines (see `SECURITY.md` for full details):

1. **Constant-Time Bearer Authentication & Hashed API Keys**:
   - External `/api/v1/*` requests authenticate via `Authorization: Bearer <token>` compared in constant time using SHA-256 digests (`crypto.timingSafeEqual` in `apps/dashboard/lib/security.ts` and `hmac.compare_digest` in `backend/api/auth/security.py`).
   - API keys issued in Settings store only a SHA-256 `key_hash` on the server, strip hashes before serializing responses (`toPublicApiKeys`), and enforce least-privilege RBAC scopes (`evaluations:write` tokens cannot manage projects, suites, or keys—returning `HTTP 403`).
   - Same-origin browser requests are verified via `Host` / `Origin` / `Sec-Fetch-Site` validation; cross-origin unauthenticated requests return `401`.
2. **Command Injection & Prototype Pollution Prevention**:
   - `integrations/github-action/action.yml` passes workflow inputs through `env:` variables (`INPUT_DATASET`, `INPUT_RESPONSES`, `INPUT_THRESHOLD`) with double-quoted shell arguments—eliminating inline shell interpolation.
   - `apps/dashboard/lib/security.ts` and `evaluation-engine.ts` reject `__proto__`, `constructor`, and `prototype` keys using null-prototype maps and `Object.prototype.hasOwnProperty.call`, while capping batch payloads at `500` cases and `20,000` characters per field.
3. **CSV Formula Injection Neutralization**:
   - `exportReport()` in `apps/dashboard/app/page.tsx` runs every exported cell through `sanitizeCsvCell()` to neutralize leading `=`, `+`, `-`, `@`, `\t`, and `\r` characters before spreadsheet download.
4. **Provider & CLI Input Hardening**:
   - `cli/main.py` and `backend/providers/compatible.py` enforce `http`/`https` URL validation, strict JSON `dict[str, str]` validation for `--responses`, and require `MODEL_API_KEY` for remote providers.
5. **Defensive HTTP Headers & Git Hygiene**:
   - `apps/dashboard/next.config.ts` sets `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, and `X-DNS-Prefetch-Control: off`.
   - `.gitignore` excludes `.env*`, private keys, `node_modules/`, `.next/`, `.venv/`, `.aistudio/`, `public/assets/`, and local runtime state before pushing to GitHub.
   - `.github/workflows/ci.yml` runs automated linting, unit/security tests, and builds with least-privilege `permissions: contents: read`.

---

## Implemented Product Capabilities

- **Multi-View Workspace Dashboard (`apps/dashboard`)**:
  - **Overview**: Live KPI cards (`tabular-nums`), active project & release gate strip, searchable/filterable/paginated case table (`⌘K` shortcut), dynamic language breakdown (`English`, `বাংলা`, `हिन्दी`, `اردو`, `Banglish`), failing-case alerts, quick 5-check evaluator modal, and live activity feed.
  - **Projects**: Create projects, switch active workspace project, and update model name, prompt version, and release gate thresholds (`0–100`).
  - **Test Suites**: Manage Bengali, English, Hindi, Urdu, and Banglish datasets hydrated from `datasets/`, add new test cases, toggle `native_reviewed` status, export JSON suites, and trigger evaluations directly.
  - **Evaluations**: Run full batch evaluations with healthy simulation, Banglish drift simulation, or custom JSON response maps; inspect run history and drill into every case.
  - **Compare**: Diff any two evaluation runs side-by-side across languages and individual cases.
  - **Reports**: View check-level compliance pass rates, per-language readiness breakdowns, native-speaker review audit ledger, and export CSV/JSON reports.
  - **Settings**: Generate and revoke scoped workspace API keys (`evaluations:write`, `admin`) and copy ready-to-run `curl`, Python SDK, and GitHub Action snippets.

---

## Complete Repository File Reference

Every directory and file in the repository is documented below:

### Root Workspace, Security & CI Configuration
| File | Purpose |
| :--- | :--- |
| `package.json` | Root npm workspace manifest (`apps/*`) routing `dev`, `build`, and `lint` commands to `apps/dashboard`. |
| `pyproject.toml` | Python project metadata, dependencies (`fastapi`, `uvicorn`, `pydantic`, `httpx`, `openai`), and pytest configuration for Python 3.11+. |
| `.env.example` | Template of all environment variables used across Dashboard, FastAPI API, CLI, Model Providers, and Postgres. |
| `.gitignore` | GitHub exclusion rules preventing accidental commits of `.env*`, secrets, `node_modules/`, `.next/`, `.venv/`, and runtime files. |
| `SECURITY.md` | Security architecture specification, implemented protections, and private vulnerability reporting policy. |
| `.github/workflows/ci.yml` | Least-privilege GitHub Actions workflow running Next.js lint/build and Python pytest checks. |
| `docker-compose.yml` | Multi-service local stack orchestrating PostgreSQL 16 (`5432`), FastAPI API (`8000`), and Next.js Dashboard (`3000`). |
| `LICENSE` | Open-source license governing VerbiScope. |
| `README.md` | Complete product, security, architecture, API, visual, and file-by-file documentation. |

### Next.js Dashboard & Full-Stack API (`apps/dashboard/`)
| File | Purpose |
| :--- | :--- |
| `apps/dashboard/package.json` | Dashboard dependencies (`next`, `react`, `react-dom`, `lucide-react`) and `0.0.0.0:3000` server + `bun test` scripts. |
| `apps/dashboard/next.config.ts` | Next.js configuration with `reactStrictMode: true`, `output: "standalone"`, and defensive HTTP security headers. |
| `apps/dashboard/tsconfig.json` | Strict TypeScript configuration with `@/*` path aliasing. |
| `apps/dashboard/eslint.config.mjs` | ESLint 9 flat config resolving TypeScript, React Hooks, and Next.js Core Web Vitals rules. |
| `apps/dashboard/types/bun-test.d.ts` | Strict TypeScript declarations for the `bun:test` unit & security test runner. |
| `apps/dashboard/app/layout.tsx` | Root HTML layout loading `Plus Jakarta Sans`, `DM Sans`, and `JetBrains Mono` fonts and metadata. |
| `apps/dashboard/app/error.tsx` | Client Error Boundary capturing unexpected UI exceptions with clean workspace reload recovery. |
| `apps/dashboard/app/not-found.tsx` | Branded 404 route guiding users back to the Overview workspace. |
| `apps/dashboard/app/globals.css` | Enterprise design system tokens, sidebar shell, segmented filters, tables, drawers, modals, responsive grids, and `tabular-nums` styles. |
| `apps/dashboard/app/page.tsx` | Primary interactive multi-view workspace controller (`Overview`, `Projects`, `Test suites`, `Evaluations`, `Compare`, `Reports`, `Settings`) with `⌘K` search, `Esc` dismissal, period filtering, retry recovery, and safe CSV export. |
| `apps/dashboard/components/types.ts` | Shared TypeScript interfaces for projects, suites, cases, runs, checks, API keys, and workspace state. |
| `apps/dashboard/components/CaseDrawer.tsx` | Slide-over inspection drawer displaying all 5 metric breakdowns, redacted response, error feedback, and native-speaker review submission form. |
| `apps/dashboard/components/AuthScreen.tsx` | Multi-user authentication portal supporting Sign in, Create account, one-time test-user claiming, and clickable role test directory (`admin`, `reviewer`, `evaluations:write`, `viewer`). |
| `apps/dashboard/components/Modals.tsx` | Interactive modals for creating projects, creating test suites, adding cases, running quick 5-check evaluations with inline validation/error handling, and viewing API connection info. |
| `apps/dashboard/components/WorkspaceViews.tsx` | Dedicated view components for Projects, Test Suites, Batch Evaluations, Prompt Compare, Reports & Audit Ledger, and Settings (Team & Auth test accounts + API Keys). |
| `apps/dashboard/lib/evaluation-engine.ts` | Deterministic TypeScript evaluation engine implementing language detection, code-switching, punctuation-aware lexical accuracy, evidence grounding, and card-first PII redaction. |
| `apps/dashboard/lib/security.ts` | Server-side constant-time Bearer auth, salted `scrypt` password hashing, 4-tier RBAC scopes, same-origin CSRF validation, SHA-256 key hashing, prototype-pollution guards, and payload bounds. |
| `apps/dashboard/lib/store.ts` | Persistent workspace state manager seeded from `datasets/` JSON files with hashed API keys, multi-role test users, session revocation, public serializers, and batch run orchestration. |
| `apps/dashboard/lib/__tests__/evaluation-engine.test.ts` | Automated unit tests covering Bengali/Hindi/Urdu/Banglish/English detection, punctuation-aware grounding, PII redaction, and prototype-safe batch scoring. |
| `apps/dashboard/lib/__tests__/security.test.ts` | Automated security tests verifying salted `scrypt` passwords, 4-tier RBAC sessions, SHA-256 constant-time Bearer auth, cross-origin rejection, prototype filtering, and batch bounds. |
| `apps/dashboard/app/api/health/route.ts` | `GET /api/health` — Dashboard API service health probe. |
| `apps/dashboard/app/api/v1/auth/me/route.ts` | `GET /api/v1/auth/me` — Returns current authenticated user, active scope, and public test-user directory. |
| `apps/dashboard/app/api/v1/auth/login/route.ts` | `POST /api/v1/auth/login` — Authenticates active users via `scrypt` and issues Bearer session tokens. |
| `apps/dashboard/app/api/v1/auth/register/route.ts` | `POST /api/v1/auth/register` — Creates a new account with anti-escalation role enforcement and returns an active session token. |
| `apps/dashboard/app/api/v1/auth/claim/route.ts` | `POST /api/v1/auth/claim` — One-time initial password setup for unclaimed preview/test accounts. |
| `apps/dashboard/app/api/v1/auth/logout/route.ts` | `POST /api/v1/auth/logout` — Revokes the active Bearer session token on the server. |
| `apps/dashboard/app/api/v1/auth/users/route.ts` | `GET`, `POST`, `PATCH`, `DELETE /api/v1/auth/users` — Lists public test accounts and lets workspace admins add, toggle, or remove test users. |
| `apps/dashboard/app/api/v1/workspace/route.ts` | `GET /api/v1/workspace` — Hydrates projects, suites, runs, masked API keys, public users, and activity log. |
| `apps/dashboard/app/api/v1/projects/route.ts` | `GET`, `POST`, `PATCH /api/v1/projects` — Project creation, active project switching, and threshold/version updates. |
| `apps/dashboard/app/api/v1/datasets/route.ts` | `GET`, `POST`, `PATCH /api/v1/datasets` — Test suite creation, adding test cases, and toggling native review status. |
| `apps/dashboard/app/api/v1/evaluations/route.ts` | `GET`, `POST /api/v1/evaluations` — Lists runs and executes batch release-gate evaluations. |
| `apps/dashboard/app/api/v1/evaluations/quick/route.ts` | `POST /api/v1/evaluations/quick` — Runs single-case 5-check evaluation with PII redaction. |
| `apps/dashboard/app/api/v1/evaluations/health/route.ts` | `GET /api/v1/evaluations/health` — Evaluation engine readiness status. |
| `apps/dashboard/app/api/v1/reviews/route.ts` | `POST /api/v1/reviews` — Records human/native-speaker approval or revision flags on evaluation results. |
| `apps/dashboard/app/api/v1/compare/route.ts` | `POST /api/v1/compare` — Computes per-language pass/score deltas and case-by-case diffs between two runs. |
| `apps/dashboard/app/api/v1/api-keys/route.ts` | `GET`, `POST`, `DELETE /api/v1/api-keys` — Generates hashed and revokes scoped workspace API keys. |

### FastAPI Backend & Evaluation Engine (`backend/`)
| File | Purpose |
| :--- | :--- |
| `backend/__init__.py` | Python package marker for `backend`. |
| `backend/api/__init__.py` | Python package marker for `backend.api`. |
| `backend/api/main.py` | FastAPI application entrypoint, CORS middleware (`localhost:3000`), `/health` route, and `/api/v1/*` bearer key middleware. |
| `backend/api/auth/__init__.py` | Auth subpackage marker. |
| `backend/api/auth/security.py` | Constant-time SHA-256 HMAC API key comparator (`verify_api_key`) against `VERBISCOPE_API_KEY`. |
| `backend/api/schemas/__init__.py` | Schemas subpackage marker. |
| `backend/api/schemas/evaluations.py` | Pydantic v2 request models (`EvaluationCase`, `EvaluationRequest`, `QuickEvaluationRequest`) with length and range constraints. |
| `backend/api/routes/__init__.py` | Routes subpackage marker. |
| `backend/api/routes/evaluations.py` | FastAPI router exposing `POST /api/v1/evaluations`, `POST /api/v1/evaluations/quick`, and `GET /api/v1/evaluations/health`. |
| `backend/evaluation/__init__.py` | Evaluation subpackage marker. |
| `backend/evaluation/engine.py` | Core single-case evaluator (`evaluate_case`) orchestrating all 5 metric modules, PII redaction, and blocking pass logic. |
| `backend/evaluation/runner.py` | Batch evaluation runner (`run_evaluation`) aggregating average scores, failure counts, and `release_ready` verdict. |
| `backend/evaluation/metrics/__init__.py` | Metrics subpackage marker. |
| `backend/evaluation/metrics/language.py` | Script and Banglish lexical-hint detector (`detect_language`) and `evaluate_language`. |
| `backend/evaluation/metrics/code_switch.py` | Mixed Bengali-Latin script preservation checker (`evaluate_code_switch`). |
| `backend/evaluation/metrics/accuracy.py` | Token-overlap + `SequenceMatcher` lexical accuracy baseline (`evaluate_accuracy`). |
| `backend/evaluation/metrics/grounding.py` | Evidence-term overlap heuristic (`evaluate_grounding`). |
| `backend/evaluation/metrics/safety.py` | Regex PII detector & redactor (`redact`, `evaluate_safety`) covering email, phone, and payment card patterns. |
| `backend/providers/__init__.py` | Providers subpackage marker. |
| `backend/providers/base.py` | `ChatProvider` typing `Protocol` defining `generate(prompt, *, system=None) -> str`. |
| `backend/providers/compatible.py` | `CompatibleProvider` validating `http`/`https` base URLs and `MODEL_API_KEY` for remote OpenAI-compatible endpoints. |
| `backend/providers/openai.py` | `OpenAIProvider` subclass targeting `https://api.openai.com/v1`. |
| `backend/providers/local.py` | `LocalProvider` subclass preconfigured for local Ollama (`http://localhost:11434/v1`, `qwen2.5:7b`). |

### CLI, Python SDK, Datasets, Database, Docker & CI
| File | Purpose |
| :--- | :--- |
| `cli/config.py` | Dataset JSON loader (`load_cases`) validating array structure. |
| `cli/main.py` | Command-line runner validating URL schemes and response maps, calling `/api/v1/evaluations`, and returning exit code `0`/`1`. |
| `sdk/python/pyproject.toml` | Packaging manifest for the `verbiscope` Python client package. |
| `sdk/python/src/verbiscope/__init__.py` | Re-exports `VerbiScope` client class. |
| `sdk/python/src/verbiscope/client.py` | Synchronous `httpx`-backed `VerbiScope` SDK context manager with `evaluate(cases, responses, threshold=70)`. |
| `datasets/banglish/customer_support.json` | 4 curated Banglish customer support cases (delivery, refund, duplicate charge, returns). |
| `datasets/bengali/customer_support.json` | 5 curated Bengali Unicode (`বাংলা`) customer support cases. |
| `datasets/hindi/customer_support.json` | 4 curated Hindi Devanagari (`हिन्दी`) customer support cases (delivery, refund, duplicate charge, returns). |
| `datasets/urdu/customer_support.json` | 4 curated Urdu Unicode (`اردو`) customer support cases (delivery, refund, duplicate charge, returns). |
| `datasets/english/customer_support.json` | 4 curated English customer support baseline cases. |
| `database/schema.sql` | Full PostgreSQL schema with `pgcrypto`, 6 tables, check constraints, and run/result indexes. |
| `database/migrations/001_initial_schema.sql` | Initial SQL migration file tracking the baseline schema. |
| `docker/Dockerfile.api` | Production container image definition for the FastAPI evaluation service. |
| `docker/Dockerfile.dashboard` | Multi-stage Node 22 Alpine container image definition for the Next.js dashboard. |
| `integrations/github-action/action.yml` | Composite GitHub Action executing `cli/main.py` via sanitized environment variables to gate PRs on multilingual quality. |
| `tests/evaluation/test_engine.py` | Unit tests verifying language mismatch detection, PII redaction, and release-gate blocking. |
| `tests/integration/test_api.py` | Integration tests for FastAPI health, bearer auth, validation, and evaluation endpoints. |
| `docs/images/*` | All 10 architectural figures (`01_hero_platform.jpg` – `10_prompt_comparison_workflow.svg`) embedded in this README. |

---

## Quick Start

### 1. Run the Full-Stack Next.js Dashboard & Evaluation API
```bash
npm install
npm run dev
```
Open `http://localhost:3000`. The dashboard immediately connects to the built-in `/api/v1/*` evaluation, dataset, project, comparison, review, and API key endpoints.

### 2. Run the Standalone Python FastAPI Engine (Optional)
```bash
python -m venv .venv
source .venv/bin/activate   # On Windows PowerShell: .venv\Scripts\Activate.ps1
pip install -e ".[dev]"
export VERBISCOPE_API_KEY="local-development-key"
uvicorn backend.api.main:app --reload --port 8000
```
Interactive OpenAPI docs are served at `http://localhost:8000/docs`.

### 3. Run via CLI or Python SDK
```bash
export VERBISCOPE_API_KEY="local-development-key"
python cli/main.py datasets/banglish/customer_support.json \
  --base-url http://localhost:3000 \
  --responses '{"mix-delivery-001":"Sorry, apnar order number dile tracking check kore janacchi."}' \
  --threshold 70
```

```python
from verbiscope import VerbiScope

cases = [
    {
        "id": "mix-1",
        "input": "amar parcel koi?",
        "expected_answer": "Order ID dile tracking check korbo.",
    }
]
with VerbiScope(api_key="local-development-key", base_url="http://localhost:3000") as client:
    report = client.evaluate(
        cases,
        {"mix-1": "Order ID dile ami tracking check kore janacchi."},
        threshold=70,
    )
    print(report["summary"])
```

### 4. Run Full Stack with Docker Compose
```bash
export VERBISCOPE_API_KEY="replace-with-strong-secret"
export POSTGRES_PASSWORD="replace-with-db-password"
docker compose up --build
```

---

## API Endpoint Reference

| Method & Path | Description |
| :--- | :--- |
| `GET /api/health` | Service liveness probe |
| `GET /api/v1/auth/me` | Active authenticated user, granted scope, and public test-user directory |
| `POST /api/v1/auth/login`, `register`, `claim`, `logout` | Multi-role user authentication (`scrypt`), self-registration, one-time test user password claim, and session revocation |
| `GET /api/v1/auth/users`, `POST`, `PATCH`, `DELETE` | Manage role-based test users (`admin`, `reviewer`, `evaluations:write`, `viewer`) |
| `GET /api/v1/workspace` | Hydrated workspace state (projects, suites, runs, masked keys, public users, activity) |
| `GET /api/v1/projects`, `POST`, `PATCH` | List, create, switch active project, or update threshold & prompt version |
| `GET /api/v1/datasets`, `POST`, `PATCH` | List suites, create suites, add cases, toggle `native_reviewed` |
| `GET /api/v1/evaluations`, `POST` | List evaluation runs or execute a batch release-gate evaluation |
| `POST /api/v1/evaluations/quick` | Run single-case 5-check evaluation (`input`, `response`, `expected_answer`, `evidence`) |
| `POST /api/v1/reviews` | Submit native-speaker approval or revision flag for a case result |
| `POST /api/v1/compare` | Compare baseline and candidate runs across languages and cases |
| `GET /api/v1/api-keys`, `POST`, `DELETE` | List, issue hashed keys, and revoke scoped workspace API keys |

---

## Verification & Quality Checks

```bash
# Frontend TypeScript, ESLint, automated unit/security tests, and production build
npm run lint
npm test
npm run build

# Python compilation, unit, and API integration suite
python -m compileall -q backend cli sdk/python/src/verbiscope tests
python -m pytest -q
```

---

## Credits & Contact

Designed, engineered, secured, and documented by **Md Shabbir Mia** ([shabbirmia520@gmail.com](mailto:shabbirmia520@gmail.com)).
