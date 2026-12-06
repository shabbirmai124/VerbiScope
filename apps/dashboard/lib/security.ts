import crypto from "node:crypto";
import { NextRequest } from "next/server";
import { EvaluationCaseInput } from "./evaluation-engine";

export const MAX_TEXT_LENGTH = 20_000;
export const MAX_SHORT_LENGTH = 160;
export const MAX_BATCH_CASES = 500;
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

export function hashApiKey(secret: string): string {
  return crypto.createHash("sha256").update(secret, "utf8").digest("hex");
}

export function constantTimeEqualHex(aHex: string, bHex: string): boolean {
  if (aHex.length !== bHex.length) return false;
  const aBuf = Buffer.from(aHex, "hex");
  const bBuf = Buffer.from(bHex, "hex");
  if (aBuf.length !== bBuf.length) return false;
  return crypto.timingSafeEqual(aBuf, bBuf);
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  if (!storedHash || !storedHash.startsWith("scrypt$")) return false;
  const parts = storedHash.split("$");
  if (parts.length !== 3) return false;
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const derivedHex = crypto.scryptSync(password, salt, 64).toString("hex");
    return constantTimeEqualHex(derivedHex, expectedHex);
  } catch {
    return false;
  }
}

export function normalizeEmail(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const normalized = raw.trim().toLowerCase();
  if (
    normalized.length < 5 ||
    normalized.length > 160 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)
  ) {
    return null;
  }
  return normalized;
}

export function isSameOriginBrowserRequest(req: NextRequest): boolean {
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (!host) return false;

  const secFetchSite = req.headers.get("sec-fetch-site");
  if (secFetchSite && secFetchSite !== "same-origin" && secFetchSite !== "none") {
    return false;
  }

  const origin = req.headers.get("origin");
  if (origin) {
    try {
      return new URL(origin).host === host;
    } catch {
      return false;
    }
  }

  const referer = req.headers.get("referer");
  if (referer) {
    try {
      return new URL(referer).host === host;
    } catch {
      return false;
    }
  }

  return false;
}

export type UserRole = "admin" | "reviewer" | "evaluations:write" | "viewer";
export type ApiKeyScope = "evaluations:write" | "admin";
export type RequiredScope = "read" | "evaluations:write" | "reviews:write" | "admin";

export interface StoredKeyIdentity {
  id?: string;
  key_hash?: string;
  scope: ApiKeyScope;
}

export interface StoredSessionIdentity {
  id: string;
  user_id: string;
  token_hash: string;
  role: UserRole;
  expires_at: string;
}

const SCOPE_RANK: Record<RequiredScope, number> = {
  read: 1,
  "evaluations:write": 2,
  "reviews:write": 3,
  admin: 4,
};

export function roleToScope(role: UserRole): RequiredScope {
  if (role === "admin") return "admin";
  if (role === "reviewer") return "reviews:write";
  if (role === "evaluations:write") return "evaluations:write";
  return "read";
}

export function scopeAllows(
  granted: RequiredScope,
  required: RequiredScope
): boolean {
  return SCOPE_RANK[granted] >= SCOPE_RANK[required];
}

export function verifyApiAuth(
  req: NextRequest,
  storedKeys: Array<string | StoredKeyIdentity>,
  requiredScope: RequiredScope = "evaluations:write",
  storedSessions: StoredSessionIdentity[] = []
): {
  authorized: boolean;
  status?: 401 | 403;
  reason?: string;
  scope?: RequiredScope;
  userId?: string;
} {
  const authHeader = req.headers.get("authorization") ?? "";
  const envKey = (process.env.VERBISCOPE_API_KEY ?? "").trim();

  const normalizedKeys: StoredKeyIdentity[] = storedKeys
    .map((entry) =>
      typeof entry === "string"
        ? { key_hash: entry, scope: "admin" as ApiKeyScope }
        : entry
    )
    .filter((entry) => Boolean(entry.key_hash));

  if (authHeader.startsWith("Bearer ")) {
    const candidate = authHeader.slice("Bearer ".length).trim();
    if (!candidate) {
      return { authorized: false, status: 401, reason: "Empty bearer token." };
    }
    const candidateHash = hashApiKey(candidate);

    if (envKey && constantTimeEqualHex(candidateHash, hashApiKey(envKey))) {
      return { authorized: true, scope: "admin" };
    }

    for (const sess of storedSessions) {
      if (sess.token_hash && constantTimeEqualHex(candidateHash, sess.token_hash)) {
        if (new Date(sess.expires_at).getTime() <= Date.now()) {
          return {
            authorized: false,
            status: 401,
            reason: "Session expired. Please sign in again.",
          };
        }
        const granted = roleToScope(sess.role);
        if (!scopeAllows(granted, requiredScope)) {
          return {
            authorized: false,
            status: 403,
            reason: `Insufficient permissions (${requiredScope} required, current role: ${sess.role}).`,
          };
        }
        return { authorized: true, scope: granted, userId: sess.user_id };
      }
    }

    for (const stored of normalizedKeys) {
      if (stored.key_hash && constantTimeEqualHex(candidateHash, stored.key_hash)) {
        const granted: RequiredScope =
          stored.scope === "admin" ? "admin" : "evaluations:write";
        if (!scopeAllows(granted, requiredScope)) {
          return {
            authorized: false,
            status: 403,
            reason: `Insufficient API key scope (${requiredScope} required).`,
          };
        }
        return { authorized: true, scope: granted };
      }
    }

    return { authorized: false, status: 401, reason: "Invalid or expired bearer token." };
  }

  // Allow verified same-origin browser workspace preview unless strict token enforcement is forced
  const requireStrictExternal =
    (process.env.VERBISCOPE_REQUIRE_AUTH ?? "false").toLowerCase() === "true";
  if (!requireStrictExternal && isSameOriginBrowserRequest(req)) {
    return { authorized: true, scope: "admin" };
  }

  return {
    authorized: false,
    status: 401,
    reason: "Authorization header or same-origin workspace session required.",
  };
}

export function sanitizeString(
  val: unknown,
  maxLen = MAX_TEXT_LENGTH
): string | null {
  if (typeof val !== "string") return null;
  const trimmed = val.trim();
  if (trimmed.length > maxLen) return trimmed.slice(0, maxLen);
  return trimmed;
}

export function validateThreshold(val: unknown, fallback = 70): number {
  if (typeof val !== "number" || !Number.isFinite(val)) return fallback;
  return Math.max(0, Math.min(100, Math.round(val)));
}

export function sanitizeResponsesRecord(
  raw: unknown
): Record<string, string> | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const clean: Record<string, string> = Object.create(null);
  let count = 0;
  for (const [k, v] of Object.entries(raw)) {
    if (count >= MAX_BATCH_CASES) break;
    if (FORBIDDEN_KEYS.has(k) || k.length === 0 || k.length > MAX_SHORT_LENGTH) {
      continue;
    }
    if (typeof v !== "string") return null;
    clean[k] = v.slice(0, MAX_TEXT_LENGTH);
    count++;
  }
  return clean;
}

export function sanitizeEvaluationCases(
  raw: unknown
): EvaluationCaseInput[] | null {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > MAX_BATCH_CASES) {
    return null;
  }
  const cases: EvaluationCaseInput[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object" || Array.isArray(item)) return null;
    const obj = item as Record<string, unknown>;
    const id = sanitizeString(obj.id, MAX_SHORT_LENGTH);
    const input = sanitizeString(obj.input, MAX_TEXT_LENGTH);
    if (!id || !input || FORBIDDEN_KEYS.has(id)) return null;
    const expected = sanitizeString(obj.expected_answer ?? "", MAX_TEXT_LENGTH) ?? "";
    const evidence =
      obj.evidence === null || obj.evidence === undefined
        ? null
        : sanitizeString(obj.evidence, MAX_TEXT_LENGTH);
    const suite = sanitizeString(obj.suite ?? "", MAX_SHORT_LENGTH) ?? undefined;
    cases.push({ id, input, expected_answer: expected, evidence, suite });
  }
  return cases;
}
