import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  ApiKeyRecord,
  getWorkspaceState,
  saveWorkspaceState,
  toPublicApiKeys,
} from "@/lib/store";
import {
  hashApiKey,
  MAX_SHORT_LENGTH,
  sanitizeString,
  verifyApiAuth,
} from "@/lib/security";

export async function GET(req: NextRequest) {
  const state = getWorkspaceState();
  const auth = verifyApiAuth(req, state.api_keys, "admin", state.sessions);
  if (!auth.authorized) {
    return NextResponse.json({ detail: auth.reason }, { status: auth.status ?? 401 });
  }
  return NextResponse.json({ api_keys: toPublicApiKeys(state.api_keys) });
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
        { detail: "API key name is required." },
        { status: 400 }
      );
    }

    const secret = `vs_live_${crypto.randomBytes(16).toString("hex")}`;
    const prefix = secret.slice(0, 12);
    const suffix = secret.slice(-4);
    const now = new Date().toISOString();

    const record: ApiKeyRecord = {
      id: `key-${crypto.randomUUID().slice(0, 8)}`,
      name,
      prefix,
      masked: `${prefix}••••••••••••${suffix}`,
      key_hash: hashApiKey(secret),
      scope: body?.scope === "admin" ? "admin" : "evaluations:write",
      created_at: now,
      last_used_at: null,
    };

    state.api_keys.unshift(record);
    state.activity.unshift({
      id: `act-${crypto.randomUUID().slice(0, 6)}`,
      type: "key",
      title: "API key generated",
      detail: `${record.name} (${record.scope})`,
      timestamp: now,
    });
    state.activity = state.activity.slice(0, 20);
    saveWorkspaceState(state);

    const { key_hash: _omit, ...publicRecord } = record;
    return NextResponse.json(
      { api_key: publicRecord, plain_secret: secret },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { detail: "Failed to create API key." },
      { status: 400 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const state = getWorkspaceState();
  const auth = verifyApiAuth(req, state.api_keys, "admin", state.sessions);
  if (!auth.authorized) {
    return NextResponse.json({ detail: auth.reason }, { status: auth.status ?? 401 });
  }

  const id = sanitizeString(req.nextUrl.searchParams.get("id"), MAX_SHORT_LENGTH);
  if (!id) {
    return NextResponse.json(
      { detail: "Query parameter 'id' is required." },
      { status: 400 }
    );
  }
  state.api_keys = state.api_keys.filter((k) => k.id !== id);
  saveWorkspaceState(state);
  return NextResponse.json({ api_keys: toPublicApiKeys(state.api_keys) });
}
