import { NextResponse, type NextRequest } from "next/server";
import { isSameOriginMutation } from "@/services/auth-service/csrf";
import {
  clearAuthSessionCookies,
  forceRefreshServerAccessToken,
  persistRefreshedSessionCookie,
} from "@/services/auth-service/session";

/**
 * Lightweight session keep-alive & token-refresh endpoint called every 15s
 * by the browser while the user is actively interacting with the dashboard.
 * Never returns tokens to client-side JavaScript.
 */
export async function POST(request: NextRequest) {
  if (!isSameOriginMutation(request)) {
    return NextResponse.json(
      { detail: "Cross-origin state-changing request was blocked." },
      { status: 403 },
    );
  }

  const tokenState = await forceRefreshServerAccessToken(request);
  if (tokenState.expired || !tokenState.accessToken || !tokenState.refreshedJwt) {
    const res = NextResponse.json(
      { ok: false, expired: true },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
    clearAuthSessionCookies(res, request);
    return res;
  }

  const res = NextResponse.json(
    {
      ok: true,
      expiresAt: tokenState.refreshedJwt.expiresAt ?? null,
    },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
  await persistRefreshedSessionCookie(res, tokenState.refreshedJwt, request);
  return res;
}

