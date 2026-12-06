import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  DatasetCaseRecord,
  DatasetSuiteRecord,
  getWorkspaceState,
  saveWorkspaceState,
} from "@/lib/store";
import {
  MAX_SHORT_LENGTH,
  MAX_TEXT_LENGTH,
  sanitizeString,
  verifyApiAuth,
} from "@/lib/security";

const ALLOWED_SUITE_LANGS = new Set(["bengali", "english", "banglish", "urdu", "hindi", "mixed"]);
const ALLOWED_DISPLAY_LANGS = new Set(["Banglish", "বাংলা", "اردو", "हिन्दी", "English"]);

export async function GET(req: NextRequest) {
  const state = getWorkspaceState();
  const auth = verifyApiAuth(req, state.api_keys, "read", state.sessions);
  if (!auth.authorized) {
    return NextResponse.json(
      { detail: auth.reason },
      { status: auth.status ?? 401 }
    );
  }
  return NextResponse.json({ suites: state.suites });
}

export async function POST(req: NextRequest) {
  const state = getWorkspaceState();
  const auth = verifyApiAuth(req, state.api_keys, "admin", state.sessions);
  if (!auth.authorized) {
    return NextResponse.json({ detail: auth.reason }, { status: auth.status ?? 401 });
  }

  try {
    const body = (await req.json()) as Record<string, unknown>;
    const now = new Date().toISOString();

    if (body?.action === "add_case") {
      const suiteId = sanitizeString(body?.suite_id, MAX_SHORT_LENGTH);
      const caseObj =
        body?.case_item && typeof body.case_item === "object"
          ? (body.case_item as Record<string, unknown>)
          : null;
      if (!suiteId || !caseObj) {
        return NextResponse.json(
          { detail: "suite_id and case_item are required." },
          { status: 400 }
        );
      }

      const suite = state.suites.find((s) => s.id === suiteId);
      if (!suite) {
        return NextResponse.json({ detail: "Suite not found." }, { status: 404 });
      }

      const input = sanitizeString(caseObj.input, MAX_TEXT_LENGTH);
      if (!input) {
        return NextResponse.json(
          { detail: "Case input message is required." },
          { status: 400 }
        );
      }

      const rawDisplayLang = sanitizeString(caseObj.language, 24);
      const displayLang: "Banglish" | "বাংলা" | "اردو" | "हिन्दी" | "English" =
        rawDisplayLang && ALLOWED_DISPLAY_LANGS.has(rawDisplayLang)
          ? (rawDisplayLang as "Banglish" | "বাংলা" | "اردو" | "हिन्दी" | "English")
          : "Banglish";

      const newCase: DatasetCaseRecord = {
        id:
          sanitizeString(caseObj.id, MAX_SHORT_LENGTH) ||
          `case-${crypto.randomUUID().slice(0, 6)}`,
        input,
        expected_answer:
          sanitizeString(caseObj.expected_answer ?? "", MAX_TEXT_LENGTH) ?? "",
        evidence:
          sanitizeString(caseObj.evidence ?? "", MAX_TEXT_LENGTH) || undefined,
        suite: suite.name,
        language: displayLang,
        native_reviewed: false,
      };
      suite.cases.unshift(newCase);
      state.activity.unshift({
        id: `act-${crypto.randomUUID().slice(0, 6)}`,
        type: "suite",
        title: "Test case added",
        detail: `${suite.name} · ${newCase.id} (${newCase.language})`,
        timestamp: now,
      });
      state.activity = state.activity.slice(0, 20);
      saveWorkspaceState(state);
      return NextResponse.json({ suite, case: newCase }, { status: 201 });
    }

    const name = sanitizeString(body?.name, MAX_SHORT_LENGTH);
    if (!name) {
      return NextResponse.json(
        { detail: "Test suite name is required." },
        { status: 400 }
      );
    }

    const rawLang = sanitizeString(body?.language, 24) ?? "mixed";
    const lang = (
      ALLOWED_SUITE_LANGS.has(rawLang) ? rawLang : "mixed"
    ) as "bengali" | "english" | "banglish" | "urdu" | "hindi" | "mixed";

    const displayLang: "Banglish" | "বাংলা" | "اردو" | "हिन्दी" | "English" =
      lang === "bengali"
        ? "বাংলা"
        : lang === "urdu"
        ? "اردو"
        : lang === "hindi"
        ? "हिन्दी"
        : lang === "banglish"
        ? "Banglish"
        : "English";

    const starterCase: DatasetCaseRecord = {
      id: `${lang.slice(0, 3)}-${crypto.randomUUID().slice(0, 4)}`,
      input:
        displayLang === "বাংলা"
          ? "আমার অর্ডারের ডেলিভারি কবে হবে?"
          : displayLang === "हिन्दी"
          ? "मेरा ऑर्डर कब तक डिलीवर होगा?"
          : displayLang === "اردو"
          ? "میرا آرڈر کب تک ڈیلیور ہوگا؟"
          : displayLang === "Banglish"
          ? "amar order ta kobe delivery hobe?"
          : "When will my order be delivered?",
      expected_answer:
        displayLang === "বাংলা"
          ? "অর্ডার নম্বর দিলে ডেলিভারির সময় জানিয়ে দেব।"
          : displayLang === "हिन्दी"
          ? "कृपया अपना ऑर्डर नंबर साझा करें ताकि मैं डिलीवरी की तारीख जांचकर बता सकूं।"
          : displayLang === "اردو"
          ? "براہِ کرم آرڈر نمبر شیئر کریں تاکہ میں ڈیلیوری کا وقت چیک کر کے بتا سکوں۔"
          : displayLang === "Banglish"
          ? "Order number dile ami delivery time check kore janacchi."
          : "Please share your order number and I will check the delivery date.",
      evidence: "Orders are tracked using the customer's order number.",
      suite: name,
      language: displayLang,
      native_reviewed: false,
    };

    const suite: DatasetSuiteRecord = {
      id: `suite-${crypto.randomUUID().slice(0, 8)}`,
      project_id: state.active_project_id,
      name,
      language: lang,
      native_reviewed: false,
      description:
        sanitizeString(body?.description ?? "", 400) ||
        `Custom ${lang} evaluation suite created in workspace.`,
      cases: [starterCase],
      created_at: now,
    };

    state.suites.unshift(suite);
    state.activity.unshift({
      id: `act-${crypto.randomUUID().slice(0, 6)}`,
      type: "suite",
      title: "Test suite created",
      detail: `${suite.name} · 1 starter case`,
      timestamp: now,
    });
    state.activity = state.activity.slice(0, 20);
    saveWorkspaceState(state);

    return NextResponse.json({ suite }, { status: 201 });
  } catch {
    return NextResponse.json(
      { detail: "Failed to update dataset suite." },
      { status: 400 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  const state = getWorkspaceState();
  const auth = verifyApiAuth(req, state.api_keys, "admin", state.sessions);
  if (!auth.authorized) {
    return NextResponse.json({ detail: auth.reason }, { status: auth.status ?? 401 });
  }

  try {
    const body = (await req.json()) as Record<string, unknown>;
    const suiteId = sanitizeString(body?.suite_id, MAX_SHORT_LENGTH);
    if (!suiteId) {
      return NextResponse.json(
        { detail: "suite_id is required." },
        { status: 400 }
      );
    }
    const suite = state.suites.find((s) => s.id === suiteId);
    if (!suite) {
      return NextResponse.json({ detail: "Suite not found." }, { status: 404 });
    }
    if (typeof body?.native_reviewed === "boolean") {
      suite.native_reviewed = body.native_reviewed;
    }
    saveWorkspaceState(state);
    return NextResponse.json({ suite });
  } catch {
    return NextResponse.json(
      { detail: "Invalid suite patch." },
      { status: 400 }
    );
  }
}
