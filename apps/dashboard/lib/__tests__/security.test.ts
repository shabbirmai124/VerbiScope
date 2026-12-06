import { describe, expect, test } from "bun:test";
import { NextRequest } from "next/server";
import {
  constantTimeEqualHex,
  hashApiKey,
  sanitizeEvaluationCases,
  sanitizeResponsesRecord,
  validateThreshold,
  verifyApiAuth,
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

  test("enforces evaluations:write vs admin scopes on protected operations", () => {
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
    const denied = verifyApiAuth(evalReq, keys, "admin");
    expect(denied.authorized).toBe(false);
    expect(denied.status).toBe(403);

    const adminReq = new NextRequest("http://localhost:3000/api/v1/api-keys", {
      headers: {
        host: "localhost:3000",
        authorization: `Bearer ${adminSecret}`,
      },
    });
    expect(verifyApiAuth(adminReq, keys, "admin").authorized).toBe(true);
  });
});
