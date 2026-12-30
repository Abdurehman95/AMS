import { NextResponse, type NextRequest } from "next/server";
import { isSameOriginMutation } from "@/services/auth-service/csrf";
import {
  clearAuthSessionCookies,
  persistRefreshedSessionCookie,
  resolveServerAccessToken,
} from "@/services/auth-service/session";

/**
 * Lightweight session keep-alive & token-refresh endpoint called every 15s
 * by the browser while the user is actively interacting with the dashboard.
 * Exchanges the rotating Keycloak refresh token only when the access token is
 * nearing expiry (preventing single-use refresh-token reuse races).
 * Never returns tokens to client-side JavaScript.
 */
export async function POST(request: NextRequest) {
  if (!isSameOriginMutation(request)) {
    return NextResponse.json(
      { detail: "Cross-origin state-changing request was blocked." },
      { status: 403 },
    );
  }

  const tokenState = await resolveServerAccessToken(request);
  if (tokenState.expired || !tokenState.accessToken) {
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
      refreshed: Boolean(tokenState.refreshedJwt),
      expiresAt: (tokenState.refreshedJwt ?? tokenState.jwt)?.expiresAt ?? null,
    },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
  if (tokenState.refreshedJwt) {
    await persistRefreshedSessionCookie(res, tokenState.refreshedJwt, request);
  }
  return res;
}

