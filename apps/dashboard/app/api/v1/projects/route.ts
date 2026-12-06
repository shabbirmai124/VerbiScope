import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  getWorkspaceState,
  ProjectRecord,
  saveWorkspaceState,
} from "@/lib/store";
import {
  MAX_SHORT_LENGTH,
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
  return NextResponse.json({
    active_project_id: state.active_project_id,
    projects: state.projects,
  });
}

export async function POST(req: NextRequest) {
  const state = getWorkspaceState();
  const auth = verifyApiAuth(req, state.api_keys, "admin", state.sessions);
  if (!auth.authorized) {
    return NextResponse.json({ detail: auth.reason }, { status: auth.status ?? 401 });
  }

  try {
    const body = (await req.json()) as Record<string, unknown>;
    const name = sanitizeString(body?.name, MAX_SHORT_LENGTH);
    if (!name) {
      return NextResponse.json(
        { detail: "Project name is required." },
        { status: 400 }
      );
    }

    const modelName =
      sanitizeString(body?.model_name, MAX_SHORT_LENGTH) || "OpenAI GPT-4o";
    const promptVersion =
      sanitizeString(body?.prompt_version, 40) || "v1.0";
    const threshold = validateThreshold(body?.threshold, 70);
    const languages = Array.isArray(body?.languages)
      ? body.languages
          .map((l) => sanitizeString(l, 24))
          .filter((l): l is string => Boolean(l))
          .slice(0, 10)
      : ["en", "bn", "hi", "ur", "bn-en"];

    const now = new Date().toISOString();
    const project: ProjectRecord = {
      id: `proj-${crypto.randomUUID().slice(0, 8)}`,
      name,
      model_name: modelName,
      prompt_version: promptVersion,
      threshold,
      languages: languages.length > 0 ? languages : ["en", "bn", "hi", "ur", "bn-en"],
      environment: body?.environment === "Staging" ? "Staging" : "Production",
      created_at: now,
      updated_at: now,
    };

    state.projects.unshift(project);
    state.active_project_id = project.id;
    state.activity.unshift({
      id: `act-${crypto.randomUUID().slice(0, 6)}`,
      type: "project",
      title: "Project created",
      detail: `${project.name} · ${project.model_name} (${project.prompt_version})`,
      timestamp: now,
    });
    state.activity = state.activity.slice(0, 20);
    saveWorkspaceState(state);

    return NextResponse.json(
      { project, active_project_id: state.active_project_id },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { detail: "Invalid project payload." },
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
    const activeProjectId = sanitizeString(body?.active_project_id, MAX_SHORT_LENGTH);
    if (activeProjectId) {
      const exists = state.projects.some((p) => p.id === activeProjectId);
      if (!exists) {
        return NextResponse.json({ detail: "Project not found." }, { status: 404 });
      }
      state.active_project_id = activeProjectId;
    }

    const targetId = sanitizeString(body?.id, MAX_SHORT_LENGTH);
    if (targetId) {
      const target = state.projects.find((p) => p.id === targetId);
      if (!target) {
        return NextResponse.json({ detail: "Project not found." }, { status: 404 });
      }
      if (body?.threshold !== undefined) {
        target.threshold = validateThreshold(body.threshold, target.threshold);
      }
      const nextVer = sanitizeString(body?.prompt_version, 40);
      if (nextVer) target.prompt_version = nextVer;
      const nextModel = sanitizeString(body?.model_name, MAX_SHORT_LENGTH);
      if (nextModel) target.model_name = nextModel;
      target.updated_at = new Date().toISOString();
    }

    saveWorkspaceState(state);
    return NextResponse.json({
      active_project_id: state.active_project_id,
      projects: state.projects,
    });
  } catch {
    return NextResponse.json(
      { detail: "Failed to update project." },
      { status: 400 }
    );
  }
}
