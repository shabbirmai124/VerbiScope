import { NextRequest, NextResponse } from "next/server";
import {
  createBatchRunAndPersist,
  generateRealisticResponsesForSuite,
  getWorkspaceState,
} from "@/lib/store";
import { detectLanguage } from "@/lib/evaluation-engine";
import {
  MAX_SHORT_LENGTH,
  sanitizeEvaluationCases,
  sanitizeResponsesRecord,
  sanitizeString,
  validateThreshold,
  verifyApiAuth,
} from "@/lib/security";

export async function GET(req: NextRequest) {
  const state = getWorkspaceState();
  const auth = verifyApiAuth(req, state.api_keys, "read", state.sessions);
  if (!auth.authorized) {
    return NextResponse.json(
      { detail: auth.reason },
      { status: auth.status ?? 401 }
    );
  }
  return NextResponse.json({ runs: state.runs });
}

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
    const suiteId = sanitizeString(body?.suite_id, MAX_SHORT_LENGTH);
    const projectId = sanitizeString(body?.project_id, MAX_SHORT_LENGTH) ?? undefined;
    const promptVersion = sanitizeString(body?.prompt_version, 40) ?? undefined;

    const suite =
      state.suites.find((s) => s.id === suiteId) ?? state.suites[0];

    let cases = suite.cases;
    if (body?.cases !== undefined) {
      const sanitizedCases = sanitizeEvaluationCases(body.cases);
      if (!sanitizedCases) {
        return NextResponse.json(
          { detail: "Invalid 'cases' array (1..500 valid cases required)." },
          { status: 400 }
        );
      }
      cases = sanitizedCases.map((c) => {
        const detected = detectLanguage(c.input);
        const displayLang =
          detected === "bengali"
            ? ("বাংলা" as const)
            : detected === "hindi"
            ? ("हिन्दी" as const)
            : detected === "urdu"
            ? ("اردو" as const)
            : detected === "banglish"
            ? ("Banglish" as const)
            : ("English" as const);
        return {
          ...c,
          suite: c.suite ?? suite.name,
          language: displayLang,
          native_reviewed: false,
        };
      });
    }

    let responses: Record<string, string>;
    if (body?.responses !== undefined) {
      const sanitizedResp = sanitizeResponsesRecord(body.responses);
      if (!sanitizedResp) {
        return NextResponse.json(
          { detail: "'responses' must be a JSON object mapping case IDs to strings." },
          { status: 400 }
        );
      }
      responses = sanitizedResp;
    } else {
      const mode = body?.mode === "drift" ? "drift" : "healthy";
      responses = generateRealisticResponsesForSuite(suite.cases, mode);
    }

    const threshold = validateThreshold(body?.threshold, 70);

    const run = createBatchRunAndPersist({
      projectId,
      suiteId: suite.id,
      promptVersion,
      cases,
      responses,
      threshold,
    });

    return NextResponse.json({
      run,
      results: run.results,
      summary: {
        total: run.total,
        passed: run.passed,
        failed: run.failed,
        average_score: run.average_score,
        threshold: run.threshold,
        release_ready: run.release_ready,
      },
    });
  } catch {
    return NextResponse.json(
      { detail: "Failed to run batch evaluation." },
      { status: 400 }
    );
  }
}
