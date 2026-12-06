import { NextRequest, NextResponse } from "next/server";
import {
  findUserById,
  getWorkspaceState,
  toPublicUser,
  toPublicUsers,
} from "@/lib/store";
import { verifyApiAuth } from "@/lib/security";

export async function GET(req: NextRequest) {
  const state = getWorkspaceState();
  const auth = verifyApiAuth(req, state.api_keys, "read", state.sessions);
  if (!auth.authorized) {
    return NextResponse.json(
      { detail: auth.reason },
      { status: auth.status ?? 401 }
    );
  }

  const activeUser = auth.userId
    ? findUserById(state, auth.userId)
    : state.users.find((u) => u.role === "admin") ?? state.users[0];

  return NextResponse.json({
    authenticated: true,
    preview_mode: !auth.userId,
    scope: auth.scope,
    user: activeUser ? toPublicUser(activeUser) : null,
    users: toPublicUsers(state.users),
  });
}
