import { NextRequest, NextResponse } from "next/server";
import { getWorkspaceState, toPublicWorkspace } from "@/lib/store";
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
  return NextResponse.json(toPublicWorkspace(state));
}
