import { describe, expect, test } from "bun:test";
import { NextRequest } from "next/server";
import {
  constantTimeEqualHex,
  hashApiKey,
  hashPassword,
  normalizeEmail,
  sanitizeEvaluationCases,
  sanitizeResponsesRecord,
  StoredSessionIdentity,
  validateThreshold,
  verifyApiAuth,
  verifyPassword,
} from "../security";

describe("VerbiScope Security & Input Validation", () => {
  test("hashes API keys deterministically and compares digests in constant time", () => {
    const hashA = hashApiKey("vs_live_secret_123");
    const hashB = hashApiKey("vs_live_secret_123");
    const hashC = hashApiKey("vs_live_other_456");

    expect(hashA).toHaveLength(64);
    expect(constantTimeEqualHex(hashA, hashB)).toBe(true);
    expect(constantTimeEqualHex(hashA, hashC)).toBe(false);
    expect(constantTimeEqualHex(hashA, "short")).toBe(false);
  });

  test("hashes and verifies passwords with per-user scrypt salts", () => {
    const pw = "VerbiScope#2026!";
    const hashA = hashPassword(pw);
    const hashB = hashPassword(pw);

    expect(hashA.startsWith("scrypt$")).toBe(true);
    expect(hashA).not.toBe(hashB);
    expect(verifyPassword(pw, hashA)).toBe(true);
    expect(verifyPassword(pw, hashB)).toBe(true);
    expect(verifyPassword("wrong-password", hashA)).toBe(false);
    expect(verifyPassword(pw, "plaintext-fallback")).toBe(false);
  });

  test("normalizes valid emails and rejects malformed addresses", () => {
    expect(normalizeEmail("  ShabbirMia520@Gmail.com ")).toBe(
      "shabbirmia520@gmail.com"
    );
    expect(normalizeEmail("invalid-email")).toBeNull();
    expect(normalizeEmail("")).toBeNull();
    expect(normalizeEmail(123)).toBeNull();
  });

  test("filters prototype-polluting keys and enforces string response values", () => {
    const pollutedPayload = JSON.parse(
      '{"__proto__":"bad","constructor":"bad","prototype":"bad","case-1":"Hello"}'
    ) as unknown;

    const clean = sanitizeResponsesRecord(pollutedPayload);
    expect(clean).not.toBeNull();
    expect(Object.getPrototypeOf(clean)).toBeNull();
    expect(clean?.["case-1"]).toBe("Hello");
    expect("__proto__" in (clean as object)).toBe(false);
    expect("constructor" in (clean as object)).toBe(false);
    expect("prototype" in (clean as object)).toBe(false);

    expect(sanitizeResponsesRecord({ "case-1": 123 })).toBeNull();
    expect(sanitizeResponsesRecord(["not-an-object"])).toBeNull();
  });

  test("validates evaluation case arrays and rejects invalid or oversized batches", () => {
    const valid = sanitizeEvaluationCases([
      {
        id: "mix-1",
        input: "amar parcel koi?",
        expected_answer: "Order ID din.",
        evidence: "Order ID required.",
      },
    ]);
    expect(valid).toHaveLength(1);

    expect(sanitizeEvaluationCases([])).toBeNull();
    expect(sanitizeEvaluationCases([{ id: "__proto__", input: "hello" }])).toBeNull();

    const oversized = Array.from({ length: 501 }, (_, i) => ({
      id: `c-${i}`,
      input: "test",
    }));
    expect(sanitizeEvaluationCases(oversized)).toBeNull();
  });

  test("clamps release threshold cleanly between 0 and 100", () => {
    expect(validateThreshold(-20)).toBe(0);
    expect(validateThreshold(150)).toBe(100);
    expect(validateThreshold(74.6)).toBe(75);
    expect(validateThreshold("invalid", 70)).toBe(70);
  });

  test("enforces Bearer token auth and rejects cross-origin unauthenticated requests", () => {
    const validSecret = "vs_live_test_token_abc";
    const storedHash = hashApiKey(validSecret);

    const crossOriginUnauth = new NextRequest("http://localhost:3000/api/v1/workspace", {
      headers: {
        host: "localhost:3000",
        origin: "https://untrusted.example",
        "sec-fetch-site": "cross-site",
      },
    });
    expect(verifyApiAuth(crossOriginUnauth, [storedHash]).authorized).toBe(false);

    const validBearerReq = new NextRequest("http://localhost:3000/api/v1/workspace", {
      headers: {
        host: "localhost:3000",
        authorization: `Bearer ${validSecret}`,
      },
    });
    expect(verifyApiAuth(validBearerReq, [storedHash]).authorized).toBe(true);

    const wrongBearerReq = new NextRequest("http://localhost:3000/api/v1/workspace", {
      headers: {
        host: "localhost:3000",
        authorization: "Bearer wrong-token",
      },
    });
    expect(verifyApiAuth(wrongBearerReq, [storedHash]).authorized).toBe(false);

    const sameOriginReq = new NextRequest("http://localhost:3000/api/v1/workspace", {
      headers: {
        host: "localhost:3000",
        origin: "http://localhost:3000",
        "sec-fetch-site": "same-origin",
      },
    });
    expect(verifyApiAuth(sameOriginReq, [storedHash]).authorized).toBe(true);
  });

  test("enforces evaluations:write vs admin scopes on API keys", () => {
    const evalSecret = "vs_live_eval_only";
    const adminSecret = "vs_live_admin_only";
    const keys = [
      { key_hash: hashApiKey(evalSecret), scope: "evaluations:write" as const },
      { key_hash: hashApiKey(adminSecret), scope: "admin" as const },
    ];

    const evalReq = new NextRequest("http://localhost:3000/api/v1/api-keys", {
      headers: {
        host: "localhost:3000",
        authorization: `Bearer ${evalSecret}`,
      },
    });
    expect(verifyApiAuth(evalReq, keys, "evaluations:write").authorized).toBe(true);
    const reviewDenied = verifyApiAuth(evalReq, keys, "reviews:write");
    expect(reviewDenied.authorized).toBe(false);
    expect(reviewDenied.status).toBe(403);
    const adminDenied = verifyApiAuth(evalReq, keys, "admin");
    expect(adminDenied.authorized).toBe(false);
    expect(adminDenied.status).toBe(403);

    const adminReq = new NextRequest("http://localhost:3000/api/v1/api-keys", {
      headers: {
        host: "localhost:3000",
        authorization: `Bearer ${adminSecret}`,
      },
    });
    expect(verifyApiAuth(adminReq, keys, "admin").authorized).toBe(true);
  });

  test("enforces 4-tier session RBAC and rejects expired user sessions", () => {
    const futureExpiry = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    const pastExpiry = new Date(Date.now() - 60 * 1000).toISOString();

    const viewerToken = "vs_sess_viewer_token";
    const qaToken = "vs_sess_qa_token";
    const reviewerToken = "vs_sess_reviewer_token";
    const adminToken = "vs_sess_admin_token";
    const expiredToken = "vs_sess_expired_token";

    const sessions: StoredSessionIdentity[] = [
      {
        id: "sess-viewer",
        user_id: "usr-viewer",
        token_hash: hashApiKey(viewerToken),
        role: "viewer",
        expires_at: futureExpiry,
      },
      {
        id: "sess-qa",
        user_id: "usr-qa",
        token_hash: hashApiKey(qaToken),
        role: "evaluations:write",
        expires_at: futureExpiry,
      },
      {
        id: "sess-reviewer",
        user_id: "usr-reviewer",
        token_hash: hashApiKey(reviewerToken),
        role: "reviewer",
        expires_at: futureExpiry,
      },
      {
        id: "sess-admin",
        user_id: "usr-admin",
        token_hash: hashApiKey(adminToken),
        role: "admin",
        expires_at: futureExpiry,
      },
      {
        id: "sess-expired",
        user_id: "usr-viewer",
        token_hash: hashApiKey(expiredToken),
        role: "admin",
        expires_at: pastExpiry,
      },
    ];

    const makeReq = (token: string) =>
      new NextRequest("http://localhost:3000/api/v1/workspace", {
        headers: {
          host: "localhost:3000",
          authorization: `Bearer ${token}`,
        },
      });

    // Viewer: read only
    expect(verifyApiAuth(makeReq(viewerToken), [], "read", sessions).authorized).toBe(true);
    expect(verifyApiAuth(makeReq(viewerToken), [], "evaluations:write", sessions).status).toBe(403);
    expect(verifyApiAuth(makeReq(viewerToken), [], "reviews:write", sessions).status).toBe(403);
    expect(verifyApiAuth(makeReq(viewerToken), [], "admin", sessions).status).toBe(403);

    // QA Engineer (evaluations:write): read & evaluations, blocked on reviews & admin
    expect(verifyApiAuth(makeReq(qaToken), [], "evaluations:write", sessions).authorized).toBe(true);
    expect(verifyApiAuth(makeReq(qaToken), [], "reviews:write", sessions).status).toBe(403);
    expect(verifyApiAuth(makeReq(qaToken), [], "admin", sessions).status).toBe(403);

    // Native Linguist (reviewer): read, evaluations & reviews, blocked on admin
    expect(verifyApiAuth(makeReq(reviewerToken), [], "evaluations:write", sessions).authorized).toBe(true);
    expect(verifyApiAuth(makeReq(reviewerToken), [], "reviews:write", sessions).authorized).toBe(true);
    expect(verifyApiAuth(makeReq(reviewerToken), [], "admin", sessions).status).toBe(403);

    // Admin: full RBAC
    expect(verifyApiAuth(makeReq(adminToken), [], "admin", sessions).authorized).toBe(true);

    // Expired token -> 401
    const expired = verifyApiAuth(makeReq(expiredToken), [], "read", sessions);
    expect(expired.authorized).toBe(false);
    expect(expired.status).toBe(401);
  });
});
