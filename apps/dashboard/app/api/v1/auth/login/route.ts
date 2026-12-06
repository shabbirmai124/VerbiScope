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
  isSameOriginBrowserRequest,
  normalizeEmail,
  verifyPassword,
} from "@/lib/security";

export async function POST(req: NextRequest) {
  const requireSameOrigin =
    req.headers.has("origin") || req.headers.has("sec-fetch-site");
  if (requireSameOrigin && !isSameOriginBrowserRequest(req)) {
    return NextResponse.json(
      { detail: "Cross-origin login requests are not permitted." },
      { status: 403 }
    );
  }

  try {
    const body = (await req.json()) as Record<string, unknown>;
    const email = normalizeEmail(body?.email);
    const password = typeof body?.password === "string" ? body.password : "";

    if (!email || !password || password.length > 128) {
      return NextResponse.json(
        { detail: "Valid email and password are required." },
        { status: 400 }
      );
    }

    const state = getWorkspaceState();
    const user = findUserByEmail(state, email);
    if (!user) {
      return NextResponse.json(
        { detail: "Invalid email or password." },
        { status: 401 }
      );
    }

    if (!user.active) {
      return NextResponse.json(
        { detail: "This user account has been deactivated by an administrator." },
        { status: 403 }
      );
    }

    if (!user.password_set || !user.password_hash) {
      return NextResponse.json(
        {
          detail:
            "This test user has not set a password yet. Claim the account first to set a password and sign in.",
          needs_claim: true,
        },
        { status: 409 }
      );
    }

    if (!verifyPassword(password, user.password_hash)) {
      return NextResponse.json(
        { detail: "Invalid email or password." },
        { status: 401 }
      );
    }

    const { token, session } = createSessionForUser(state, user);
    state.activity.unshift({
      id: `act-${crypto.randomUUID().slice(0, 6)}`,
      type: "auth",
      title: "User signed in",
      detail: `${user.name} (${user.role})`,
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
      { detail: "Failed to process sign-in request." },
      { status: 400 }
    );
  }
}
