import { NextRequest, NextResponse } from "next/server";
import { getWorkspaceState } from "@/lib/store";
import { MAX_SHORT_LENGTH, sanitizeString, verifyApiAuth } from "@/lib/security";

export async function POST(req: NextRequest) {
  const state = getWorkspaceState();
  const auth = verifyApiAuth(req, state.api_keys, "read", state.sessions);
  if (!auth.authorized) {
    return NextResponse.json(
      { detail: auth.reason },
      { status: auth.status ?? 401 }
    );
  }

  try {
    const body = (await req.json()) as Record<string, unknown>;
    const candidateId = sanitizeString(body?.candidate_run_id, MAX_SHORT_LENGTH);
    const baselineId = sanitizeString(body?.baseline_run_id, MAX_SHORT_LENGTH);

    const candidate =
      state.runs.find((r) => r.id === candidateId) ?? state.runs[0];
    const baseline =
      state.runs.find((r) => r.id === baselineId) ??
      state.runs[1] ??
      state.runs[0];

    if (!baseline || !candidate) {
      return NextResponse.json(
        { detail: "Not enough evaluation runs to compare." },
        { status: 404 }
      );
    }

    const languages: Array<"English" | "বাংলা" | "हिन्दी" | "اردو" | "Banglish"> = [
      "English",
      "বাংলা",
      "हिन्दी",
      "اردو",
      "Banglish",
    ];

    const languageDeltas = languages.map((lang) => {
      const baseCases = baseline.results.filter(
        (r) => r.display_language === lang
      );
      const candCases = candidate.results.filter(
        (r) => r.display_language === lang
      );
      const basePass =
        baseCases.length > 0
          ? Math.round(
              (baseCases.filter((r) => r.passed).length / baseCases.length) *
                100
            )
          : 0;
      const candPass =
        candCases.length > 0
          ? Math.round(
              (candCases.filter((r) => r.passed).length / candCases.length) *
                100
            )
          : 0;
      const baseAvg =
        baseCases.length > 0
          ? Math.round(
              baseCases.reduce((s, r) => s + (r.score ?? 0), 0) /
                baseCases.length
            )
          : 0;
      const candAvg =
        candCases.length > 0
          ? Math.round(
              candCases.reduce((s, r) => s + (r.score ?? 0), 0) /
                candCases.length
            )
          : 0;

      return {
        language: lang,
        baseline_pass_rate: basePass,
        candidate_pass_rate: candPass,
        pass_delta: candPass - basePass,
        baseline_avg_score: baseAvg,
        candidate_avg_score: candAvg,
        score_delta: candAvg - baseAvg,
      };
    });

    const caseDiffs = candidate.results.map((cand) => {
      const base = baseline.results.find((b) => b.id === cand.id);
      return {
        id: cand.id,
        input: cand.input,
        language: cand.display_language,
        baseline_score: base?.score ?? null,
        candidate_score: cand.score,
        delta:
          base?.score !== null &&
          base?.score !== undefined &&
          cand.score !== null
            ? cand.score - base.score
            : 0,
        baseline_passed: base?.passed ?? null,
        candidate_passed: cand.passed,
        baseline_response: base?.response ?? "",
        candidate_response: cand.response,
      };
    });

    return NextResponse.json({
      baseline: {
        id: baseline.id,
        prompt_version: baseline.prompt_version,
        model_name: baseline.model_name,
        average_score: baseline.average_score,
        release_ready: baseline.release_ready,
      },
      candidate: {
        id: candidate.id,
        prompt_version: candidate.prompt_version,
        model_name: candidate.model_name,
        average_score: candidate.average_score,
        release_ready: candidate.release_ready,
      },
      language_deltas: languageDeltas,
      case_diffs: caseDiffs,
    });
  } catch {
    return NextResponse.json(
      { detail: "Failed to compare runs." },
      { status: 400 }
    );
  }
}
