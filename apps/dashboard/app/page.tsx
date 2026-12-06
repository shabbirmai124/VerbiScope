"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  Bell,
  BookOpen,
  Boxes,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Command,
  Download,
  FileText,
  FlaskConical,
  GitCompare,
  Globe2,
  KeyRound,
  LayoutDashboard,
  LogIn,
  LogOut,
  MoreHorizontal,
  Plus,
  Search,
  Settings2,
  ShieldCheck,
  Sparkles,
  TriangleAlert,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { AuthScreen } from "@/components/AuthScreen";
import { CaseDrawer } from "@/components/CaseDrawer";
import {
  AddCaseModal,
  ApiConnectModal,
  CreateProjectModal,
  CreateSuiteModal,
  QuickEvalModal,
} from "@/components/Modals";
import {
  CompareView,
  EvaluationsView,
  ProjectsView,
  ReportsView,
  SettingsView,
  TestSuitesView,
} from "@/components/WorkspaceViews";
import {
  NavTab,
  PublicUserRecord,
  StoredCaseResult,
  WorkspaceState,
} from "@/components/types";

const sideLinks: Array<{
  title: string;
  items: Array<{ label: NavTab; icon: typeof LayoutDashboard }>;
}> = [
  {
    title: "Workspace",
    items: [
      { label: "Overview", icon: LayoutDashboard },
      { label: "Projects", icon: Boxes },
      { label: "Test suites", icon: BookOpen },
      { label: "Evaluations", icon: FlaskConical },
      { label: "Compare", icon: GitCompare },
      { label: "Reports", icon: FileText },
    ],
  },
  {
    title: "Preferences",
    items: [{ label: "Settings", icon: Settings2 }],
  },
];

function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.max(1, Math.floor(diffMs / 60_000));
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return days === 1 ? "Yesterday" : `${days}d ago`;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "VS";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function Home() {
  const [active, setActive] = useState<NavTab>("Overview");
  const [workspace, setWorkspace] = useState<WorkspaceState | null>(null);
  const [loading, setLoading] = useState(true);
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [authUser, setAuthUser] = useState<PublicUserRecord | null>(null);
  const [authScreenMode, setAuthScreenMode] = useState<
    "login" | "register" | "claim" | null
  >(null);
  const [loggedOutNotice, setLoggedOutNotice] = useState("");
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);

  const [period, setPeriod] = useState("Last 7 days");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"All" | "Passed" | "Failed">("All");
  const [langFilter, setLangFilter] = useState<
    "All languages" | "Banglish" | "বাংলা" | "हिन्दी" | "اردو" | "English"
  >("All languages");
  const [page, setPage] = useState(1);
  const [selectedCase, setSelectedCase] = useState<{
    item: StoredCaseResult;
    runId: string;
  } | null>(null);
  const [running, setRunning] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [notice, setNotice] = useState("");
  const [modal, setModal] = useState<
    "project" | "suite" | "api" | "quick" | "add-case" | null
  >(null);
  const [addCaseSuiteId, setAddCaseSuiteId] = useState<string | undefined>(
    undefined
  );
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const apiFetch = useCallback(
    (input: RequestInfo | URL, init?: RequestInit) => {
      const headers = new Headers(init?.headers);
      if (sessionToken) {
        headers.set("Authorization", `Bearer ${sessionToken}`);
      }
      return fetch(input, { ...init, headers });
    },
    [sessionToken]
  );

  const showNotice = useCallback((msg: string) => {
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((prev) => (prev === msg ? "" : prev));
    }, 4500);
  }, []);

  const loadWorkspace = useCallback(
    async (overrideToken?: string | null) => {
      setLoadError("");
      const tokenToUse =
        overrideToken !== undefined ? overrideToken : sessionToken;
      const headers: Record<string, string> = tokenToUse
        ? { Authorization: `Bearer ${tokenToUse}` }
        : {};
      try {
        const [wsRes, meRes] = await Promise.all([
          fetch("/api/v1/workspace", { cache: "no-store", headers }),
          fetch("/api/v1/auth/me", { cache: "no-store", headers }),
        ]);

        if (meRes.ok) {
          const meData = (await meRes.json()) as {
            user?: PublicUserRecord | null;
          };
          if (meData.user) setAuthUser(meData.user);
        }

        if (wsRes.ok) {
          const data = (await wsRes.json()) as WorkspaceState;
          setWorkspace(data);
        } else if (wsRes.status === 401) {
          setAuthScreenMode("login");
        } else {
          setLoadError(`Workspace API returned HTTP ${wsRes.status}.`);
        }
      } catch {
        setLoadError("Unable to reach the VerbiScope workspace API.");
      } finally {
        setLoading(false);
      }
    },
    [sessionToken]
  );

  const handleLogout = useCallback(async () => {
    setAccountMenuOpen(false);
    try {
      await apiFetch("/api/v1/auth/logout", { method: "POST" });
    } catch {
      // Ignore network errors while clearing local session state
    }
    setSessionToken(null);
    setAuthUser(null);
    setLoggedOutNotice("You have logged out cleanly. Sign in or create a new account below.");
    setAuthScreenMode("login");
  }, [apiFetch]);

  useEffect(() => {
    if (authScreenMode === null) {
      void loadWorkspace();
    }
  }, [loadWorkspace, authScreenMode]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (active !== "Overview") setActive("Overview");
        window.setTimeout(() => searchInputRef.current?.focus(), 40);
      } else if (e.key === "Escape") {
        if (modal) setModal(null);
        else if (selectedCase) setSelectedCase(null);
        else if (accountMenuOpen) setAccountMenuOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [active, modal, selectedCase, accountMenuOpen]);

  const activeProject = useMemo(() => {
    if (!workspace) return null;
    return (
      workspace.projects.find((p) => p.id === workspace.active_project_id) ??
      workspace.projects[0] ??
      null
    );
  }, [workspace]);

  const periodRuns = useMemo(() => {
    if (!workspace) return [];
    if (period === "All time") return workspace.runs;
    const cutoffDays = period === "Last 7 days" ? 7 : 30;
    const cutoffMs = Date.now() - cutoffDays * 24 * 60 * 60 * 1000;
    const filtered = workspace.runs.filter(
      (r) => new Date(r.created_at).getTime() >= cutoffMs
    );
    return filtered.length > 0 ? filtered : workspace.runs;
  }, [workspace, period]);

  const latestRun = useMemo(() => {
    if (!workspace) return null;
    const forProj = periodRuns.filter(
      (r) => !activeProject || r.project_id === activeProject.id
    );
    return forProj[0] ?? periodRuns[0] ?? workspace.runs[0] ?? null;
  }, [workspace, periodRuns, activeProject]);

  const cases = useMemo(() => latestRun?.results ?? [], [latestRun]);

  const filteredCases = useMemo(() => {
    const q = query.trim().toLowerCase();
    return cases.filter((c) => {
      const matchesQuery =
        !q ||
        `${c.id} ${c.input} ${c.suite} ${c.display_language} ${
          c.passed ? "passed" : "failed"
        }`
          .toLowerCase()
          .includes(q);
      const matchesStatus =
        filter === "All" || (filter === "Passed" ? c.passed : !c.passed);
      const matchesLang =
        langFilter === "All languages" || c.display_language === langFilter;
      return matchesQuery && matchesStatus && matchesLang;
    });
  }, [cases, query, filter, langFilter]);

  const pageSize = 6;
  const totalPages = Math.max(1, Math.ceil(filteredCases.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedCases = filteredCases.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  );

  const passedCount = cases.filter((c) => c.passed).length;
  const passPct =
    cases.length > 0 ? Math.round((passedCount / cases.length) * 100) : 0;
  const avgScore = latestRun?.average_score ?? 0;
  const runCount = periodRuns.length;
  const languageCount = new Set(cases.map((c) => c.display_language)).size || 5;

  const languageBreakdown = useMemo(() => {
    const specs = [
      { name: "English", tag: "EN", color: "blue" },
      { name: "বাংলা", tag: "BN", color: "green" },
      { name: "हिन्दी", tag: "HI", color: "rose" },
      { name: "اردو", tag: "UR", color: "teal" },
      { name: "Banglish", tag: "BN+EN", color: "orange" },
    ] as const;

    return specs.map((spec) => {
      const subset = cases.filter((c) => c.display_language === spec.name);
      const passed = subset.filter((c) => c.passed).length;
      const pct =
        subset.length > 0 ? Math.round((passed / subset.length) * 100) : 0;
      return {
        ...spec,
        pass: pct,
        passed,
        total: subset.length,
      };
    });
  }, [cases]);

  async function runSuiteEvaluation(suiteId?: string, projectId?: string) {
    if (!workspace) return;
    setRunning(true);
    try {
      const res = await apiFetch("/api/v1/evaluations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          project_id: projectId ?? activeProject?.id,
          suite_id: suiteId ?? workspace.suites[0]?.id,
          prompt_version: activeProject?.prompt_version ?? "v2.5",
          threshold: activeProject?.threshold ?? 70,
          mode: "healthy",
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          summary: { passed: number; total: number; release_ready: boolean };
        };
        await loadWorkspace();
        setPage(1);
        showNotice(
          `Evaluation complete — ${data.summary.passed}/${data.summary.total} passed (${
            data.summary.release_ready ? "Release ready" : "Needs attention"
          }).`
        );
      } else {
        const err = (await res.json().catch(() => ({}))) as {
          error?: string;
          detail?: string;
        };
        showNotice(
          err.detail ?? err.error ?? `Evaluation failed (HTTP ${res.status}).`
        );
      }
    } catch {
      showNotice("Network error while executing suite evaluation.");
    } finally {
      setRunning(false);
    }
  }

  function sanitizeCsvCell(value: string | number): string {
    const str = String(value);
    const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
    return `"${neutralized.replaceAll('"', '""')}"`;
  }

  function exportReport() {
    if (cases.length === 0) return;
    const rows = [
      "case_id,language,suite,status,score,review_status,input",
      ...cases.map((c) =>
        [
          sanitizeCsvCell(c.id),
          sanitizeCsvCell(c.display_language),
          sanitizeCsvCell(c.suite),
          sanitizeCsvCell(c.passed ? "Passed" : "Failed"),
          c.score ?? 0,
          sanitizeCsvCell(c.review_status),
          sanitizeCsvCell(c.input),
        ].join(",")
      ),
    ];
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([rows.join("\n")], { type: "text/csv;charset=utf-8" })
    );
    a.download = `verbiscope-${latestRun?.id ?? "report"}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
    showNotice("Evaluation CSV report downloaded.");
  }

  const failingCases = cases.filter((c) => !c.passed);

  if (authScreenMode !== null) {
    return (
      <AuthScreen
        initialTab={authScreenMode}
        initialUsers={workspace?.users ?? []}
        noticeMessage={loggedOutNotice}
        onAuthenticated={async ({ user, token, message }) => {
          setSessionToken(token);
          setAuthUser(user);
          setLoggedOutNotice("");
          setAuthScreenMode(null);
          await loadWorkspace(token);
          showNotice(message);
        }}
        onCancelToWorkspace={
          sessionToken || (workspace && !loggedOutNotice)
            ? () => {
                setLoggedOutNotice("");
                setAuthScreenMode(null);
              }
            : undefined
        }
      />
    );
  }

  const displayName = authUser?.name ?? "Md Shabbir Mia";
  const displayEmail = authUser?.email ?? "shabbirmia520@gmail.com";
  const displayOrg =
    authUser?.organization ?? workspace?.organization.name ?? "Northstar AI";
  const displayPlan =
    authUser?.plan ?? workspace?.organization.plan ?? "Agency Pro";
  const displayInitials = getInitials(displayName);

  return (
    <main className="shell">
      <aside className="sidebar">
        <a
          className="brand"
          href="#overview"
          onClick={(e) => {
            e.preventDefault();
            setActive("Overview");
          }}
        >
          <span className="brand-mark">
            <Globe2 size={18} />
          </span>
          <span className="brand-name">
            Verbi<span>Scope</span>
          </span>
        </a>

        <div className="workspace-switcher-wrap">
          <button
            className="workspace-switcher"
            aria-expanded={accountMenuOpen}
            onClick={() => setAccountMenuOpen((open) => !open)}
          >
            <span className="workspace-avatar">
              {displayOrg.slice(0, 1).toUpperCase()}
            </span>
            <span className="workspace-copy">
              <b>{displayOrg}</b>
              <small>
                {displayPlan}
                {authUser ? ` · ${authUser.role}` : ""}
              </small>
            </span>
            <ChevronDown size={15} />
          </button>

          {accountMenuOpen ? (
            <div className="workspace-popover" role="menu">
              <div className="workspace-popover-head">
                <div>
                  <b>{displayName}</b>
                  <small>{displayEmail}</small>
                </div>
                <span
                  className={`role-badge role-${(
                    authUser?.role ?? "admin"
                  ).replace(":", "-")}`}
                >
                  {authUser?.role ?? "admin"}
                </span>
              </div>
              <button
                type="button"
                className="workspace-menu-item"
                onClick={() => {
                  setAccountMenuOpen(false);
                  setLoggedOutNotice("");
                  setAuthScreenMode("login");
                }}
              >
                <LogIn size={14} /> Switch / Sign in user
              </button>
              <button
                type="button"
                className="workspace-menu-item"
                onClick={() => {
                  setAccountMenuOpen(false);
                  setLoggedOutNotice("");
                  setAuthScreenMode("register");
                }}
              >
                <UserPlus size={14} /> Create new account
              </button>
              <button
                type="button"
                className="workspace-menu-item"
                onClick={() => {
                  setAccountMenuOpen(false);
                  setLoggedOutNotice("");
                  setAuthScreenMode("claim");
                }}
              >
                <KeyRound size={14} /> Claim test user password
              </button>
              <button
                type="button"
                className="workspace-menu-item"
                onClick={() => {
                  setAccountMenuOpen(false);
                  setActive("Settings");
                }}
              >
                <Users size={14} /> Manage test users &amp; RBAC
              </button>
              <button
                type="button"
                className="workspace-menu-item danger"
                onClick={() => void handleLogout()}
              >
                <LogOut size={14} /> Log out
              </button>
            </div>
          ) : null}
        </div>

        <button
          className="new-project-btn"
          onClick={() => setModal("project")}
        >
          <Plus size={16} />
          <span>New project</span>
          <kbd>⌘K</kbd>
        </button>

        <nav className="sidebar-nav">
          {sideLinks.map((group) => (
            <section key={group.title}>
              <p className="nav-caption">{group.title}</p>
              {group.items.map((item) => (
                <button
                  key={item.label}
                  onClick={() => setActive(item.label)}
                  className={`nav-item ${
                    active === item.label ? "active" : ""
                  }`}
                >
                  <item.icon size={17} />
                  <span>{item.label}</span>
                  {item.label === "Evaluations" && (
                    <span className="nav-count tabular-nums">{runCount}</span>
                  )}
                </button>
              ))}
            </section>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="usage-card">
            <div className="usage-top">
              <span>Monthly runs</span>
              <span>
                {runCount} / {workspace?.organization.monthly_quota ?? 500}
              </span>
            </div>
            <div className="progress">
              <i
                style={{
                  width: `${Math.min(
                    (runCount /
                      (workspace?.organization.monthly_quota ?? 500)) *
                      100,
                    100
                  )}%`,
                }}
              />
            </div>
            <button
              className="usage-link"
              onClick={() => setActive("Settings")}
            >
              API keys &amp; usage <ArrowRight size={13} />
            </button>
          </div>

          <button className="profile-btn" onClick={() => setActive("Settings")}>
            <span className="profile-avatar">{displayInitials}</span>
            <span className="profile-copy">
              <b>{displayName}</b>
              <small>{displayEmail}</small>
            </span>
            <MoreHorizontal size={16} />
          </button>
        </div>
      </aside>

      <section className="main-area">
        <header className="topbar">
          <div className="breadcrumbs">
            <span>Workspace</span>
            <ChevronRight size={14} />
            <b>{active}</b>
          </div>

          <div className="top-actions">
            <button
              className="cmd-trigger"
              onClick={() => {
                if (active !== "Overview") setActive("Overview");
                window.setTimeout(() => searchInputRef.current?.focus(), 40);
              }}
            >
              <Search size={14} />
              <span>Search cases…</span>
              <kbd>⌘K</kbd>
            </button>
            <button
              className="icon-button"
              aria-label="Notifications"
              onClick={() =>
                showNotice(
                  failingCases.length > 0
                    ? `${failingCases.length} failing cases awaiting native-speaker review.`
                    : "All release gate checks are passing."
                )
              }
            >
              <Bell size={16} />
              {failingCases.length > 0 ? (
                <span className="icon-badge-count">{failingCases.length}</span>
              ) : null}
            </button>
            <button className="help-link" onClick={() => setActive("Reports")}>
              <CircleHelp size={16} /> Audit reports
            </button>
            <span
              className={`role-badge role-${(
                authUser?.role ?? "admin"
              ).replace(":", "-")}`}
              title={
                sessionToken
                  ? "Authenticated Bearer Session"
                  : "Same-Origin Preview Session"
              }
            >
              {authUser?.role ?? "admin"}
            </span>
            <button
              className="help-link"
              onClick={() => void handleLogout()}
              title="Log out & switch account"
            >
              <LogOut size={15} /> Log out
            </button>
            <span className="top-avatar">{displayInitials}</span>
          </div>
        </header>

        <div className="page-content">
          <div className="page-heading">
            <div>
              <div className="eyebrow">
                {active === "Overview"
                  ? "Multilingual release readiness"
                  : `Workspace · ${active}`}
              </div>
              <h1>{active}</h1>
              <p className="subtitle">
                {active === "Overview"
                  ? "Evaluate Bengali, English, Hindi, Urdu, and Banglish chatbot quality before shipping prompt or model updates."
                  : `${active} configuration and audit records for ${
                      activeProject?.name ?? "VerbiScope"
                    }.`}
              </p>
            </div>
            <div className="heading-actions">
              <button
                className="button button-secondary"
                onClick={() => setModal("quick")}
              >
                <Sparkles size={15} /> Quick check
              </button>
              <button className="button button-secondary" onClick={exportReport}>
                <Download size={15} /> Export CSV
              </button>
              <button
                className="button button-primary"
                onClick={() => runSuiteEvaluation()}
                disabled={running || loading}
              >
                <FlaskConical size={15} />
                {running ? "Running suite…" : "Run evaluation"}
              </button>
            </div>
          </div>

          {notice ? (
            <div className="toast">
              <Check size={16} />
              <span>{notice}</span>
              <button onClick={() => setNotice("")} aria-label="Dismiss">
                <X size={15} />
              </button>
            </div>
          ) : null}

          {loading ? (
            <div className="panel" style={{ padding: 32 }}>
              Loading VerbiScope workspace…
            </div>
          ) : !workspace || loadError ? (
            <div className="panel" style={{ padding: 32, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16 }}>
              <div>
                <strong style={{ display: "block", marginBottom: 4 }}>
                  Workspace unavailable
                </strong>
                <span style={{ color: "#64748b" }}>
                  {loadError || "Could not load workspace state."}
                </span>
              </div>
              <button
                className="button button-primary"
                onClick={() => void loadWorkspace()}
              >
                Retry connection
              </button>
            </div>
          ) : active === "Projects" ? (
            <ProjectsView
              state={workspace}
              onRefresh={loadWorkspace}
              onNotify={showNotice}
              onSelectCase={(item, runId) => setSelectedCase({ item, runId })}
              onOpenNewProject={() => setModal("project")}
              onRunProject={(projId) => runSuiteEvaluation(undefined, projId)}
              apiFetch={apiFetch}
            />
          ) : active === "Test suites" ? (
            <TestSuitesView
              state={workspace}
              onRefresh={loadWorkspace}
              onNotify={showNotice}
              onSelectCase={(item, runId) => setSelectedCase({ item, runId })}
              onOpenNewSuite={() => setModal("suite")}
              onOpenAddCase={(suiteId) => {
                setAddCaseSuiteId(suiteId);
                setModal("add-case");
              }}
              onRunSuiteDirect={(suiteId) => runSuiteEvaluation(suiteId)}
              apiFetch={apiFetch}
            />
          ) : active === "Evaluations" ? (
            <EvaluationsView
              state={workspace}
              onRefresh={loadWorkspace}
              onNotify={showNotice}
              onSelectCase={(item, runId) => setSelectedCase({ item, runId })}
              apiFetch={apiFetch}
            />
          ) : active === "Compare" ? (
            <CompareView state={workspace} apiFetch={apiFetch} />
          ) : active === "Reports" ? (
            <ReportsView
              state={workspace}
              onExportCsv={exportReport}
              onNotify={showNotice}
            />
          ) : active === "Settings" ? (
            <SettingsView
              state={workspace}
              onRefresh={loadWorkspace}
              onNotify={showNotice}
              apiFetch={apiFetch}
              currentUser={authUser}
              onOpenAuthScreen={(mode) => {
                setLoggedOutNotice("");
                setAuthScreenMode(mode);
              }}
              onLogout={() => void handleLogout()}
            />
          ) : (
            <>
              {activeProject ? (
                <div className="project-banner">
                  <div className="project-icon">
                    <ShieldCheck size={19} />
                  </div>
                  <div className="banner-copy">
                    <div className="banner-title-row">
                      <strong>{activeProject.name}</strong>
                      <span
                        className={`gate-tag ${
                          latestRun?.release_ready ? "ready" : "blocked"
                        }`}
                      >
                        {latestRun?.release_ready
                          ? "Release ready"
                          : "Release blocked"}
                      </span>
                    </div>
                    <span>
                      {activeProject.environment} · {activeProject.model_name} ·
                      Prompt {activeProject.prompt_version} · Languages:{" "}
                      {activeProject.languages.join(", ")}
                    </span>
                  </div>
                  <div className="banner-actions">
                    <button
                      className="button button-secondary"
                      onClick={() => setActive("Compare")}
                    >
                      <GitCompare size={14} /> Compare prompts
                    </button>
                    <button
                      className="button button-secondary"
                      onClick={() => setModal("api")}
                    >
                      API &amp; SDK <ArrowRight size={14} />
                    </button>
                  </div>
                </div>
              ) : null}

              <div className="section-row">
                <div>
                  <h2>Quality at a glance</h2>
                  <p>
                    Latest run <code>{latestRun?.id ?? "latest"}</code> (
                    {latestRun?.prompt_version}) across {cases.length} curated
                    cases.
                  </p>
                </div>
                <button
                  className="period-button"
                  onClick={() =>
                    setPeriod((p) =>
                      p === "Last 7 days"
                        ? "Last 30 days"
                        : p === "Last 30 days"
                        ? "All time"
                        : "Last 7 days"
                    )
                  }
                >
                  {period}
                  <ChevronDown size={14} />
                </button>
              </div>

              <div className="metrics-grid">
                <article className="metric-card">
                  <div className="metric-top">
                    <span>Overall quality score</span>
                    <span className="metric-icon indigo">
                      <Activity size={16} />
                    </span>
                  </div>
                  <div className="metric-value">
                    {avgScore}
                    <small>/100</small>
                  </div>
                  <div className="metric-foot">
                    <span
                      className={`trend ${avgScore >= 70 ? "good" : "bad"}`}
                    >
                      Gate {activeProject?.threshold ?? 70}/100
                    </span>
                    <span>release threshold</span>
                  </div>
                </article>

                <article className="metric-card">
                  <div className="metric-top">
                    <span>Test pass rate</span>
                    <span className="metric-icon mint">
                      <ShieldCheck size={16} />
                    </span>
                  </div>
                  <div className="metric-value">
                    {passPct}
                    <small>%</small>
                  </div>
                  <div className="metric-foot">
                    <span className={`trend ${passPct >= 75 ? "good" : "bad"}`}>
                      {passedCount} of {cases.length} passed
                    </span>
                    <span>in latest run</span>
                  </div>
                </article>

                <article className="metric-card">
                  <div className="metric-top">
                    <span>Evaluations run</span>
                    <span className="metric-icon amber">
                      <FlaskConical size={16} />
                    </span>
                  </div>
                  <div className="metric-value">
                    {runCount}
                    <small>runs</small>
                  </div>
                  <div className="metric-foot">
                    <span className="trend good">Persisted</span>
                    <span>across {workspace.suites.length} suites</span>
                  </div>
                </article>

                <article className="metric-card">
                  <div className="metric-top">
                    <span>Languages covered</span>
                    <span className="metric-icon slate">
                      <Globe2 size={16} />
                    </span>
                  </div>
                  <div className="metric-value">
                    {languageCount}
                    <small>scripts</small>
                  </div>
                  <div className="metric-foot">
                    <span>বাংলা · English · हिन्दी · اردو · Banglish</span>
                  </div>
                </article>
              </div>

              <div className="content-grid">
                <section className="panel cases-panel">
                  <div className="panel-heading">
                    <div>
                      <h2>Evaluation test cases</h2>
                      <p>
                        Inspect any row to review all 5 checks and record
                        native-speaker approval.
                      </p>
                    </div>
                    <button
                      className="text-button"
                      onClick={() => setActive("Evaluations")}
                    >
                      All runs <ArrowRight size={14} />
                    </button>
                  </div>

                  <div className="table-toolbar">
                    <div className="segmented-tabs" role="tablist">
                      {(["All", "Passed", "Failed"] as const).map((tab) => {
                        const count =
                          tab === "All"
                            ? cases.length
                            : tab === "Passed"
                            ? passedCount
                            : failingCases.length;
                        return (
                          <button
                            key={tab}
                            role="tab"
                            aria-selected={filter === tab}
                            className={filter === tab ? "active" : ""}
                            onClick={() => {
                              setFilter(tab);
                              setPage(1);
                            }}
                          >
                            {tab} ({count})
                          </button>
                        );
                      })}
                    </div>

                    <div className="toolbar-right">
                      <label className="search-box">
                        <Search size={14} />
                        <input
                          ref={searchInputRef}
                          value={query}
                          onChange={(e) => {
                            setQuery(e.target.value);
                            setPage(1);
                          }}
                          placeholder="Filter by ID or message"
                        />
                      </label>
                      <select
                        className="select-compact"
                        aria-label="Filter by language"
                        value={langFilter}
                        onChange={(e) => {
                          setLangFilter(
                            e.target.value as typeof langFilter
                          );
                          setPage(1);
                        }}
                      >
                        <option value="All languages">All languages</option>
                        <option value="বাংলা">বাংলা (Bengali)</option>
                        <option value="English">English</option>
                        <option value="हिन्दी">हिन्दी (Hindi)</option>
                        <option value="اردو">اردو (Urdu)</option>
                        <option value="Banglish">Banglish</option>
                      </select>
                    </div>
                  </div>

                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Case ID</th>
                          <th>User message</th>
                          <th>Language</th>
                          <th>Test suite</th>
                          <th>Status</th>
                          <th style={{ textAlign: "right" }}>Score</th>
                          <th />
                        </tr>
                      </thead>
                      <tbody>
                        {pagedCases.map((item) => (
                          <tr
                            key={item.id}
                            onClick={() =>
                              latestRun &&
                              setSelectedCase({ item, runId: latestRun.id })
                            }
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
                                {item.display_language === "Banglish"
                                  ? "Banglish"
                                  : item.display_language}
                              </span>
                            </td>
                            <td>
                              <span className="suite-name">{item.suite}</span>
                            </td>
                            <td>
                              <span
                                className={`result-status ${
                                  item.passed ? "passed" : "failed"
                                }`}
                              >
                                <i />
                                {item.passed ? "Passed" : "Failed"}
                              </span>
                            </td>
                            <td style={{ textAlign: "right" }}>
                              <span
                                className={`score-number ${
                                  (item.score ?? 0) < 70 || !item.passed
                                    ? "low"
                                    : ""
                                }`}
                              >
                                {item.score ?? "—"}
                              </span>
                            </td>
                            <td style={{ textAlign: "right" }}>
                              <button
                                className="row-more"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (latestRun) {
                                    setSelectedCase({
                                      item,
                                      runId: latestRun.id,
                                    });
                                  }
                                }}
                                aria-label={`Inspect ${item.id}`}
                              >
                                <MoreHorizontal size={16} />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {pagedCases.length === 0 ? (
                      <div className="empty-state">
                        No test cases match your current filter.
                      </div>
                    ) : null}
                  </div>

                  <div className="table-footer">
                    <span>
                      Showing{" "}
                      <b className="tabular-nums">{pagedCases.length}</b> of{" "}
                      <b className="tabular-nums">{filteredCases.length}</b>{" "}
                      cases
                    </span>
                    <div className="pagination">
                      <button
                        aria-label="Previous page"
                        disabled={safePage <= 1}
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                      >
                        <ChevronLeft size={15} />
                      </button>
                      {Array.from({ length: totalPages }, (_, i) => i + 1).map(
                        (num) => (
                          <button
                            key={num}
                            className={safePage === num ? "current-page" : ""}
                            onClick={() => setPage(num)}
                          >
                            {num}
                          </button>
                        )
                      )}
                      <button
                        aria-label="Next page"
                        disabled={safePage >= totalPages}
                        onClick={() =>
                          setPage((p) => Math.min(totalPages, p + 1))
                        }
                      >
                        <ChevronRight size={15} />
                      </button>
                    </div>
                  </div>
                </section>

                <aside className="right-column">
                  <section className="panel breakdown-panel">
                    <div className="panel-heading small-heading">
                      <div>
                        <h2>Language breakdown</h2>
                        <p>Pass rate by script</p>
                      </div>
                      <button
                        className="text-button"
                        onClick={() => setActive("Compare")}
                      >
                        Compare
                      </button>
                    </div>
                    <div className="breakdown-list">
                      {languageBreakdown.map((l) => (
                        <div className="breakdown-item" key={l.name}>
                          <div className="breakdown-top">
                            <div className="breakdown-label">
                              <span className={`lang-avatar ${l.color}`}>
                                {l.tag}
                              </span>
                              <span>{l.name}</span>
                            </div>
                            <span className="breakdown-value">{l.pass}%</span>
                          </div>
                          <div className="bar-track">
                            <i
                              className={l.color}
                              style={{ width: `${l.pass}%` }}
                            />
                          </div>
                          <div className="breakdown-sub tabular-nums">
                            {l.passed} of {l.total} cases passed
                          </div>
                        </div>
                      ))}
                    </div>
                    <button
                      className="breakdown-link"
                      onClick={() => setActive("Reports")}
                    >
                      View full report <ArrowRight size={14} />
                    </button>
                  </section>

                  <section className="alert-card">
                    <div className="alert-heading">
                      <span className="alert-icon">
                        <TriangleAlert size={15} />
                      </span>
                      <span>
                        {failingCases.length > 0
                          ? "Needs native review"
                          : "Release gate healthy"}
                      </span>
                      <span className="alert-number">{failingCases.length}</span>
                    </div>
                    <p>
                      {failingCases.length > 0 ? (
                        <>
                          <strong>{failingCases.length}</strong> cases failed the{" "}
                          {activeProject?.prompt_version} quality gate and need
                          linguist sign-off before deployment.
                        </>
                      ) : (
                        <>
                          All {cases.length} multilingual checks passed for{" "}
                          {activeProject?.prompt_version}.
                        </>
                      )}
                    </p>
                    <button
                      onClick={() => {
                        const first = failingCases[0] ?? cases[0];
                        if (first && latestRun) {
                          setSelectedCase({ item: first, runId: latestRun.id });
                        }
                      }}
                    >
                      {failingCases.length > 0
                        ? "Review failing cases"
                        : "Inspect latest case"}{" "}
                      <ArrowRight size={14} />
                    </button>
                  </section>

                  <section className="quick-eval-card">
                    <div className="quick-eval-copy">
                      <span className="quick-eval-icon">
                        <Sparkles size={17} />
                      </span>
                      <div>
                        <h2>Quick 5-check evaluator</h2>
                        <p>
                          Test a single customer prompt and bot reply against the
                          live API engine.
                        </p>
                      </div>
                    </div>
                    <button
                      className="button button-secondary"
                      style={{ width: "100%" }}
                      onClick={() => setModal("quick")}
                    >
                      Open quick evaluator <ArrowRight size={14} />
                    </button>
                  </section>

                  <section className="panel activity-panel">
                    <div className="panel-heading small-heading">
                      <div>
                        <h2>Recent activity</h2>
                      </div>
                    </div>
                    <div className="activity-list">
                      {workspace.activity.slice(0, 4).map((act) => (
                        <div className="activity-item" key={act.id}>
                          <span
                            className={`activity-icon ${
                              act.type === "run"
                                ? "run"
                                : act.type === "review"
                                ? "edit"
                                : "suite"
                            }`}
                          >
                            {act.type === "run" ? (
                              <FlaskConical size={14} />
                            ) : act.type === "review" ? (
                              <Command size={14} />
                            ) : (
                              <BookOpen size={14} />
                            )}
                          </span>
                          <span>
                            <b>{act.title}</b>
                            <small>{act.detail}</small>
                          </span>
                          <time>{formatRelativeTime(act.timestamp)}</time>
                        </div>
                      ))}
                    </div>
                    <button
                      className="activity-link"
                      onClick={() => setActive("Evaluations")}
                    >
                      View run history <ArrowRight size={14} />
                    </button>
                  </section>
                </aside>
              </div>
            </>
          )}

          <footer className="footer">
            <span>© 2026 VerbiScope · Md Shabbir Mia</span>
            <div>
              <button onClick={() => setActive("Reports")}>
                Audit reports
              </button>
              <button onClick={() => setActive("Compare")}>
                Prompt Compare
              </button>
              <button onClick={() => setActive("Settings")}>
                API &amp; SDK <ArrowUpRight size={12} />
              </button>
            </div>
            <span>Multilingual AI Quality Engineering</span>
          </footer>
        </div>
      </section>

      {selectedCase ? (
        <CaseDrawer
          item={selectedCase.item}
          runId={selectedCase.runId}
          onClose={() => setSelectedCase(null)}
          apiFetch={apiFetch}
          currentUserName={displayName}
          onReviewSubmitted={async (updated, message) => {
            await loadWorkspace();
            setSelectedCase({ item: updated, runId: selectedCase.runId });
            showNotice(message);
          }}
        />
      ) : null}

      {modal === "project" ? (
        <CreateProjectModal
          onClose={() => setModal(null)}
          onCreated={loadWorkspace}
          onNotify={showNotice}
          apiFetch={apiFetch}
        />
      ) : modal === "suite" ? (
        <CreateSuiteModal
          onClose={() => setModal(null)}
          onCreated={loadWorkspace}
          onNotify={showNotice}
          apiFetch={apiFetch}
        />
      ) : modal === "add-case" && workspace ? (
        <AddCaseModal
          suites={workspace.suites}
          defaultSuiteId={addCaseSuiteId}
          onClose={() => setModal(null)}
          onCreated={loadWorkspace}
          onNotify={showNotice}
          apiFetch={apiFetch}
        />
      ) : modal === "quick" ? (
        <QuickEvalModal onClose={() => setModal(null)} apiFetch={apiFetch} />
      ) : modal === "api" ? (
        <ApiConnectModal
          onClose={() => setModal(null)}
          onNavigate={(tab) => setActive(tab)}
        />
      ) : null}
    </main>
  );
}
