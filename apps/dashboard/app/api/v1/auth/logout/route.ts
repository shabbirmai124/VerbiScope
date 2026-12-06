import { NextRequest, NextResponse } from "next/server";
import {
  getWorkspaceState,
  revokeSessionByToken,
  saveWorkspaceState,
} from "@/lib/store";
import { isSameOriginBrowserRequest } from "@/lib/security";

export async function POST(req: NextRequest) {
  const requireSameOrigin =
    req.headers.has("origin") || req.headers.has("sec-fetch-site");
  if (requireSameOrigin && !isSameOriginBrowserRequest(req)) {
    return NextResponse.json(
      { detail: "Cross-origin logout requests are not permitted." },
      { status: 403 }
    );
  }

  const authHeader = req.headers.get("authorization") ?? "";
  const token = authHeader.startsWith("Bearer ")
    ? authHeader.slice("Bearer ".length).trim()
    : "";

  let revoked = false;
  if (token) {
    const state = getWorkspaceState();
    revoked = revokeSessionByToken(state, token);
    if (revoked) {
      saveWorkspaceState(state);
    }
  }

  return NextResponse.json({ logged_out: true, revoked });
}
