import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  findUserByEmail,
  getWorkspaceState,
  saveWorkspaceState,
  toPublicUser,
  toPublicUsers,
  UserAccountRecord,
} from "@/lib/store";
import {
  hashPassword,
  MAX_SHORT_LENGTH,
  normalizeEmail,
  sanitizeString,
  UserRole,
  verifyApiAuth,
} from "@/lib/security";

const ALLOWED_ROLES = new Set<UserRole>([
  "admin",
  "reviewer",
  "evaluations:write",
  "viewer",
]);

export async function GET(req: NextRequest) {
  const state = getWorkspaceState();
  const auth = verifyApiAuth(req, state.api_keys, "read", state.sessions);
  if (!auth.authorized) {
    return NextResponse.json(
      { detail: auth.reason },
      { status: auth.status ?? 401 }
    );
  }
  return NextResponse.json({ users: toPublicUsers(state.users) });
}

export async function POST(req: NextRequest) {
  const state = getWorkspaceState();
  const auth = verifyApiAuth(req, state.api_keys, "admin", state.sessions);
  if (!auth.authorized) {
    return NextResponse.json(
      { detail: auth.reason },
      { status: auth.status ?? 401 }
    );
  }

  try {
    const body = (await req.json()) as Record<string, unknown>;
    const name = sanitizeString(body?.name, MAX_SHORT_LENGTH);
    const email = normalizeEmail(body?.email);
    const password = typeof body?.password === "string" ? body.password : "";
    const organization =
      sanitizeString(body?.organization, 80) || state.organization.name;
    const rawRole = sanitizeString(body?.role, 32) as UserRole | null;
    const role: UserRole =
      rawRole && ALLOWED_ROLES.has(rawRole) ? rawRole : "reviewer";

    if (!name || name.length < 2) {
      return NextResponse.json(
        { detail: "User name (at least 2 characters) is required." },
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
    if (findUserByEmail(state, email)) {
      return NextResponse.json(
        { detail: "A user with that email already exists." },
        { status: 409 }
      );
    }

    const now = new Date().toISOString();
    const user: UserAccountRecord = {
      id: `usr-${crypto.randomUUID().slice(0, 8)}`,
      name,
      email,
      role,
      organization,
      plan: state.organization.plan,
      password_hash: hashPassword(password),
      password_set: true,
      active: true,
      created_at: now,
      last_login_at: null,
    };

    state.users.push(user);
    state.activity.unshift({
      id: `act-${crypto.randomUUID().slice(0, 6)}`,
      type: "auth",
      title: "Test user added",
      detail: `${user.name} (${user.role} · ${user.email})`,
      timestamp: now,
    });
    state.activity = state.activity.slice(0, 20);
    saveWorkspaceState(state);

    return NextResponse.json({ user: toPublicUser(user) }, { status: 201 });
  } catch {
    return NextResponse.json(
      { detail: "Failed to add test user." },
      { status: 400 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  const state = getWorkspaceState();
  const auth = verifyApiAuth(req, state.api_keys, "admin", state.sessions);
  if (!auth.authorized) {
    return NextResponse.json(
      { detail: auth.reason },
      { status: auth.status ?? 401 }
    );
  }

  try {
    const body = (await req.json()) as Record<string, unknown>;
    const id = sanitizeString(body?.id, MAX_SHORT_LENGTH);
    if (!id) {
      return NextResponse.json(
        { detail: "User id is required." },
        { status: 400 }
      );
    }
    const target = state.users.find((u) => u.id === id);
    if (!target) {
      return NextResponse.json({ detail: "User not found." }, { status: 404 });
    }

    const activeAdmins = state.users.filter(
      (u) => u.role === "admin" && u.active
    );
    if (
      target.role === "admin" &&
      activeAdmins.length <= 1 &&
      (body?.active === false ||
        (typeof body?.role === "string" && body.role !== "admin"))
    ) {
      return NextResponse.json(
        { detail: "Cannot deactivate or demote the last active administrator." },
        { status: 400 }
      );
    }

    if (typeof body?.active === "boolean") {
      target.active = body.active;
      if (!target.active) {
        state.sessions = state.sessions.filter((s) => s.user_id !== target.id);
      }
    }
    if (typeof body?.role === "string" && ALLOWED_ROLES.has(body.role as UserRole)) {
      target.role = body.role as UserRole;
      for (const s of state.sessions) {
        if (s.user_id === target.id) s.role = target.role;
      }
    }

    saveWorkspaceState(state);
    return NextResponse.json({
      user: toPublicUser(target),
      users: toPublicUsers(state.users),
    });
  } catch {
    return NextResponse.json(
      { detail: "Failed to update user account." },
      { status: 400 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const state = getWorkspaceState();
  const auth = verifyApiAuth(req, state.api_keys, "admin", state.sessions);
  if (!auth.authorized) {
    return NextResponse.json(
      { detail: auth.reason },
      { status: auth.status ?? 401 }
    );
  }

  const id = sanitizeString(req.nextUrl.searchParams.get("id"), MAX_SHORT_LENGTH);
  if (!id) {
    return NextResponse.json(
      { detail: "Query parameter 'id' is required." },
      { status: 400 }
    );
  }

  const target = state.users.find((u) => u.id === id);
  if (!target) {
    return NextResponse.json({ detail: "User not found." }, { status: 404 });
  }
  const activeAdmins = state.users.filter((u) => u.role === "admin" && u.active);
  if (target.role === "admin" && activeAdmins.length <= 1) {
    return NextResponse.json(
      { detail: "Cannot delete the last active administrator." },
      { status: 400 }
    );
  }

  state.users = state.users.filter((u) => u.id !== id);
  state.sessions = state.sessions.filter((s) => s.user_id !== id);
  saveWorkspaceState(state);
  return NextResponse.json({ users: toPublicUsers(state.users) });
}
