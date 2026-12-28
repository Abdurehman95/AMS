import { NextResponse, type NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";
import { getAuthCookieConfig } from "@/services/auth-service/auth-config";
import { isSameOriginMutation } from "@/services/auth-service/csrf";
import { getServerAuthEnv } from "@/services/auth-service/env.server";
import { buildKeycloakOidcConfig } from "@/services/auth-service/keycloak.config";
import {
  buildKeycloakLogoutUrl,
  clearAuthSessionCookies,
} from "@/services/auth-service/session";

async function revokeRefreshTokenBestEffort(refreshToken?: string | null): Promise<void> {
  if (!refreshToken) return;
  try {
    const env = getServerAuthEnv();
    const oidc = buildKeycloakOidcConfig({
      url: env.keycloakUrl,
      realm: env.keycloakRealm,
      clientId: env.keycloakClientId,
      issuer: env.keycloakIssuerUrl,
    });
    const revokeUrl = oidc.tokenEndpoint.replace(/\/token$/, "/revoke");
    const body = new URLSearchParams({
      client_id: env.keycloakClientId,
      token: refreshToken,
      token_type_hint: "refresh_token",
    });
    if (env.keycloakClientSecret) {
      body.set("client_secret", env.keycloakClientSecret);
    }
    await fetch(revokeUrl, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
      cache: "no-store",
      signal: AbortSignal.timeout(5_000),
    });
  } catch {
    // Best-effort revocation; cookies are still cleared and RP-initiated logout URL returned.
  }
}

export async function POST(request: NextRequest) {
  if (!isSameOriginMutation(request)) {
    return NextResponse.json(
      {
        title: "Cross-origin logout blocked",
        status: 403,
        errorCode: "ACCESS_DENIED",
      },
      { status: 403 },
    );
  }

  const env = getServerAuthEnv();
  const cookieCfg = getAuthCookieConfig();

  const token = await getToken({
    req: request,
    secret: env.authSecret,
    secureCookie: cookieCfg.useSecureCookies,
    salt: cookieCfg.sessionTokenName,
  });

  if (typeof token?.refreshToken === "string") {
    await revokeRefreshTokenBestEffort(token.refreshToken);
  }

  const logoutUrl = buildKeycloakLogoutUrl(token?.idToken ?? null);
  const response = NextResponse.json({
    logoutUrl,
    keycloakLogoutRedirect: true,
  });

  clearAuthSessionCookies(response, request);
  return response;
}
