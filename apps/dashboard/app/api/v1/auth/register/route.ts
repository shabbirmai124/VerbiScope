import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  createSessionForUser,
  findUserByEmail,
  getWorkspaceState,
  saveWorkspaceState,
  toPublicUser,
  UserAccountRecord,
} from "@/lib/store";
import {
  hashPassword,
  isSameOriginBrowserRequest,
  MAX_SHORT_LENGTH,
  normalizeEmail,
  sanitizeString,
  UserRole,
} from "@/lib/security";

const ALLOWED_ROLES = new Set<UserRole>([
  "admin",
  "reviewer",
  "evaluations:write",
  "viewer",
]);

export async function POST(req: NextRequest) {
  const requireSameOrigin =
    req.headers.has("origin") || req.headers.has("sec-fetch-site");
  if (requireSameOrigin && !isSameOriginBrowserRequest(req)) {
    return NextResponse.json(
      { detail: "Cross-origin registration requests are not permitted." },
      { status: 403 }
    );
  }

  try {
    const body = (await req.json()) as Record<string, unknown>;
    const name = sanitizeString(body?.name, MAX_SHORT_LENGTH);
    const email = normalizeEmail(body?.email);
    const password = typeof body?.password === "string" ? body.password : "";
    const orgInput =
      sanitizeString(body?.organization, 80) || "Northstar AI";
    const requestedRoleRaw = sanitizeString(body?.role, 32) as UserRole | null;
    const role: UserRole =
      requestedRoleRaw && ALLOWED_ROLES.has(requestedRoleRaw)
        ? requestedRoleRaw
        : "reviewer";

    if (!name || name.length < 2) {
      return NextResponse.json(
        { detail: "Full name (at least 2 characters) is required." },
        { status: 400 }
      );
    }
    if (!email) {
      return NextResponse.json(
        { detail: "A valid email address is required." },
        { status: 400 }
      );
    }
    if (password.length < 8 || password.length > 128) {
      return NextResponse.json(
        { detail: "Password must be between 8 and 128 characters." },
        { status: 400 }
      );
    }

    const state = getWorkspaceState();
    if (findUserByEmail(state, email)) {
      return NextResponse.json(
        { detail: "An account with this email already exists." },
        { status: 409 }
      );
    }

    const existingOrgAdmin = state.users.some(
      (u) =>
        u.organization.toLowerCase() === orgInput.toLowerCase() &&
        u.role === "admin"
    );
    if (existingOrgAdmin && role === "admin") {
      return NextResponse.json(
        {
          detail:
            "Self-registration into an existing organization cannot assign admin privileges. Select reviewer, QA engineer, or viewer, or register a new organization name.",
        },
        { status: 403 }
      );
    }

    const now = new Date().toISOString();
    const newUser: UserAccountRecord = {
      id: `usr-${crypto.randomUUID().slice(0, 8)}`,
      name,
      email,
      role,
      organization: orgInput,
      plan: existingOrgAdmin ? state.organization.plan : "Team Starter",
      password_hash: hashPassword(password),
      password_set: true,
      active: true,
      created_at: now,
      last_login_at: now,
    };

    state.users.push(newUser);
    const { token, session } = createSessionForUser(state, newUser);
    state.activity.unshift({
      id: `act-${crypto.randomUUID().slice(0, 6)}`,
      type: "auth",
      title: "New account created",
      detail: `${newUser.name} (${newUser.role} · ${newUser.organization})`,
      timestamp: now,
    });
    state.activity = state.activity.slice(0, 20);
    saveWorkspaceState(state);

    return NextResponse.json(
      {
        user: toPublicUser(newUser),
        token,
        expires_at: session.expires_at,
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { detail: "Failed to create user account." },
      { status: 400 }
    );
  }
}
