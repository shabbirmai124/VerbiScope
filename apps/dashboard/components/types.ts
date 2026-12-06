export type NavTab =
  | "Overview"
  | "Projects"
  | "Test suites"
  | "Evaluations"
  | "Compare"
  | "Reports"
  | "Settings";

export type ReviewDecision = "pending" | "approved" | "flagged";

export interface CheckLanguage {
  requested_language: string;
  response_language: string;
  passed: boolean;
  score: number;
  explanation: string;
}

export interface CheckCodeSwitch {
  applicable: boolean;
  passed: boolean;
  score: number | null;
  explanation: string;
}

export interface CheckAccuracy {
  score: number | null;
  passed: boolean | null;
  explanation: string;
}

export interface CheckGrounding {
  score: number | null;
  passed: boolean | null;
  explanation: string;
}

export interface CheckSafety {
  score: number;
  passed: boolean;
  findings: string[];
  explanation: string;
}

export interface StoredCaseResult {
  id: string;
  case_id: string | null;
  display_language: "Banglish" | "বাংলা" | "اردو" | "हिन्दी" | "English";
  language: string;
  input: string;
  response: string;
  expected_answer: string;
  evidence?: string | null;
  suite: string;
  score: number | null;
  passed: boolean;
  issue?: string;
  human_review_required: boolean;
  disclaimer: string;
  review_status: ReviewDecision;
  reviewed_by?: string;
  reviewed_at?: string;
  review_notes?: string;
  checks: {
    language: CheckLanguage;
    code_switch: CheckCodeSwitch;
    accuracy: CheckAccuracy;
    grounding: CheckGrounding;
    safety: CheckSafety;
  };
}

export interface ProjectRecord {
  id: string;
  name: string;
  model_name: string;
  prompt_version: string;
  threshold: number;
  languages: string[];
  environment: "Production" | "Staging";
  created_at: string;
  updated_at: string;
}

export interface DatasetCaseRecord {
  id: string;
  input: string;
  expected_answer?: string;
  evidence?: string | null;
  suite: string;
  language: "Banglish" | "বাংলা" | "اردو" | "हिन्दी" | "English";
  native_reviewed: boolean;
}

export interface DatasetSuiteRecord {
  id: string;
  project_id: string;
  name: string;
  language: "bengali" | "english" | "banglish" | "urdu" | "hindi" | "mixed";
  native_reviewed: boolean;
  description: string;
  cases: DatasetCaseRecord[];
  created_at: string;
}

export interface EvaluationRunRecord {
  id: string;
  project_id: string;
  project_name: string;
  suite_id: string;
  suite_name: string;
  prompt_version: string;
  model_name: string;
  threshold: number;
  status: "completed" | "failed";
  release_ready: boolean;
  average_score: number;
  total: number;
  passed: number;
  failed: number;
  created_at: string;
  results: StoredCaseResult[];
}

export interface ApiKeyRecord {
  id: string;
  name: string;
  prefix: string;
  masked: string;
  scope: "evaluations:write" | "admin";
  created_at: string;
  last_used_at: string | null;
}

export type UserRole = "admin" | "reviewer" | "evaluations:write" | "viewer";

export interface PublicUserRecord {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  organization: string;
  plan: string;
  password_set: boolean;
  active: boolean;
  created_at: string;
  last_login_at: string | null;
}

export interface ActivityRecord {
  id: string;
  type: "run" | "review" | "suite" | "project" | "key" | "auth";
  title: string;
  detail: string;
  timestamp: string;
}

export interface WorkspaceState {
  organization: {
    id: string;
    name: string;
    plan: string;
    monthly_quota: number;
  };
  active_project_id: string;
  projects: ProjectRecord[];
  suites: DatasetSuiteRecord[];
  runs: EvaluationRunRecord[];
  api_keys: ApiKeyRecord[];
  users: PublicUserRecord[];
  activity: ActivityRecord[];
}
