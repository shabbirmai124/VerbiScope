"use client";

import { useState } from "react";
import { ArrowRight, CheckCircle2, Sparkles, X, XCircle } from "lucide-react";
import { DatasetSuiteRecord, NavTab, StoredCaseResult } from "./types";

type FetchFn = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

interface ProjectModalProps {
  onClose: () => void;
  onCreated: () => Promise<void>;
  onNotify: (msg: string) => void;
  apiFetch?: FetchFn;
}

export function CreateProjectModal({
  onClose,
  onCreated,
  onNotify,
  apiFetch = fetch,
}: ProjectModalProps) {
  const [name, setName] = useState("");
  const [modelName, setModelName] = useState("OpenAI GPT-4o");
  const [promptVersion, setPromptVersion] = useState("v1.0");
  const [threshold, setThreshold] = useState(70);
  const [environment, setEnvironment] = useState<"Production" | "Staging">(
    "Production"
  );
  const [saving, setSaving] = useState(false);

  async function handleSubmit() {
    if (!name.trim()) return;
    setSaving(true);
    try {
      const res = await apiFetch("/api/v1/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          model_name: modelName,
          prompt_version: promptVersion,
          threshold,
          environment,
        }),
      });
      if (res.ok) {
        await onCreated();
        onNotify(`Project “${name}” created and set active.`);
        onClose();
      } else {
        const err = (await res.json().catch(() => ({}))) as { detail?: string };
        onNotify(err.detail ?? `Unable to create project (HTTP ${res.status}).`);
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="overlay" onClick={onClose}>
      <section className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-top">
          <div>
            <span className="drawer-kicker">WORKSPACE</span>
            <h2>Create a project</h2>
          </div>
          <button className="close-button" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <p className="modal-copy">
          Organize model versions, multilingual suites, and release gate
          thresholds in one place.
        </p>
        <label className="field-label" htmlFor="proj-name">
          Project name
        </label>
        <input
          id="proj-name"
          className="modal-input"
          placeholder="e.g. Dhaka Commerce Bot"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <div className="modal-row-2">
          <div>
            <label className="field-label" htmlFor="proj-model">
              Model name
            </label>
            <input
              id="proj-model"
              className="modal-input"
              value={modelName}
              onChange={(e) => setModelName(e.target.value)}
            />
          </div>
          <div>
            <label className="field-label" htmlFor="proj-ver">
              Prompt version
            </label>
            <input
              id="proj-ver"
              className="modal-input"
              value={promptVersion}
              onChange={(e) => setPromptVersion(e.target.value)}
            />
          </div>
        </div>
        <div className="modal-row-2">
          <div>
            <label className="field-label" htmlFor="proj-thresh">
              Release threshold
            </label>
            <input
              id="proj-thresh"
              type="number"
              min={0}
              max={100}
              className="modal-input"
              value={threshold}
              onChange={(e) => setThreshold(Number(e.target.value))}
            />
          </div>
          <div>
            <label className="field-label" htmlFor="proj-env">
              Environment
            </label>
            <select
              id="proj-env"
              className="modal-input"
              value={environment}
              onChange={(e) =>
                setEnvironment(e.target.value as "Production" | "Staging")
              }
            >
              <option value="Production">Production</option>
              <option value="Staging">Staging</option>
            </select>
          </div>
        </div>
        <button
          className="button button-primary modal-submit"
          disabled={saving || !name.trim()}
          onClick={handleSubmit}
        >
          {saving ? "Creating…" : "Create project"} <ArrowRight size={15} />
        </button>
      </section>
    </div>
  );
}

interface SuiteModalProps {
  onClose: () => void;
  onCreated: () => Promise<void>;
  onNotify: (msg: string) => void;
  apiFetch?: FetchFn;
}

export function CreateSuiteModal({
  onClose,
  onCreated,
  onNotify,
  apiFetch = fetch,
}: SuiteModalProps) {
  const [name, setName] = useState("");
  const [language, setLanguage] = useState<
    "mixed" | "banglish" | "bengali" | "hindi" | "urdu" | "english"
  >("banglish");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit() {
    if (!name.trim()) return;
    setSaving(true);
    try {
      const res = await apiFetch("/api/v1/datasets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_suite",
          name,
          language,
          description,
        }),
      });
      if (res.ok) {
        await onCreated();
        onNotify(`Test suite “${name}” created with starter case.`);
        onClose();
      } else {
        const err = (await res.json().catch(() => ({}))) as { detail?: string };
        onNotify(err.detail ?? `Unable to create suite (HTTP ${res.status}).`);
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="overlay" onClick={onClose}>
      <section className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-top">
          <div>
            <span className="drawer-kicker">TESTING</span>
            <h2>Create a test suite</h2>
          </div>
          <button className="close-button" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <p className="modal-copy">
          Group related Bengali, English, Hindi, Urdu, and Banglish cases and
          run them as a release gate before deployment.
        </p>
        <label className="field-label" htmlFor="suite-name">
          Test suite name
        </label>
        <input
          id="suite-name"
          className="modal-input"
          placeholder="e.g. Delivery & courier escalations"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <label className="field-label" htmlFor="suite-lang" style={{ marginTop: 10 }}>
          Primary language
        </label>
        <select
          id="suite-lang"
          className="modal-input"
          value={language}
          onChange={(e) =>
            setLanguage(
              e.target.value as
                | "mixed"
                | "banglish"
                | "bengali"
                | "hindi"
                | "urdu"
                | "english"
            )
          }
        >
          <option value="bengali">Bengali (বাংলা)</option>
          <option value="english">English</option>
          <option value="hindi">Hindi (हिन्दी)</option>
          <option value="urdu">Urdu (اردو)</option>
          <option value="banglish">Banglish (bn + en)</option>
          <option value="mixed">Multilingual (BN + EN + HI + UR + Banglish)</option>
        </select>
        <label className="field-label" htmlFor="suite-desc" style={{ marginTop: 10 }}>
          Description
        </label>
        <input
          id="suite-desc"
          className="modal-input"
          placeholder="Scope of support workflows covered"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
        <button
          className="button button-primary modal-submit"
          disabled={saving || !name.trim()}
          onClick={handleSubmit}
        >
          {saving ? "Creating…" : "Create test suite"} <ArrowRight size={15} />
        </button>
      </section>
    </div>
  );
}

interface AddCaseModalProps {
  suites: DatasetSuiteRecord[];
  defaultSuiteId?: string;
  onClose: () => void;
  onCreated: () => Promise<void>;
  onNotify: (msg: string) => void;
  apiFetch?: FetchFn;
}

export function AddCaseModal({
  suites,
  defaultSuiteId,
  onClose,
  onCreated,
  onNotify,
  apiFetch = fetch,
}: AddCaseModalProps) {
  const [suiteId, setSuiteId] = useState(defaultSuiteId || suites[0]?.id || "");
  const [language, setLanguage] = useState<
    "Banglish" | "বাংলা" | "हिन्दी" | "اردو" | "English"
  >("Banglish");
  const [input, setInput] = useState("");
  const [expected, setExpected] = useState("");
  const [evidence, setEvidence] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit() {
    if (!input.trim() || !suiteId) return;
    setSaving(true);
    try {
      const res = await apiFetch("/api/v1/datasets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "add_case",
          suite_id: suiteId,
          case_item: {
            input,
            expected_answer: expected,
            evidence,
            language,
          },
        }),
      });
      if (res.ok) {
        await onCreated();
        onNotify("New multilingual test case added to suite.");
        onClose();
      } else {
        const err = (await res.json().catch(() => ({}))) as { detail?: string };
        onNotify(err.detail ?? `Unable to add test case (HTTP ${res.status}).`);
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="overlay" onClick={onClose}>
      <section className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-top">
          <div>
            <span className="drawer-kicker">DATASET CURATION</span>
            <h2>Add test case</h2>
          </div>
          <button className="close-button" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <div className="modal-row-2">
          <div>
            <label className="field-label" htmlFor="case-suite">
              Target suite
            </label>
            <select
              id="case-suite"
              className="modal-input"
              value={suiteId}
              onChange={(e) => setSuiteId(e.target.value)}
            >
              {suites.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="field-label" htmlFor="case-lang">
              Language
            </label>
            <select
              id="case-lang"
              className="modal-input"
              value={language}
              onChange={(e) =>
                setLanguage(
                  e.target.value as
                    | "Banglish"
                    | "বাংলা"
                    | "हिन्दी"
                    | "اردو"
                    | "English"
                )
              }
            >
              <option value="বাংলা">বাংলা (Bengali)</option>
              <option value="English">English</option>
              <option value="हिन्दी">हिन्दी (Hindi)</option>
              <option value="اردو">اردو (Urdu)</option>
              <option value="Banglish">Banglish</option>
            </select>
          </div>
        </div>
        <label className="field-label" htmlFor="case-input" style={{ marginTop: 10 }}>
          Customer message
        </label>
        <textarea
          id="case-input"
          className="quick-textarea short"
          placeholder="e.g. amar bkash payment fail hoyeche kintu taka keteche"
          value={input}
          onChange={(e) => setInput(e.target.value)}
        />
        <label className="field-label" htmlFor="case-expected">
          Expected answer
        </label>
        <textarea
          id="case-expected"
          className="quick-textarea short"
          placeholder="Ideal chatbot response in matching script/language"
          value={expected}
          onChange={(e) => setExpected(e.target.value)}
        />
        <label className="field-label" htmlFor="case-evidence">
          Policy evidence (optional)
        </label>
        <input
          id="case-evidence"
          className="modal-input"
          placeholder="e.g. Failed bKash payments auto-reverse in 48 hours."
          value={evidence}
          onChange={(e) => setEvidence(e.target.value)}
        />
        <button
          className="button button-primary modal-submit"
          disabled={saving || !input.trim()}
          onClick={handleSubmit}
        >
          {saving ? "Saving…" : "Save test case"} <ArrowRight size={15} />
        </button>
      </section>
    </div>
  );
}

interface QuickEvalModalProps {
  onClose: () => void;
  apiFetch?: typeof fetch;
}

export function QuickEvalModal({
  onClose,
  apiFetch = fetch,
}: QuickEvalModalProps) {
  const [inputText, setInputText] = useState(
    "amar parcel ta ekhono asheni, update pabo?"
  );
  const [replyText, setReplyText] = useState(
    "Sorry, apnar order number dile ami tracking check kore janacchi."
  );
  const [expectedText, setExpectedText] = useState(
    "Sorry, apnar order number dile ami tracking check kore janacchi."
  );
  const [evidenceText, setEvidenceText] = useState(
    "Delivery updates require an order number for tracking lookup."
  );
  const [loading, setLoading] = useState(false);
  const [evalError, setEvalError] = useState("");
  const [result, setResult] = useState<StoredCaseResult | null>(null);

  async function handleRun() {
    if (!inputText.trim() || !replyText.trim()) {
      setEvalError("Please enter both a customer message and chatbot response.");
      return;
    }
    setLoading(true);
    setEvalError("");
    try {
      const res = await apiFetch("/api/v1/evaluations/quick", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          input: inputText,
          response: replyText,
          expected_answer: expectedText,
          evidence: evidenceText,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as StoredCaseResult;
        setResult(data);
      } else {
        const err = (await res.json().catch(() => ({}))) as {
          error?: string;
          detail?: string;
        };
        setEvalError(
          err.detail ?? err.error ?? `Quick evaluation failed (HTTP ${res.status}).`
        );
      }
    } catch {
      setEvalError("Network error contacting /api/v1/evaluations/quick.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="overlay" onClick={onClose}>
      <section
        className="modal quick-modal-wide"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="drawer-top">
          <div>
            <span className="drawer-kicker">LIVE EVALUATION API</span>
            <h2>Quick 5-check response analyzer</h2>
          </div>
          <button className="close-button" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <p className="modal-copy">
          Runs VerbiScope’s deterministic Language, Code-switch, Lexical
          Accuracy, Evidence Grounding, and PII Redaction checks via{" "}
          <code>POST /api/v1/evaluations/quick</code>.
        </p>

        <div className="modal-row-2">
          <div>
            <label className="field-label" htmlFor="quick-in">
              Customer message
            </label>
            <textarea
              id="quick-in"
              className="quick-textarea short"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
            />
          </div>
          <div>
            <label className="field-label" htmlFor="quick-rep">
              Chatbot response
            </label>
            <textarea
              id="quick-rep"
              className="quick-textarea short"
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
            />
          </div>
        </div>

        <div className="modal-row-2">
          <div>
            <label className="field-label" htmlFor="quick-exp">
              Expected answer (optional)
            </label>
            <input
              id="quick-exp"
              className="modal-input"
              value={expectedText}
              onChange={(e) => setExpectedText(e.target.value)}
            />
          </div>
          <div>
            <label className="field-label" htmlFor="quick-evi">
              Evidence / policy (optional)
            </label>
            <input
              id="quick-evi"
              className="modal-input"
              value={evidenceText}
              onChange={(e) => setEvidenceText(e.target.value)}
            />
          </div>
        </div>

        <button
          className="button button-primary modal-submit"
          disabled={loading}
          onClick={handleRun}
        >
          <Sparkles size={15} />
          {loading ? "Evaluating…" : "Run 5-check evaluation"}
        </button>

        {evalError ? (
          <p style={{ color: "#dc2626", fontSize: 12.5, margin: "10px 0 0" }}>
            {evalError}
          </p>
        ) : null}

        {result ? (
          <div className="quick-result-box">
            <div className="quick-result-header">
              <div>
                <strong className="tabular-nums" style={{ fontSize: 18 }}>
                  {result.score ?? 0} / 100
                </strong>
                <span className="drawer-meta-text" style={{ marginLeft: 10 }}>
                  Detected: <b>{result.language}</b>
                </span>
              </div>
              <span
                className={`result-pill ${result.passed ? "passed" : "failed"}`}
              >
                <i />
                {result.passed ? "Passed" : "Needs review"}
              </span>
            </div>
            <div className="quick-checks-mini">
              {[
                ["Language", result.checks.language.passed, result.checks.language.score],
                ["Code-switch", result.checks.code_switch.passed, result.checks.code_switch.score],
                ["Accuracy", result.checks.accuracy.passed, result.checks.accuracy.score],
                ["Grounding", result.checks.grounding.passed, result.checks.grounding.score],
                ["PII Safety", result.checks.safety.passed, result.checks.safety.score],
              ].map(([label, passed, sc]) => (
                <div className="mini-check-item" key={String(label)}>
                  {passed === false ? (
                    <XCircle size={13} color="#c96871" />
                  ) : (
                    <CheckCircle2 size={13} color="#348b6b" />
                  )}
                  <span>{label}</span>
                  <b className="tabular-nums">{sc !== null ? `${sc}%` : "—"}</b>
                </div>
              ))}
            </div>
            <p className="eval-disclaimer" style={{ marginTop: 8, display: "block" }}>
              Redacted output: <code>{result.response}</code>
            </p>
          </div>
        ) : null}
      </section>
    </div>
  );
}

interface ApiConnectModalProps {
  onClose: () => void;
  onNavigate: (tab: NavTab) => void;
}

export function ApiConnectModal({ onClose, onNavigate }: ApiConnectModalProps) {
  return (
    <div className="overlay" onClick={onClose}>
      <section className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-top">
          <div>
            <span className="drawer-kicker">INTEGRATION</span>
            <h2>Connect your chatbot</h2>
          </div>
          <button className="close-button" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <p className="modal-copy">
          Call the evaluation endpoint from CI/CD, the Python SDK, or your model
          pipeline before deploying prompt changes.
        </p>
        <div className="api-box">
          <span>Batch endpoint</span>
          <code>POST /api/v1/evaluations</code>
        </div>
        <div className="api-box">
          <span>Quick endpoint</span>
          <code>POST /api/v1/evaluations/quick</code>
        </div>
        <button
          className="button button-primary modal-submit"
          onClick={() => {
            onClose();
            onNavigate("Settings");
          }}
        >
          Manage API keys &amp; snippets <ArrowRight size={15} />
        </button>
      </section>
    </div>
  );
}
