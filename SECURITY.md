# Security Policy

**Maintainer:** Md Shabbir Mia ([shabbirmia520@gmail.com](mailto:shabbirmia520@gmail.com))  
**Project:** VerbiScope — Multilingual AI Quality & Release-Gate Platform

---

## Implemented Security Architecture

VerbiScope is engineered with defense-in-depth safeguards across the Next.js workspace API, Python FastAPI backend, CLI runner, and GitHub Actions release gate:

### 1. Authentication, User Sessions & Secret Hygiene
- **Server-Side Secrets Only**: All private credentials (`VERBISCOPE_API_KEY`, `MODEL_API_KEY`, `POSTGRES_PASSWORD`) are read strictly from server-side environment variables and never exposed to browser bundles.
- **Per-User Salted `scrypt` Password Hashing**: User accounts created via registration, admin user creation, or one-time test-account claiming hash passwords server-side with unique 16-byte random salts via Node `crypto.scryptSync` and verify hashes in constant time (`crypto.timingSafeEqual`). No hardcoded literal passwords exist in source files.
- **In-Memory Bearer Sessions & Revocation**: Sign-in (`POST /api/v1/auth/login`), registration (`POST /api/v1/auth/register`), and test-account claim (`POST /api/v1/auth/claim`) issue SHA-256 hashed session tokens stored only in memory in the UI and revoked immediately on sign-out (`POST /api/v1/auth/logout`).
- **4-Tier Role-Based Access Control (RBAC)**: Authenticated sessions and workspace API keys enforce least-privilege scopes (`viewer` -> `read`, `evaluations:write`, `reviewer` -> `reviews:write`, `admin`) across all `/api/v1/*` endpoints, returning `HTTP 403` on unauthorized mutations and preventing self-assigned `admin` escalation on existing organizations.
- **Constant-Time Bearer Token Verification**:
  - Python FastAPI (`backend/api/auth/security.py`) uses `hmac.compare_digest` over SHA-256 digests.
  - Next.js API routes (`apps/dashboard/lib/security.ts`) use `crypto.timingSafeEqual` over SHA-256 digests.
- **Hashed Workspace API Keys**: Keys issued via `POST /api/v1/api-keys` store only their SHA-256 digest (`key_hash`) in server state and strip `key_hash`, `password_hash`, and active `sessions` from all public API responses.
- **Same-Origin Browser Enforcement**: Cross-origin requests to `/api/v1/*` without a valid Bearer token are rejected with `HTTP 401`, and `Sec-Fetch-Site` / `Origin` headers are validated against the active host.

### 2. Input Validation & Injection Prevention
- **GitHub Action Shell Safety (`integrations/github-action/action.yml`)**: All workflow inputs (`dataset`, `responses`, `threshold`) are passed exclusively through environment variables (`INPUT_DATASET`, `INPUT_RESPONSES`, `INPUT_THRESHOLD`) and quoted shell arguments rather than inline `${{ inputs.* }}` interpolation.
- **Prototype-Key Filtering & Bounded Payloads**: `apps/dashboard/lib/security.ts` rejects non-string/array mismatches, filters `__proto__`, `constructor`, and `prototype` keys using null-prototype maps, caps batch runs at `500` cases, and bounds text fields to `20,000` characters.
- **CLI & Provider URL Validation (`cli/main.py`, `backend/providers/compatible.py`)**: Enforces `http`/`https` URL schemes, validates `--responses` as a strict `dict[str, str]`, and requires `MODEL_API_KEY` for remote LLM endpoints.
- **CSV Formula Neutralization (`apps/dashboard/app/page.tsx`)**: All exported CSV cells run through `sanitizeCsvCell()`, prefixing leading `=`, `+`, `-`, `@`, `\t`, and `\r` characters with `'` to prevent spreadsheet formula execution.

### 3. PII Protection & Browser Hardening
- **Automated PII Detection & Redaction**: Email addresses, phone numbers, and 13–19 digit payment-card patterns are detected and masked (`[EMAIL_REDACTED]`, `[PHONE_REDACTED]`, `[CARD_REDACTED]`) in both the Python and TypeScript evaluation engines.
- **HTTP Security Headers (`apps/dashboard/next.config.ts`)**: Serves `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`, and `X-DNS-Prefetch-Control: off`.
- **Safe Text Rendering**: All customer messages, chatbot responses, and review notes render exclusively through React JSX text bindings with zero raw HTML injection.

---

## Reporting a Vulnerability

If you discover a security issue in VerbiScope:
1. **Do not open a public GitHub issue** with exploit payloads or credentials.
2. Rotate any affected `VERBISCOPE_API_KEY` or `MODEL_API_KEY` immediately.
3. Contact **Md Shabbir Mia** directly at **shabbirmia520@gmail.com** or via repository private security advisories with reproduction steps and affected file paths.
