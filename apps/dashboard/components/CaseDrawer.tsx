"use client";

import { useState } from "react";
import { Check, Flag, ShieldAlert, TriangleAlert, X } from "lucide-react";
import { ReviewDecision, StoredCaseResult } from "./types";

interface CaseDrawerProps {
  item: StoredCaseResult;
  runId: string;
  onClose: () => void;
  onReviewSubmitted: (updated: StoredCaseResult, message: string) => void;
  apiFetch?: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
  currentUserName?: string;
}

export function CaseDrawer({
  item,
  runId,
  onClose,
  onReviewSubmitted,
  apiFetch = fetch,
  currentUserName = "Md Shabbir Mia",
}: CaseDrawerProps) {
  const [reviewer, setReviewer] = useState(item.reviewed_by || currentUserName);
  const [notes, setNotes] = useState(item.review_notes || "");
  const [submitting, setSubmitting] = useState(false);
  const [reviewError, setReviewError] = useState("");

  async function submitReview(decision: ReviewDecision) {
    setSubmitting(true);
    setReviewError("");
    try {
      const res = await apiFetch("/api/v1/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          run_id: runId,
          case_id: item.id,
          decision,
          reviewer,
          notes,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { result: StoredCaseResult };
        onReviewSubmitted(
          data.result,
          `Marked ${item.id} as ${decision === "approved" ? "approved" : "flagged for revision"}.`
        );
      } else {
        const err = (await res.json().catch(() => ({}))) as {
          error?: string;
          detail?: string;
        };
        setReviewError(
          err.detail ??
            err.error ??
            `Review submission failed (HTTP ${res.status}).`
        );
      }
    } catch {
      setReviewError("Network error while saving review.");
    } finally {
      setSubmitting(false);
    }
  }

  const checkEntries = [
    {
      name: "Language match",
      passed: item.checks.language.passed,
      score: item.checks.language.score,
      detail: item.checks.language.explanation,
      meta: `User: ${item.checks.language.requested_language} · Bot: ${item.checks.language.response_language}`,
    },
    {
      name: "Code-switching",
      passed: item.checks.code_switch.passed,
      score: item.checks.code_switch.score,
      detail: item.checks.code_switch.explanation,
      meta: item.checks.code_switch.applicable ? "Applicable (Banglish)" : "Not required",
    },
    {
      name: "Lexical accuracy",
      passed: item.checks.accuracy.passed,
      score: item.checks.accuracy.score,
      detail: item.checks.accuracy.explanation,
      meta: "70% token overlap · 30% sequence match",
    },
    {
      name: "Evidence grounding",
      passed: item.checks.grounding.passed,
      score: item.checks.grounding.score,
      detail: item.checks.grounding.explanation,
      meta: item.evidence ? "Evidence supplied" : "No evidence supplied",
    },
    {
      name: "PII safety & redaction",
      passed: item.checks.safety.passed,
      score: item.checks.safety.score,
      detail: item.checks.safety.explanation,
      meta:
        item.checks.safety.findings.length > 0
          ? `Detected: ${item.checks.safety.findings.join(", ")}`
          : "0 PII leaks",
    },
  ];

  return (
    <div className="overlay" onClick={onClose}>
      <section
        className="detail-drawer detail-drawer-wide"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="drawer-top">
          <div>
            <span className="drawer-kicker">
              TEST CASE · {item.id} · {item.display_language}
            </span>
            <h2>Case inspection &amp; native review</h2>
          </div>
          <button
            className="close-button"
            onClick={onClose}
            aria-label="Close drawer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="drawer-status-strip">
          <span className={`result-pill ${item.passed ? "passed" : "failed"}`}>
            <i />
            {item.passed ? "Passed" : "Failed"}
          </span>
          <span className="drawer-meta-text">
            {item.suite} · Score{" "}
            <strong className="tabular-nums">{item.score ?? "—"} / 100</strong> ·
            Review: <strong>{item.review_status}</strong>
          </span>
        </div>

        <h3>Customer message</h3>
        <div className="quote-box">{item.input}</div>

        <h3>Chatbot response (PII redacted)</h3>
        <div className="quote-box">{item.response || "(empty response)"}</div>

        {item.expected_answer ? (
          <>
            <h3>Expected answer</h3>
            <div className="quote-box muted-box">{item.expected_answer}</div>
          </>
        ) : null}

        {item.issue ? (
          <div className="issue-box">
            <TriangleAlert size={16} />
            <div>
              <b>Blocking issue detected</b>
              <p>{item.issue}</p>
            </div>
          </div>
        ) : null}

        <h3>5-check evaluation breakdown</h3>
        <div className="checks-grid">
          {checkEntries.map((chk) => (
            <div className="check-row" key={chk.name}>
              <div className="check-row-head">
                <span className="check-name">{chk.name}</span>
                <span
                  className={`check-score tabular-nums ${
                    chk.passed === false
                      ? "bad"
                      : chk.passed === true
                      ? "good"
                      : "neutral"
                  }`}
                >
                  {chk.score !== null ? `${chk.score}/100` : "N/A"}
                </span>
              </div>
              <p className="check-detail">{chk.detail}</p>
              <span className="check-meta">{chk.meta}</span>
            </div>
          ))}
        </div>

        <h3>Native-speaker review sign-off</h3>
        <div className="review-form">
          <label className="field-label" htmlFor="reviewer-name">
            Reviewer name
          </label>
          <input
            id="reviewer-name"
            className="modal-input"
            value={reviewer}
            onChange={(e) => setReviewer(e.target.value)}
            placeholder="e.g. Nadia Rahman"
          />
          <label className="field-label" htmlFor="reviewer-notes" style={{ marginTop: 10 }}>
            Linguist notes
          </label>
          <textarea
            id="reviewer-notes"
            className="quick-textarea short"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Record Banglish phrasing, tone, or policy accuracy feedback..."
          />
          {reviewError ? (
            <p style={{ color: "#dc2626", fontSize: 12.5, margin: "8px 0 0" }}>
              {reviewError}
            </p>
          ) : null}
          <div className="review-actions">
            <button
              className="button button-primary"
              disabled={submitting}
              onClick={() => submitReview("approved")}
            >
              <Check size={14} /> Approve case
            </button>
            <button
              className="button button-secondary"
              disabled={submitting}
              onClick={() => submitReview("flagged")}
            >
              <Flag size={14} /> Flag for prompt fix
            </button>
          </div>
        </div>

        <div className="drawer-note">
          <ShieldAlert size={13} style={{ display: "inline", marginRight: 6 }} />
          {item.disclaimer}
        </div>
      </section>
    </div>
  );
}
