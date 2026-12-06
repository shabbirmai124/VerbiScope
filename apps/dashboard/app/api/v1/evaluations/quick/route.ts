import { NextRequest, NextResponse } from "next/server";
import { evaluateQuickSingle, getWorkspaceState } from "@/lib/store";
import { MAX_TEXT_LENGTH, sanitizeString, verifyApiAuth } from "@/lib/security";

export async function POST(req: NextRequest) {
  const state = getWorkspaceState();
  const auth = verifyApiAuth(
    req,
    state.api_keys,
    "evaluations:write",
    state.sessions
  );
  if (!auth.authorized) {
    return NextResponse.json(
      { detail: auth.reason },
      { status: auth.status ?? 401 }
    );
  }

  try {
    const body = (await req.json()) as Record<string, unknown>;
    const input = sanitizeString(body?.input, MAX_TEXT_LENGTH);
    const response = sanitizeString(body?.response, MAX_TEXT_LENGTH);
    if (!input || !response) {
      return NextResponse.json(
        { detail: "Both 'input' and 'response' strings are required." },
        { status: 400 }
      );
    }

    const expectedAnswer =
      sanitizeString(body?.expected_answer ?? "", MAX_TEXT_LENGTH) ?? "";
    const evidence =
      body?.evidence === undefined || body?.evidence === null
        ? undefined
        : sanitizeString(body.evidence, MAX_TEXT_LENGTH) ?? undefined;

    const result = evaluateQuickSingle(input, response, expectedAnswer, evidence);
    return NextResponse.json(result);
  } catch {
    return NextResponse.json(
      { detail: "Invalid JSON payload for quick evaluation." },
      { status: 400 }
    );
  }
}
