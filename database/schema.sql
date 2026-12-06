CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name text NOT NULL,
  model_name text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE datasets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  name text NOT NULL,
  language text NOT NULL CHECK (language IN ('bengali','english','banglish','urdu','hindi','mixed','unknown')),
  native_reviewed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE evaluation_cases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  dataset_id uuid NOT NULL REFERENCES datasets(id) ON DELETE CASCADE,
  external_id text NOT NULL,
  input_text text NOT NULL,
  expected_answer text,
  evidence text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(dataset_id, external_id)
);
CREATE TABLE evaluation_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  prompt_version text,
  model_name text,
  threshold integer NOT NULL DEFAULT 70 CHECK (threshold BETWEEN 0 AND 100),
  status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','running','completed','failed')),
  release_ready boolean,
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE evaluation_results (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id uuid NOT NULL REFERENCES evaluation_runs(id) ON DELETE CASCADE,
  case_id uuid NOT NULL REFERENCES evaluation_cases(id) ON DELETE CASCADE,
  response_redacted text NOT NULL,
  score integer CHECK (score BETWEEN 0 AND 100),
  passed boolean,
  checks jsonb NOT NULL DEFAULT '{}',
  human_review_required boolean NOT NULL DEFAULT true,
  reviewed_by text,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(run_id, case_id)
);
CREATE INDEX evaluation_runs_project_created_idx ON evaluation_runs(project_id, created_at DESC);
CREATE INDEX evaluation_results_run_passed_idx ON evaluation_results(run_id, passed);
