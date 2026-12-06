"use client";

import { useEffect, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Globe2,
  KeyRound,
  LogIn,
  ShieldCheck,
  UserCheck,
  UserPlus,
  Users,
} from "lucide-react";
import { PublicUserRecord, UserRole } from "./types";

export interface AuthScreenProps {
  initialTab?: "login" | "register" | "claim";
  initialUsers?: PublicUserRecord[];
  noticeMessage?: string;
  onAuthenticated: (payload: {
    user: PublicUserRecord;
    token: string;
    message: string;
  }) => void;
  onCancelToWorkspace?: () => void;
}

const ROLE_LABELS: Record<UserRole, string> = {
  admin: "Admin (Full RBAC)",
  reviewer: "Native Linguist (Reviewer)",
  "evaluations:write": "QA Engineer (Evals)",
  viewer: "Client Viewer (Read-only)",
};

export function AuthScreen({
  initialTab = "login",
  initialUsers = [],
  noticeMessage = "",
  onAuthenticated,
  onCancelToWorkspace,
}: AuthScreenProps) {
  const [tab, setTab] = useState<"login" | "register" | "claim">(initialTab);
  const [users, setUsers] = useState<PublicUserRecord[]>(initialUsers);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Login & claim state
  const [email, setEmail] = useState(initialUsers[0]?.email ?? "shabbirmia520@gmail.com");
  const [password, setPassword] = useState("");

  // Register state
  const [regName, setRegName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regOrg, setRegOrg] = useState("Northstar AI");
  const [regRole, setRegRole] = useState<UserRole>("reviewer");
  const [regPassword, setRegPassword] = useState("");
  const [regConfirm, setRegConfirm] = useState("");

  useEffect(() => {
    if (users.length > 0) return;
    fetch("/api/v1/auth/me", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { users?: PublicUserRecord[] } | null) => {
        if (data?.users && data.users.length > 0) {
          setUsers(data.users);
        }
      })
      .catch(() => {
        // Ignore directory fetch error if strict auth mode is enabled
      });
  }, [users.length]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/v1/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        user?: PublicUserRecord;
        token?: string;
        detail?: string;
        needs_claim?: boolean;
      };
      if (res.ok && data.user && data.token) {
        onAuthenticated({
          user: data.user,
          token: data.token,
          message: `Signed in as ${data.user.name} (${data.user.role}).`,
        });
        return;
      }
      if (data.needs_claim) {
        setTab("claim");
      }
      setError(data.detail ?? `Sign-in failed (HTTP ${res.status}).`);
    } catch {
      setError("Network error contacting authentication service.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleClaim(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (password.length < 8) {
      setError("Please choose a password with at least 8 characters.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/v1/auth/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        user?: PublicUserRecord;
        token?: string;
        detail?: string;
      };
      if (res.ok && data.user && data.token) {
        onAuthenticated({
          user: data.user,
          token: data.token,
          message: `Password claimed & signed in as ${data.user.name} (${data.user.role}).`,
        });
        return;
      }
      setError(data.detail ?? `Claim failed (HTTP ${res.status}).`);
    } catch {
      setError("Network error while setting account password.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (regPassword.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (regPassword !== regConfirm) {
      setError("Passwords do not match.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/v1/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: regName,
          email: regEmail,
          organization: regOrg,
          role: regRole,
          password: regPassword,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        user?: PublicUserRecord;
        token?: string;
        detail?: string;
      };
      if (res.ok && data.user && data.token) {
        onAuthenticated({
          user: data.user,
          token: data.token,
          message: `Account created and signed in as ${data.user.name} (${data.user.role}).`,
        });
        return;
      }
      setError(data.detail ?? `Registration failed (HTTP ${res.status}).`);
    } catch {
      setError("Network error while creating account.");
    } finally {
      setSubmitting(false);
    }
  }

  function selectTestUser(u: PublicUserRecord) {
    setEmail(u.email);
    setPassword("");
    setError("");
    setTab(u.password_set ? "login" : "claim");
  }

  return (
    <main className="auth-shell">
      <div className="auth-layout">
        <section className="auth-card">
          <div className="auth-brand-row">
            <div className="brand">
              <span className="brand-mark">
                <Globe2 size={18} />
              </span>
              <span className="brand-name">
                Verbi<span>Scope</span>
              </span>
            </div>
            {onCancelToWorkspace ? (
              <button
                type="button"
                className="text-button"
                onClick={onCancelToWorkspace}
              >
                Back to workspace
              </button>
            ) : null}
          </div>

          <div className="auth-head">
            <span className="eyebrow">Authentication &amp; Access Control</span>
            <h1>
              {tab === "login"
                ? "Sign in to VerbiScope"
                : tab === "claim"
                ? "Set password for test account"
                : "Create your account"}
            </h1>
            <p className="subtitle">
              Test multi-role RBAC sessions across Bengali, English, Hindi, Urdu,
              and Banglish evaluation workflows.
            </p>
          </div>

          {noticeMessage ? (
            <div className="toast" style={{ marginBottom: 14 }}>
              <CheckCircle2 size={15} />
              <span>{noticeMessage}</span>
            </div>
          ) : null}

          <div className="segmented-tabs auth-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={tab === "login"}
              className={tab === "login" ? "active" : ""}
              onClick={() => {
                setTab("login");
                setError("");
              }}
            >
              <LogIn size={13} style={{ marginRight: 5, verticalAlign: "-2px" }} />
              Sign in
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "claim"}
              className={tab === "claim" ? "active" : ""}
              onClick={() => {
                setTab("claim");
                setError("");
              }}
            >
              <KeyRound size={13} style={{ marginRight: 5, verticalAlign: "-2px" }} />
              Claim test user
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "register"}
              className={tab === "register" ? "active" : ""}
              onClick={() => {
                setTab("register");
                setError("");
              }}
            >
              <UserPlus size={13} style={{ marginRight: 5, verticalAlign: "-2px" }} />
              Create account
            </button>
          </div>

          {error ? <div className="auth-error-banner">{error}</div> : null}

          {tab === "login" || tab === "claim" ? (
            <form
              onSubmit={tab === "login" ? handleLogin : handleClaim}
              className="auth-form"
            >
              <label className="field-label" htmlFor="auth-email">
                Email address
              </label>
              <input
                id="auth-email"
                type="email"
                required
                className="modal-input"
                placeholder="name@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />

              <label
                className="field-label"
                htmlFor="auth-password"
                style={{ marginTop: 12 }}
              >
                {tab === "claim"
                  ? "Choose initial password (min 8 chars)"
                  : "Password"}
              </label>
              <input
                id="auth-password"
                type="password"
                required
                minLength={tab === "claim" ? 8 : 1}
                className="modal-input"
                placeholder={
                  tab === "claim"
                    ? "Enter a new password to activate test account"
                    : "Enter your password"
                }
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />

              <button
                type="submit"
                className="button button-primary modal-submit"
                disabled={submitting}
              >
                {submitting
                  ? "Verifying…"
                  : tab === "claim"
                  ? "Set password & sign in"
                  : "Sign in"}
                <ArrowRight size={15} />
              </button>
            </form>
          ) : (
            <form onSubmit={handleRegister} className="auth-form">
              <div className="modal-row-2" style={{ marginTop: 0 }}>
                <div>
                  <label className="field-label" htmlFor="reg-name">
                    Full name
                  </label>
                  <input
                    id="reg-name"
                    required
                    className="modal-input"
                    placeholder="e.g. Ayesha Siddiqua"
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                  />
                </div>
                <div>
                  <label className="field-label" htmlFor="reg-org">
                    Organization / Workspace
                  </label>
                  <input
                    id="reg-org"
                    required
                    className="modal-input"
                    placeholder="e.g. Dhaka Commerce"
                    value={regOrg}
                    onChange={(e) => setRegOrg(e.target.value)}
                  />
                </div>
              </div>

              <div className="modal-row-2">
                <div>
                  <label className="field-label" htmlFor="reg-email">
                    Work email
                  </label>
                  <input
                    id="reg-email"
                    type="email"
                    required
                    className="modal-input"
                    placeholder="you@organization.com"
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                  />
                </div>
                <div>
                  <label className="field-label" htmlFor="reg-role">
                    Role / Scope
                  </label>
                  <select
                    id="reg-role"
                    className="modal-input"
                    value={regRole}
                    onChange={(e) => setRegRole(e.target.value as UserRole)}
                  >
                    <option value="reviewer">Native Linguist (reviewer)</option>
                    <option value="evaluations:write">
                      QA Engineer (evaluations:write)
                    </option>
                    <option value="viewer">Client Viewer (read-only)</option>
                    <option value="admin">
                      Workspace Admin (new workspace only)
                    </option>
                  </select>
                </div>
              </div>

              <div className="modal-row-2">
                <div>
                  <label className="field-label" htmlFor="reg-pw">
                    Password (min 8 chars)
                  </label>
                  <input
                    id="reg-pw"
                    type="password"
                    required
                    minLength={8}
                    className="modal-input"
                    placeholder="Create password"
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                  />
                </div>
                <div>
                  <label className="field-label" htmlFor="reg-pw2">
                    Confirm password
                  </label>
                  <input
                    id="reg-pw2"
                    type="password"
                    required
                    minLength={8}
                    className="modal-input"
                    placeholder="Repeat password"
                    value={regConfirm}
                    onChange={(e) => setRegConfirm(e.target.value)}
                  />
                </div>
              </div>

              <button
                type="submit"
                className="button button-primary modal-submit"
                disabled={submitting}
              >
                {submitting ? "Creating account…" : "Create account & sign in"}
                <ArrowRight size={15} />
              </button>
            </form>
          )}
        </section>

        <aside className="auth-directory-card">
          <div className="auth-directory-head">
            <span className="project-icon">
              <Users size={18} />
            </span>
            <div>
              <h2>Test user accounts</h2>
              <p>
                Click any test user to pre-fill their email and claim or test
                role-based permissions.
              </p>
            </div>
          </div>

          <div className="test-users-list">
            {users.map((u) => (
              <button
                key={u.id}
                type="button"
                className={`test-user-item ${
                  email.toLowerCase() === u.email.toLowerCase() ? "selected" : ""
                }`}
                onClick={() => selectTestUser(u)}
              >
                <div className="test-user-top">
                  <strong>{u.name}</strong>
                  <span className={`role-badge role-${u.role.replace(":", "-")}`}>
                    {u.role}
                  </span>
                </div>
                <div className="test-user-meta">
                  <span>{u.email}</span>
                  <span>
                    {u.password_set ? (
                      <>
                        <UserCheck size={12} /> Password set
                      </>
                    ) : (
                      <>
                        <KeyRound size={12} /> Click to set password
                      </>
                    )}
                  </span>
                </div>
                <small>{ROLE_LABELS[u.role]}</small>
              </button>
            ))}
          </div>

          <div className="auth-security-note">
            <ShieldCheck size={15} />
            <span>
              Passwords are salted and hashed server-side with{" "}
              <code>scrypt</code>. Sessions use in-memory Bearer tokens cleared
              immediately on sign-out.
            </span>
          </div>
        </aside>
      </div>
    </main>
  );
}
