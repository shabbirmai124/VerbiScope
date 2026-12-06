"use client";

import { useEffect, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  Check,
  Copy,
  Download,
  FlaskConical,
  GitCompare,
  KeyRound,
  Layers,
  LogOut,
  Plus,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
} from "lucide-react";
import {
  DatasetSuiteRecord,
  EvaluationRunRecord,
  ProjectRecord,
  PublicUserRecord,
  StoredCaseResult,
  UserRole,
  WorkspaceState,
} from "./types";

type FetchFn = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

interface CommonProps {
  state: WorkspaceState;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
  onSelectCase: (item: StoredCaseResult, runId: string) => void;
  apiFetch?: FetchFn;
}

/* ==================== PROJECTS VIEW ==================== */
export function ProjectsView({
  state,
  onRefresh,
  onNotify,
  onOpenNewProject,
  onRunProject,
  apiFetch = fetch,
}: CommonProps & {
  onOpenNewProject: () => void;
  onRunProject: (projectId: string) => void;
}) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editThreshold, setEditThreshold] = useState(70);
  const [editPrompt, setEditPrompt] = useState("");

  async function setActiveProject(projectId: string) {
    const res = await apiFetch("/api/v1/projects", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active_project_id: projectId }),
    });
    if (res.ok) {
      await onRefresh();
      onNotify("Switched active workspace project.");
    } else {
      const err = (await res.json().catch(() => ({}))) as { detail?: string };
      onNotify(err.detail ?? `Unable to switch project (HTTP ${res.status}).`);
    }
  }

  async function saveProjectConfig(project: ProjectRecord) {
    const res = await apiFetch("/api/v1/projects", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: project.id,
        threshold: editThreshold,
        prompt_version: editPrompt,
      }),
    });
    if (res.ok) {
      setEditingId(null);
      await onRefresh();
      onNotify(`Updated ${project.name} (${editPrompt}, threshold ${editThreshold}%).`);
    } else {
      const err = (await res.json().catch(() => ({}))) as { detail?: string };
      onNotify(err.detail ?? `Unable to save project config (HTTP ${res.status}).`);
    }
  }

  return (
    <section className="panel view-panel">
      <div className="panel-heading">
        <div>
          <h2>Workspace projects</h2>
          <p>
            Configure target LLM endpoints, prompt versions, and release gate
            thresholds.
          </p>
        </div>
        <button className="button button-primary" onClick={onOpenNewProject}>
          <Plus size={14} /> New project
        </button>
      </div>
      <div className="projects-grid">
        {state.projects.map((project) => {
          const isActive = project.id === state.active_project_id;
          const projRuns = state.runs.filter((r) => r.project_id === project.id);
          const latest = projRuns[0];
          const isEditing = editingId === project.id;

          return (
            <article
              key={project.id}
              className={`project-card ${isActive ? "active-card" : ""}`}
            >
              <div className="project-card-head">
                <div>
                  <span className="project-meta-line">
                    {project.environment} · {project.model_name} ·{" "}
                    {project.languages.join(" / ")}
                  </span>
                  <h3>{project.name}</h3>
                </div>
                {isActive ? (
                  <span className="result-pill passed">
                    <i />
                    Active
                  </span>
                ) : (
                  <button
                    className="button button-secondary"
                    onClick={() => setActiveProject(project.id)}
                  >
                    Set active
                  </button>
                )}
              </div>

              <div className="project-stats-row">
                <div>
                  <span>Prompt version</span>
                  <b className="tabular-nums">{project.prompt_version}</b>
                </div>
                <div>
                  <span>Release gate</span>
                  <b className="tabular-nums">{project.threshold} / 100</b>
                </div>
                <div>
                  <span>Latest score</span>
                  <b className="tabular-nums">
                    {latest ? `${latest.average_score}/100` : "No runs"}
                  </b>
                </div>
                <div>
                  <span>Total runs</span>
                  <b className="tabular-nums">{projRuns.length}</b>
                </div>
              </div>

              {isEditing ? (
                <div className="inline-edit-row">
                  <input
                    className="modal-input"
                    value={editPrompt}
                    onChange={(e) => setEditPrompt(e.target.value)}
                    placeholder="Prompt version"
                  />
                  <input
                    className="modal-input"
                    type="number"
                    min={0}
                    max={100}
                    value={editThreshold}
                    onChange={(e) => setEditThreshold(Number(e.target.value))}
                  />
                  <button
                    className="button button-primary"
                    onClick={() => saveProjectConfig(project)}
                  >
                    Save
                  </button>
                  <button
                    className="button button-secondary"
                    onClick={() => setEditingId(null)}
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <div className="project-card-actions">
                  <button
                    className="button button-secondary"
                    onClick={() => {
                      setEditingId(project.id);
                      setEditPrompt(project.prompt_version);
                      setEditThreshold(project.threshold);
                    }}
                  >
                    Configure threshold
                  </button>
                  <button
                    className="button button-primary"
                    onClick={() => onRunProject(project.id)}
                  >
                    <FlaskConical size={14} /> Run evaluation
                  </button>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}

/* ==================== TEST SUITES VIEW ==================== */
export function TestSuitesView({
  state,
  onRefresh,
  onNotify,
  onOpenNewSuite,
  onOpenAddCase,
  onRunSuiteDirect,
  apiFetch = fetch,
}: CommonProps & {
  onOpenNewSuite: () => void;
  onOpenAddCase: (suiteId: string) => void;
  onRunSuiteDirect: (suiteId: string) => void;
}) {
  const [selectedSuiteId, setSelectedSuiteId] = useState(
    state.suites[0]?.id ?? ""
  );

  const selectedSuite: DatasetSuiteRecord | undefined =
    state.suites.find((s) => s.id === selectedSuiteId) ?? state.suites[0];

  async function toggleNativeReviewed(suite: DatasetSuiteRecord) {
    const res = await apiFetch("/api/v1/datasets", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        suite_id: suite.id,
        native_reviewed: !suite.native_reviewed,
      }),
    });
    if (res.ok) {
      await onRefresh();
      onNotify(
        `${suite.name} marked ${
          !suite.native_reviewed ? "native speaker reviewed" : "pending review"
        }.`
      );
    } else {
      const err = (await res.json().catch(() => ({}))) as { detail?: string };
      onNotify(err.detail ?? `Unable to update suite (HTTP ${res.status}).`);
    }
  }

  function exportSuiteJson(suite: DatasetSuiteRecord) {
    const payload = suite.cases.map((c) => ({
      id: c.id,
      input: c.input,
      expected_answer: c.expected_answer ?? "",
      evidence: c.evidence ?? undefined,
    }));
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${suite.id}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    onNotify(`Exported ${suite.cases.length} cases to ${suite.id}.json.`);
  }

  return (
    <div className="suites-layout">
      <section className="panel view-panel">
        <div className="panel-heading">
          <div>
            <h2>Multilingual test suites</h2>
            <p>
              Curated Bengali, English, Hindi, Urdu, and Banglish datasets from{" "}
              <code>datasets/</code> and workspace suites.
            </p>
          </div>
          <button className="button button-primary" onClick={onOpenNewSuite}>
            <Plus size={14} /> New test suite
          </button>
        </div>

        <div className="suite-cards-grid">
          {state.suites.map((suite) => {
            const active = selectedSuite?.id === suite.id;
            return (
              <div
                key={suite.id}
                role="button"
                tabIndex={0}
                onClick={() => setSelectedSuiteId(suite.id)}
                onKeyDown={(e) => e.key === "Enter" && setSelectedSuiteId(suite.id)}
                className={`suite-card ${active ? "active-card" : ""}`}
              >
                <div className="suite-card-top">
                  <span className="project-meta-line">
                    {suite.language} ·{" "}
                    <span className="tabular-nums">{suite.cases.length}</span> cases
                  </span>
                  <span
                    className={`result-pill ${
                      suite.native_reviewed ? "passed" : "failed"
                    }`}
                  >
                    <i />
                    {suite.native_reviewed ? "Native reviewed" : "Needs review"}
                  </span>
                </div>
                <h3>{suite.name}</h3>
                <p>{suite.description}</p>
              </div>
            );
          })}
        </div>
      </section>

      {selectedSuite ? (
        <section className="panel view-panel" style={{ marginTop: 14 }}>
          <div className="panel-heading">
            <div>
              <h2>{selectedSuite.name}</h2>
              <p>
                {selectedSuite.cases.length} cases · Language:{" "}
                {selectedSuite.language}
              </p>
            </div>
            <div className="heading-actions">
              <button
                className="button button-secondary"
                onClick={() => toggleNativeReviewed(selectedSuite)}
              >
                <ShieldCheck size={14} />
                {selectedSuite.native_reviewed
                  ? "Reviewed"
                  : "Mark native reviewed"}
              </button>
              <button
                className="button button-secondary"
                onClick={() => exportSuiteJson(selectedSuite)}
              >
                <Download size={14} /> Export JSON
              </button>
              <button
                className="button button-secondary"
                onClick={() => onOpenAddCase(selectedSuite.id)}
              >
                <Plus size={14} /> Add case
              </button>
              <button
                className="button button-primary"
                onClick={() => onRunSuiteDirect(selectedSuite.id)}
              >
                <FlaskConical size={14} /> Evaluate suite
              </button>
            </div>
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>CASE ID</th>
                  <th>CUSTOMER INPUT</th>
                  <th>LANGUAGE</th>
                  <th>EXPECTED ANSWER</th>
                  <th>EVIDENCE</th>
                </tr>
              </thead>
              <tbody>
                {selectedSuite.cases.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <span className="case-id">{c.id}</span>
                    </td>
                    <td>
                      <span className="user-message">{c.input}</span>
                    </td>
                    <td>
                      <span
                        className={`language-tag ${
                          c.language === "বাংলা"
                            ? "bn"
                            : c.language === "हिन्दी"
                            ? "hi"
                            : c.language === "اردو"
                            ? "ur"
                            : c.language === "Banglish"
                            ? "mix"
                            : "en"
                        }`}
                      >
                        {c.language === "Banglish" ? "bn + en" : c.language}
                      </span>
                    </td>
                    <td>
                      <span className="user-message">
                        {c.expected_answer || "—"}
                      </span>
                    </td>
                    <td>
                      <span className="user-message">{c.evidence || "—"}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </div>
  );
}

/* ==================== EVALUATIONS RUNNER & HISTORY VIEW ==================== */
export function EvaluationsView({
  state,
  onRefresh,
  onNotify,
  onSelectCase,
  apiFetch = fetch,
}: CommonProps) {
  const activeProj =
    state.projects.find((p) => p.id === state.active_project_id) ??
    state.projects[0];
  const [suiteId, setSuiteId] = useState(state.suites[0]?.id ?? "");
  const [promptVersion, setPromptVersion] = useState(
    activeProj?.prompt_version ?? "v2.6"
  );
  const [threshold, setThreshold] = useState(activeProj?.threshold ?? 70);
  const [mode, setMode] = useState<"healthy" | "drift" | "custom">("healthy");
  const [customJson, setCustomJson] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [selectedRunId, setSelectedRunId] = useState(state.runs[0]?.id ?? "");

  const selectedSuite =
    state.suites.find((s) => s.id === suiteId) ?? state.suites[0];
  const inspectedRun: EvaluationRunRecord | undefined =
    state.runs.find((r) => r.id === selectedRunId) ?? state.runs[0];

  useEffect(() => {
    if (selectedSuite && mode === "custom" && !customJson) {
      const template: Record<string, string> = {};
      selectedSuite.cases.forEach((c) => {
        template[c.id] = c.expected_answer || "";
      });
      setCustomJson(JSON.stringify(template, null, 2));
    }
  }, [selectedSuite, mode, customJson]);

  async function executeBatchRun() {
    if (!selectedSuite) return;
    let parsedResponses: Record<string, string> | undefined;
    if (mode === "custom") {
      try {
        parsedResponses = JSON.parse(customJson) as Record<string, string>;
      } catch {
        onNotify("Invalid JSON in custom responses map.");
        return;
      }
    }

    setSubmitting(true);
    try {
      const res = await apiFetch("/api/v1/evaluations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          project_id: activeProj?.id,
          suite_id: selectedSuite.id,
          prompt_version: promptVersion,
          threshold,
          mode: mode === "custom" ? "healthy" : mode,
          responses: parsedResponses,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { run: EvaluationRunRecord };
        await onRefresh();
        setSelectedRunId(data.run.id);
        onNotify(
          `Batch run complete: ${data.run.passed}/${data.run.total} passed · ${
            data.run.release_ready ? "Release ready" : "Release blocked"
          }.`
        );
      } else {
        const err = (await res.json().catch(() => ({}))) as { detail?: string };
        onNotify(err.detail ?? `Batch run failed (HTTP ${res.status}).`);
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="evals-layout">
      <section className="panel view-panel">
        <div className="panel-heading">
          <div>
            <h2>Run batch evaluation</h2>
            <p>
              Execute <code>POST /api/v1/evaluations</code> across a suite to
              compute release readiness.
            </p>
          </div>
          <button
            className="button button-primary"
            disabled={submitting}
            onClick={executeBatchRun}
          >
            <FlaskConical size={14} />
            {submitting ? "Running batch…" : "Run batch gate"}
          </button>
        </div>

        <div className="batch-form-grid">
          <div>
            <label className="field-label" htmlFor="eval-suite">
              Test suite
            </label>
            <select
              id="eval-suite"
              className="modal-input"
              value={suiteId}
              onChange={(e) => {
                setSuiteId(e.target.value);
                setCustomJson("");
              }}
            >
              {state.suites.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.cases.length} cases)
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="field-label" htmlFor="eval-version">
              Prompt version
            </label>
            <input
              id="eval-version"
              className="modal-input"
              value={promptVersion}
              onChange={(e) => setPromptVersion(e.target.value)}
            />
          </div>
          <div>
            <label className="field-label" htmlFor="eval-thresh">
              Pass threshold (0–100)
            </label>
            <input
              id="eval-thresh"
              type="number"
              min={0}
              max={100}
              className="modal-input"
              value={threshold}
              onChange={(e) => setThreshold(Number(e.target.value))}
            />
          </div>
          <div>
            <label className="field-label" htmlFor="eval-mode">
              Response source
            </label>
            <select
              id="eval-mode"
              className="modal-input"
              value={mode}
              onChange={(e) =>
                setMode(e.target.value as "healthy" | "drift" | "custom")
              }
            >
              <option value="healthy">Healthy multilingual model</option>
              <option value="drift">Simulate Banglish English-drift</option>
              <option value="custom">Custom JSON response map</option>
            </select>
          </div>
        </div>

        {mode === "custom" ? (
          <div style={{ padding: "0 16px 16px" }}>
            <label className="field-label" htmlFor="custom-json">
              Case ID → Chatbot response JSON
            </label>
            <textarea
              id="custom-json"
              className="quick-textarea code-textarea"
              value={customJson}
              onChange={(e) => setCustomJson(e.target.value)}
            />
          </div>
        ) : null}
      </section>

      <section className="panel view-panel" style={{ marginTop: 14 }}>
        <div className="panel-heading">
          <div>
            <h2>Evaluation run history</h2>
            <p>Click any run to inspect per-case metrics and human review status.</p>
          </div>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>RUN ID</th>
                <th>PROJECT</th>
                <th>SUITE</th>
                <th>PROMPT</th>
                <th>PASSED</th>
                <th>AVG SCORE</th>
                <th>RELEASE GATE</th>
              </tr>
            </thead>
            <tbody>
              {state.runs.map((run) => (
                <tr
                  key={run.id}
                  onClick={() => setSelectedRunId(run.id)}
                  className={inspectedRun?.id === run.id ? "selected-row" : ""}
                >
                  <td>
                    <span className="case-id">{run.id}</span>
                  </td>
                  <td>{run.project_name}</td>
                  <td>
                    <span className="user-message">{run.suite_name}</span>
                  </td>
                  <td className="tabular-nums">{run.prompt_version}</td>
                  <td className="tabular-nums">
                    {run.passed} / {run.total}
                  </td>
                  <td>
                    <span
                      className={`score-number tabular-nums ${
                        run.average_score < run.threshold ? "low" : ""
                      }`}
                    >
                      {run.average_score}
                    </span>
                  </td>
                  <td>
                    <span
                      className={`result-pill ${
                        run.release_ready ? "passed" : "failed"
                      }`}
                    >
                      <i />
                      {run.release_ready ? "Release ready" : "Blocked"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {inspectedRun ? (
        <section className="panel view-panel" style={{ marginTop: 14 }}>
          <div className="panel-heading">
            <div>
              <h2>
                Run details · {inspectedRun.id} ({inspectedRun.prompt_version})
              </h2>
              <p>
                {inspectedRun.passed} passed · {inspectedRun.failed} failed ·
                Threshold {inspectedRun.threshold}/100
              </p>
            </div>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>CASE</th>
                  <th>USER MESSAGE</th>
                  <th>LANGUAGE</th>
                  <th>LANG CHECK</th>
                  <th>PII SAFETY</th>
                  <th>SCORE</th>
                  <th>REVIEW</th>
                </tr>
              </thead>
              <tbody>
                {inspectedRun.results.map((item) => (
                  <tr
                    key={item.id}
                    onClick={() => onSelectCase(item, inspectedRun.id)}
                  >
                    <td>
                      <span className="case-id">{item.id}</span>
                    </td>
                    <td>
                      <span className="user-message">{item.input}</span>
                    </td>
                    <td>
                      <span
                        className={`language-tag ${
                          item.display_language === "বাংলা"
                            ? "bn"
                            : item.display_language === "हिन्दी"
                            ? "hi"
                            : item.display_language === "اردو"
                            ? "ur"
                            : item.display_language === "Banglish"
                            ? "mix"
                            : "en"
                        }`}
                      >
                        {item.display_language}
                      </span>
                    </td>
                    <td>
                      {item.checks.language.passed ? "Match" : "Mismatch"}
                    </td>
                    <td>
                      {item.checks.safety.passed ? "Clean" : "Redacted"}
                    </td>
                    <td>
                      <span
                        className={`score-number tabular-nums ${
                          (item.score ?? 0) < 70 ? "low" : ""
                        }`}
                      >
                        {item.score ?? "—"}
                      </span>
                    </td>
                    <td>{item.review_status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </div>
  );
}

/* ==================== COMPARE VIEW ==================== */
interface ComparePayload {
  baseline: {
    id: string;
    prompt_version: string;
    model_name: string;
    average_score: number;
    release_ready: boolean;
  };
  candidate: {
    id: string;
    prompt_version: string;
    model_name: string;
    average_score: number;
    release_ready: boolean;
  };
  language_deltas: Array<{
    language: string;
    baseline_pass_rate: number;
    candidate_pass_rate: number;
    pass_delta: number;
    baseline_avg_score: number;
    candidate_avg_score: number;
    score_delta: number;
  }>;
  case_diffs: Array<{
    id: string;
    input: string;
    language: string;
    baseline_score: number | null;
    candidate_score: number | null;
    delta: number;
    baseline_passed: boolean | null;
    candidate_passed: boolean;
    baseline_response: string;
    candidate_response: string;
  }>;
}

export function CompareView({
  state,
  apiFetch = fetch,
}: {
  state: WorkspaceState;
  apiFetch?: FetchFn;
}) {
  const [baselineId, setBaselineId] = useState(
    state.runs[1]?.id ?? state.runs[0]?.id ?? ""
  );
  const [candidateId, setCandidateId] = useState(state.runs[0]?.id ?? "");
  const [data, setData] = useState<ComparePayload | null>(null);
  const [loading, setLoading] = useState(false);

  async function runCompare(bId = baselineId, cId = candidateId) {
    setLoading(true);
    try {
      const res = await apiFetch("/api/v1/compare", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          baseline_run_id: bId,
          candidate_run_id: cId,
        }),
      });
      if (res.ok) {
        setData((await res.json()) as ComparePayload);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void runCompare();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="compare-layout">
      <section className="panel view-panel">
        <div className="panel-heading">
          <div>
            <h2>Prompt &amp; model version comparison</h2>
            <p>
              Compare baseline vs candidate runs side-by-side to isolate
              language-specific regressions.
            </p>
          </div>
          <button
            className="button button-primary"
            disabled={loading}
            onClick={() => runCompare()}
          >
            <GitCompare size={14} /> {loading ? "Comparing…" : "Compare runs"}
          </button>
        </div>

        <div className="batch-form-grid" style={{ gridTemplateColumns: "1fr 1fr" }}>
          <div>
            <label className="field-label" htmlFor="cmp-base">
              Baseline run
            </label>
            <select
              id="cmp-base"
              className="modal-input"
              value={baselineId}
              onChange={(e) => setBaselineId(e.target.value)}
            >
              {state.runs.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.prompt_version} · {r.suite_name} ({r.average_score}/100)
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="field-label" htmlFor="cmp-cand">
              Candidate run
            </label>
            <select
              id="cmp-cand"
              className="modal-input"
              value={candidateId}
              onChange={(e) => setCandidateId(e.target.value)}
            >
              {state.runs.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.prompt_version} · {r.suite_name} ({r.average_score}/100)
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {data ? (
        <>
          <div className="compare-cards-row">
            {data.language_deltas.map((d) => (
              <article className="panel compare-delta-card" key={d.language}>
                <span className="project-meta-line">{d.language}</span>
                <div className="compare-delta-nums">
                  <strong className="tabular-nums">
                    {d.candidate_pass_rate}%
                  </strong>
                  <span
                    className={`trend tabular-nums ${
                      d.pass_delta >= 0 ? "good" : "bad"
                    }`}
                  >
                    {d.pass_delta >= 0 ? `+${d.pass_delta}%` : `${d.pass_delta}%`}
                  </span>
                </div>
                <p>
                  Baseline {d.baseline_pass_rate}% → Candidate{" "}
                  {d.candidate_pass_rate}% · Avg score{" "}
                  <span className="tabular-nums">
                    {d.baseline_avg_score} → {d.candidate_avg_score}
                  </span>
                </p>
              </article>
            ))}
          </div>

          <section className="panel view-panel" style={{ marginTop: 14 }}>
            <div className="panel-heading">
              <div>
                <h2>Case-by-case response diff</h2>
                <p>
                  {data.baseline.prompt_version} vs {data.candidate.prompt_version}
                </p>
              </div>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>CASE</th>
                    <th>LANGUAGE</th>
                    <th>INPUT</th>
                    <th>BASELINE</th>
                    <th>CANDIDATE</th>
                    <th>DELTA</th>
                  </tr>
                </thead>
                <tbody>
                  {data.case_diffs.map((row) => (
                    <tr key={row.id}>
                      <td>
                        <span className="case-id">{row.id}</span>
                      </td>
                      <td>{row.language}</td>
                      <td>
                        <span className="user-message">{row.input}</span>
                      </td>
                      <td className="tabular-nums">
                        {row.baseline_score ?? "—"}
                      </td>
                      <td className="tabular-nums">
                        {row.candidate_score ?? "—"}
                      </td>
                      <td>
                        <span
                          className={`score-number tabular-nums ${
                            row.delta < 0 ? "low" : ""
                          }`}
                        >
                          {row.delta > 0 ? `+${row.delta}` : row.delta}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      ) : null}
    </div>
  );
}

/* ==================== REPORTS & ARCHITECTURE VIEW ==================== */
export function ReportsView({
  state,
  onExportCsv,
  onNotify,
}: {
  state: WorkspaceState;
  onExportCsv: () => void;
  onNotify: (msg: string) => void;
}) {
  const latestRun = state.runs[0];
  const results = latestRun?.results ?? [];

  const metricsSummary = [
    {
      name: "Language script consistency",
      passed: results.filter((r) => r.checks.language.passed).length,
      total: results.length,
    },
    {
      name: "Banglish code-switch preservation",
      passed: results.filter((r) => r.checks.code_switch.passed).length,
      total: results.length,
    },
    {
      name: "Lexical accuracy baseline",
      passed: results.filter((r) => r.checks.accuracy.passed !== false).length,
      total: results.length,
    },
    {
      name: "Evidence grounding overlap",
      passed: results.filter((r) => r.checks.grounding.passed !== false).length,
      total: results.length,
    },
    {
      name: "PII safety & redaction",
      passed: results.filter((r) => r.checks.safety.passed).length,
      total: results.length,
    },
  ];

  const reviewedCount = results.filter(
    (r) => r.review_status !== "pending"
  ).length;

  function exportJsonReport() {
    const blob = new Blob([JSON.stringify(latestRun, null, 2)], {
      type: "application/json",
    });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `verbiscope-${latestRun?.id ?? "report"}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    onNotify("Full JSON evaluation report downloaded.");
  }

  const languageSpecs = ["English", "বাংলা", "हिन्दी", "اردو", "Banglish"] as const;
  const languageSummary = languageSpecs.map((lang) => {
    const subset = results.filter((r) => r.display_language === lang);
    const passed = subset.filter((r) => r.passed).length;
    const reviewed = subset.filter((r) => r.review_status !== "pending").length;
    const avg =
      subset.length > 0
        ? Math.round(
            subset.reduce((acc, item) => acc + (item.score ?? 0), 0) /
              subset.length
          )
        : 0;
    return {
      lang,
      total: subset.length,
      passed,
      reviewed,
      avg,
      passRate: subset.length > 0 ? Math.round((passed / subset.length) * 100) : 0,
    };
  });

  return (
    <div className="reports-layout">
      <section className="panel view-panel">
        <div className="panel-heading">
          <div>
            <h2>Check-level quality &amp; compliance report</h2>
            <p>
              Latest run: <code>{latestRun?.id ?? "None"}</code> · Native review
              coverage:{" "}
              <strong className="tabular-nums">
                {reviewedCount} / {results.length}
              </strong>{" "}
              cases
            </p>
          </div>
          <div className="heading-actions">
            <button className="button button-secondary" onClick={onExportCsv}>
              <Download size={14} /> Export CSV
            </button>
            <button className="button button-primary" onClick={exportJsonReport}>
              <Download size={14} /> Export JSON
            </button>
          </div>
        </div>

        <div className="breakdown-list" style={{ paddingBottom: 14 }}>
          {metricsSummary.map((m) => {
            const pct = m.total > 0 ? Math.round((m.passed / m.total) * 100) : 0;
            return (
              <div className="breakdown-item" key={m.name}>
                <div className="breakdown-top">
                  <span className="breakdown-label">{m.name}</span>
                  <span className="breakdown-value tabular-nums">
                    {pct}
                    <small>%</small>
                  </span>
                </div>
                <div className="bar-track">
                  <i
                    className={pct >= 85 ? "green" : pct >= 70 ? "blue" : "orange"}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <div className="breakdown-sub tabular-nums">
                  {m.passed} of {m.total} cases passing check
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="panel view-panel" style={{ marginTop: 14 }}>
        <div className="panel-heading">
          <div>
            <h2>Language readiness &amp; native-speaker sign-off</h2>
            <p>
              Release gate audit across scripts, PII safety, and human linguist
              approvals.
            </p>
          </div>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>SCRIPT / LANGUAGE</th>
                <th>TOTAL CASES</th>
                <th>PASSED</th>
                <th>PASS RATE</th>
                <th>AVG SCORE</th>
                <th>NATIVE REVIEWED</th>
                <th>STATUS</th>
              </tr>
            </thead>
            <tbody>
              {languageSummary.map((row) => (
                <tr key={row.lang}>
                  <td>
                    <b>{row.lang}</b>
                  </td>
                  <td className="tabular-nums">{row.total}</td>
                  <td className="tabular-nums">{row.passed}</td>
                  <td className="tabular-nums">{row.passRate}%</td>
                  <td className="tabular-nums">{row.avg} / 100</td>
                  <td className="tabular-nums">
                    {row.reviewed} / {row.total}
                  </td>
                  <td>
                    <span
                      className={`result-pill ${
                        row.passRate >= 80 ? "passed" : "failed"
                      }`}
                    >
                      <i />
                      {row.passRate >= 80 ? "Passing" : "Needs attention"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel view-panel" style={{ marginTop: 14 }}>
        <div className="panel-heading">
          <div>
            <h2>Case audit ledger</h2>
            <p>
              Per-case PII inspection, score breakdown, and reviewer sign-off
              record for {latestRun?.id ?? "latest run"}.
            </p>
          </div>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>CASE ID</th>
                <th>SUITE</th>
                <th>LANGUAGE</th>
                <th>SAFETY</th>
                <th>REVIEW STATUS</th>
                <th>REVIEWER</th>
                <th style={{ textAlign: "right" }}>SCORE</th>
              </tr>
            </thead>
            <tbody>
              {results.map((item) => (
                <tr key={item.id}>
                  <td>
                    <span className="case-id">{item.id}</span>
                  </td>
                  <td>{item.suite}</td>
                  <td>{item.display_language}</td>
                  <td>
                    {item.checks.safety.passed ? "Clean" : "PII Redacted"}
                  </td>
                  <td style={{ textTransform: "capitalize" }}>
                    {item.review_status}
                  </td>
                  <td>{item.reviewed_by || "—"}</td>
                  <td style={{ textAlign: "right" }}>
                    <span
                      className={`score-number tabular-nums ${
                        !item.passed || (item.score ?? 0) < 70 ? "low" : ""
                      }`}
                    >
                      {item.score ?? "—"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

/* ==================== SETTINGS, TEAM USERS & API KEYS VIEW ==================== */
export function SettingsView({
  state,
  onRefresh,
  onNotify,
  apiFetch = fetch,
  currentUser,
  onOpenAuthScreen,
  onLogout,
}: {
  state: WorkspaceState;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
  apiFetch?: FetchFn;
  currentUser?: PublicUserRecord | null;
  onOpenAuthScreen?: (tab: "login" | "register" | "claim") => void;
  onLogout?: () => void;
}) {
  const [keyName, setKeyName] = useState("");
  const [scope, setScope] = useState<"evaluations:write" | "admin">(
    "evaluations:write"
  );
  const [newPlainSecret, setNewPlainSecret] = useState("");
  const [creating, setCreating] = useState(false);

  // Add test user state
  const [userName, setUserName] = useState("");
  const [userEmail, setUserEmail] = useState("");
  const [userRole, setUserRole] = useState<UserRole>("reviewer");
  const [userOrg, setUserOrg] = useState(state.organization.name);
  const [userPassword, setUserPassword] = useState("");
  const [addingUser, setAddingUser] = useState(false);

  // Live auth probe state
  const [probeSummary, setProbeSummary] = useState<{
    identity: string;
    scope: string;
    canWriteEvals: string;
    canAdmin: string;
  } | null>(null);

  async function createApiKey() {
    if (!keyName.trim()) return;
    setCreating(true);
    try {
      const res = await apiFetch("/api/v1/api-keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: keyName, scope }),
      });
      if (res.ok) {
        const data = (await res.json()) as { plain_secret: string };
        setNewPlainSecret(data.plain_secret);
        setKeyName("");
        await onRefresh();
        onNotify("API key created. Copy the secret below now.");
      } else {
        const err = (await res.json().catch(() => ({}))) as { detail?: string };
        onNotify(err.detail ?? `Unable to create API key (HTTP ${res.status}).`);
      }
    } finally {
      setCreating(false);
    }
  }

  async function revokeKey(id: string) {
    const res = await apiFetch(`/api/v1/api-keys?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      await onRefresh();
      onNotify("API key revoked.");
    } else {
      const err = (await res.json().catch(() => ({}))) as { detail?: string };
      onNotify(err.detail ?? `Unable to revoke API key (HTTP ${res.status}).`);
    }
  }

  async function addTestUser(e: React.FormEvent) {
    e.preventDefault();
    if (!userName.trim() || !userEmail.trim() || userPassword.length < 8) {
      onNotify("Provide full name, email, and a password (min 8 chars).");
      return;
    }
    setAddingUser(true);
    try {
      const res = await apiFetch("/api/v1/auth/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: userName,
          email: userEmail,
          role: userRole,
          organization: userOrg,
          password: userPassword,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        user?: PublicUserRecord;
        detail?: string;
      };
      if (res.ok && data.user) {
        setUserName("");
        setUserEmail("");
        setUserPassword("");
        await onRefresh();
        onNotify(
          `Test user ${data.user.name} (${data.user.role}) created and ready to log in.`
        );
      } else {
        onNotify(data.detail ?? `Unable to add test user (HTTP ${res.status}).`);
      }
    } finally {
      setAddingUser(false);
    }
  }

  async function toggleUserActive(u: PublicUserRecord) {
    const res = await apiFetch("/api/v1/auth/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: u.id, active: !u.active }),
    });
    const data = (await res.json().catch(() => ({}))) as { detail?: string };
    if (res.ok) {
      await onRefresh();
      onNotify(`${u.name} ${u.active ? "deactivated" : "reactivated"}.`);
    } else {
      onNotify(data.detail ?? `Unable to update user (HTTP ${res.status}).`);
    }
  }

  async function removeTestUser(id: string) {
    const res = await apiFetch(
      `/api/v1/auth/users?id=${encodeURIComponent(id)}`,
      { method: "DELETE" }
    );
    const data = (await res.json().catch(() => ({}))) as { detail?: string };
    if (res.ok) {
      await onRefresh();
      onNotify("Test user removed.");
    } else {
      onNotify(data.detail ?? `Unable to delete user (HTTP ${res.status}).`);
    }
  }

  async function runAuthDiagnostic() {
    const meRes = await apiFetch("/api/v1/auth/me");
    const meData = (await meRes.json().catch(() => ({}))) as {
      user?: PublicUserRecord;
      scope?: string;
      preview_mode?: boolean;
    };
    const keyRes = await apiFetch("/api/v1/api-keys");
    const evalRes = await apiFetch("/api/v1/evaluations/quick", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ input: "hello", response: "hello there" }),
    });

    setProbeSummary({
      identity: meData.user
        ? `${meData.user.name} (${meData.user.role})${
            meData.preview_mode ? " · Same-Origin Preview" : " · Bearer Session"
          }`
        : "Unauthenticated",
      scope: meData.scope ?? `HTTP ${meRes.status}`,
      canWriteEvals: evalRes.ok ? "Allowed (200)" : `Denied (${evalRes.status})`,
      canAdmin: keyRes.ok ? "Allowed (200)" : `Denied (${keyRes.status})`,
    });
    onNotify("Live authentication & RBAC check completed.");
  }

  function copyText(val: string, label: string) {
    navigator.clipboard?.writeText(val);
    onNotify(`${label} copied to clipboard.`);
  }

  const curlSnippet = `curl -X POST http://localhost:3000/api/v1/evaluations/quick \\
  -H "Content-Type: application/json" \\
  -d '{"input":"amar parcel koi?","response":"Sorry, apnar order ID dile tracking check korbo.","expected_answer":"Order ID dile tracking check korbo."}'`;

  return (
    <div className="settings-layout">
      <section className="panel view-panel">
        <div className="panel-heading">
          <div>
            <h2>Team &amp; Authentication Test Accounts</h2>
            <p>
              Add test users across roles, switch accounts, create new
              accounts, or verify live RBAC permissions.
            </p>
          </div>
          <div className="heading-actions">
            <button
              className="button button-secondary"
              onClick={runAuthDiagnostic}
            >
              <ShieldCheck size={14} /> Test Auth &amp; RBAC
            </button>
            {onOpenAuthScreen ? (
              <button
                className="button button-secondary"
                onClick={() => onOpenAuthScreen("register")}
              >
                <UserPlus size={14} /> Create account
              </button>
            ) : null}
            {onLogout ? (
              <button className="button button-primary" onClick={onLogout}>
                <LogOut size={14} /> Log out &amp; switch user
              </button>
            ) : null}
          </div>
        </div>

        {currentUser ? (
          <div className="auth-status-strip">
            <div>
              <Users size={15} />
              <span>
                Active session: <b>{currentUser.name}</b> ({currentUser.email}) ·{" "}
                <span
                  className={`role-badge role-${currentUser.role.replace(":", "-")}`}
                >
                  {currentUser.role}
                </span>
              </span>
            </div>
            {probeSummary ? (
              <div className="auth-probe-pills">
                <span>Scope: <code>{probeSummary.scope}</code></span>
                <span>Evals: <b>{probeSummary.canWriteEvals}</b></span>
                <span>Admin: <b>{probeSummary.canAdmin}</b></span>
              </div>
            ) : null}
          </div>
        ) : null}

        <form className="user-create-grid" onSubmit={addTestUser}>
          <input
            className="modal-input"
            placeholder="Full name (e.g. Tariq Hasan)"
            value={userName}
            onChange={(e) => setUserName(e.target.value)}
            required
          />
          <input
            className="modal-input"
            type="email"
            placeholder="Email (e.g. tariq@northstar.example)"
            value={userEmail}
            onChange={(e) => setUserEmail(e.target.value)}
            required
          />
          <input
            className="modal-input"
            placeholder="Organization"
            value={userOrg}
            onChange={(e) => setUserOrg(e.target.value)}
            required
          />
          <select
            className="modal-input"
            value={userRole}
            onChange={(e) => setUserRole(e.target.value as UserRole)}
          >
            <option value="reviewer">reviewer</option>
            <option value="evaluations:write">evaluations:write</option>
            <option value="viewer">viewer (read-only)</option>
            <option value="admin">admin</option>
          </select>
          <input
            className="modal-input"
            type="password"
            minLength={8}
            placeholder="Password (min 8 chars)"
            value={userPassword}
            onChange={(e) => setUserPassword(e.target.value)}
            required
          />
          <button
            type="submit"
            className="button button-primary"
            disabled={addingUser}
          >
            <UserPlus size={14} /> {addingUser ? "Adding…" : "Add test user"}
          </button>
        </form>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>USER</th>
                <th>EMAIL</th>
                <th>ORGANIZATION</th>
                <th>ROLE</th>
                <th>PASSWORD</th>
                <th>STATUS</th>
                <th>ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {(state.users ?? []).map((u) => (
                <tr key={u.id}>
                  <td>
                    <b>{u.name}</b>
                  </td>
                  <td>
                    <code>{u.email}</code>
                  </td>
                  <td>{u.organization}</td>
                  <td>
                    <span className={`role-badge role-${u.role.replace(":", "-")}`}>
                      {u.role}
                    </span>
                  </td>
                  <td>
                    {u.password_set ? (
                      <span className="result-pill passed">
                        <UserCheck size={11} /> Set
                      </span>
                    ) : (
                      <span className="result-pill failed">Unclaimed</span>
                    )}
                  </td>
                  <td>{u.active ? "Active" : "Disabled"}</td>
                  <td>
                    <div style={{ display: "flex", gap: 6 }}>
                      <button
                        className="button button-secondary"
                        onClick={() => toggleUserActive(u)}
                      >
                        {u.active ? "Disable" : "Enable"}
                      </button>
                      <button
                        className="button button-secondary"
                        onClick={() => removeTestUser(u.id)}
                        aria-label={`Remove ${u.name}`}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel view-panel" style={{ marginTop: 14 }}>
        <div className="panel-heading">
          <div>
            <h2>Workspace API keys</h2>
            <p>
              Issue bearer tokens for the Python SDK, CLI, and GitHub Action
              release gates.
            </p>
          </div>
        </div>

        <div className="key-create-bar">
          <input
            className="modal-input"
            placeholder="Key label (e.g. Production CI Runner)"
            value={keyName}
            onChange={(e) => setKeyName(e.target.value)}
          />
          <select
            className="modal-input"
            value={scope}
            onChange={(e) =>
              setScope(e.target.value as "evaluations:write" | "admin")
            }
          >
            <option value="evaluations:write">evaluations:write</option>
            <option value="admin">admin</option>
          </select>
          <button
            className="button button-primary"
            disabled={creating || !keyName.trim()}
            onClick={createApiKey}
          >
            <KeyRound size={14} /> Generate key
          </button>
        </div>

        {newPlainSecret ? (
          <div className="secret-reveal-banner">
            <div>
              <strong>Save your new API key</strong>
              <code>{newPlainSecret}</code>
            </div>
            <button
              className="button button-secondary"
              onClick={() => copyText(newPlainSecret, "API key")}
            >
              <Copy size={13} /> Copy
            </button>
          </div>
        ) : null}

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>NAME</th>
                <th>KEY</th>
                <th>SCOPE</th>
                <th>CREATED</th>
                <th>ACTION</th>
              </tr>
            </thead>
            <tbody>
              {state.api_keys.map((k) => (
                <tr key={k.id}>
                  <td>
                    <b>{k.name}</b>
                  </td>
                  <td>
                    <code>{k.masked}</code>
                  </td>
                  <td>{k.scope}</td>
                  <td className="tabular-nums">
                    {new Date(k.created_at).toLocaleDateString()}
                  </td>
                  <td>
                    <button
                      className="button button-secondary"
                      onClick={() => revokeKey(k.id)}
                    >
                      <Trash2 size={13} /> Revoke
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel view-panel" style={{ marginTop: 14 }}>
        <div className="panel-heading">
          <div>
            <h2>Quick integration snippet</h2>
            <p>Test the live Next.js evaluation API directly from your shell.</p>
          </div>
          <button
            className="button button-secondary"
            onClick={() => copyText(curlSnippet, "cURL command")}
          >
            <Copy size={13} /> Copy cURL
          </button>
        </div>
        <pre className="code-snippet">{curlSnippet}</pre>
        <div className="sdk-meta-strip">
          <span>
            <Layers size={13} /> Python SDK: <code>sdk/python/src/verbiscope</code>
          </span>
          <span>
            <BookOpen size={13} /> CLI: <code>cli/main.py</code>
          </span>
          <span>
            <Check size={13} /> Action: <code>integrations/github-action/action.yml</code>
          </span>
          <ArrowRight size={13} style={{ marginLeft: "auto", color: "#6255d9" }} />
        </div>
      </section>
    </div>
  );
}
