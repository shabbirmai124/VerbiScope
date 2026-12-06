import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  createSessionForUser,
  findUserByEmail,
  getWorkspaceState,
  saveWorkspaceState,
  toPublicUser,
} from "@/lib/store";
import {
  hashPassword,
  isSameOriginBrowserRequest,
  normalizeEmail,
} from "@/lib/security";

export async function POST(req: NextRequest) {
  const requireSameOrigin =
    req.headers.has("origin") || req.headers.has("sec-fetch-site");
  if (requireSameOrigin && !isSameOriginBrowserRequest(req)) {
    return NextResponse.json(
      { detail: "Cross-origin account claim requests are not permitted." },
      { status: 403 }
    );
  }

  try {
    const body = (await req.json()) as Record<string, unknown>;
    const email = normalizeEmail(body?.email);
    const password = typeof body?.password === "string" ? body.password : "";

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
    const user = findUserByEmail(state, email);
    if (!user) {
      return NextResponse.json(
        { detail: "Test account not found." },
        { status: 404 }
      );
    }
    if (!user.active) {
      return NextResponse.json(
        { detail: "This user account has been deactivated." },
        { status: 403 }
      );
    }
    if (user.password_set || user.password_hash) {
      return NextResponse.json(
        { detail: "Password already claimed for this account. Please sign in." },
        { status: 409 }
      );
    }

    user.password_hash = hashPassword(password);
    user.password_set = true;

    const { token, session } = createSessionForUser(state, user);
    state.activity.unshift({
      id: `act-${crypto.randomUUID().slice(0, 6)}`,
      type: "auth",
      title: "Test account claimed",
      detail: `${user.name} (${user.role}) set password & signed in`,
      timestamp: new Date().toISOString(),
    });
    state.activity = state.activity.slice(0, 20);
    saveWorkspaceState(state);

    return NextResponse.json({
      user: toPublicUser(user),
      token,
      expires_at: session.expires_at,
    });
  } catch {
    return NextResponse.json(
      { detail: "Failed to claim test account." },
      { status: 400 }
    );
  }
}
