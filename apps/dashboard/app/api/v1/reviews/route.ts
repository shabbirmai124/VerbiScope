import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  findUserById,
  getWorkspaceState,
  ReviewDecision,
  saveWorkspaceState,
} from "@/lib/store";
import {
  MAX_SHORT_LENGTH,
  MAX_TEXT_LENGTH,
  sanitizeString,
  verifyApiAuth,
} from "@/lib/security";

const ALLOWED_DECISIONS = new Set<ReviewDecision>([
  "pending",
  "approved",
  "flagged",
]);

export async function POST(req: NextRequest) {
  const state = getWorkspaceState();
  const auth = verifyApiAuth(
    req,
    state.api_keys,
    "reviews:write",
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
    const caseId = sanitizeString(body?.case_id, MAX_SHORT_LENGTH);
    const rawDecision = sanitizeString(body?.decision, 20) as ReviewDecision | null;

    if (!caseId || !rawDecision || !ALLOWED_DECISIONS.has(rawDecision)) {
      return NextResponse.json(
        { detail: "Valid case_id and decision (pending|approved|flagged) are required." },
        { status: 400 }
      );
    }

    const runId = sanitizeString(body?.run_id, MAX_SHORT_LENGTH);
    const run =
      (runId ? state.runs.find((r) => r.id === runId) : state.runs[0]) ??
      state.runs[0];

    if (!run) {
      return NextResponse.json(
        { detail: "Evaluation run not found." },
        { status: 404 }
      );
    }

    const target = run.results.find((c) => c.id === caseId);
    if (!target) {
      return NextResponse.json(
        { detail: "Case result not found." },
        { status: 404 }
      );
    }

    const now = new Date().toISOString();
    const signedUser = auth.userId ? findUserById(state, auth.userId) : undefined;
    target.review_status = rawDecision;
    target.reviewed_by =
      sanitizeString(body?.reviewer, MAX_SHORT_LENGTH) ||
      signedUser?.name ||
      "Md Shabbir Mia";
    target.reviewed_at = now;
    if (body?.notes !== undefined) {
      target.review_notes = sanitizeString(body.notes, MAX_TEXT_LENGTH) ?? "";
    }

    state.activity.unshift({
      id: `act-${crypto.randomUUID().slice(0, 6)}`,
      type: "review",
      title: `Case ${target.id} marked ${rawDecision}`,
      detail: `Reviewed by ${target.reviewed_by}`,
      timestamp: now,
    });
    state.activity = state.activity.slice(0, 20);
    saveWorkspaceState(state);

    return NextResponse.json({ result: target, run_id: run.id });
  } catch {
    return NextResponse.json(
      { detail: "Failed to record human review." },
      { status: 400 }
    );
  }
}
