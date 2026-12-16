import { NextResponse, type NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";
import { getAuthCookieConfig } from "@/services/auth-service/auth-config";
import { getServerAuthEnv } from "@/services/auth-service/env.server";
import {
  buildKeycloakLogoutUrl,
  clearAuthSessionCookies,
} from "@/services/auth-service/session";

function isValidSameOriginPost(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  if (!origin) {
    return true;
  }

  try {
    const requestOrigin = request.nextUrl.origin;
    const configuredOrigin = new URL(getServerAuthEnv().appUrl).origin;
    return origin === requestOrigin || origin === configuredOrigin;
  } catch {
    return false;
  }
}

export async function POST(request: NextRequest) {
  if (!isValidSameOriginPost(request)) {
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

  const logoutUrl = buildKeycloakLogoutUrl(token?.idToken ?? null);
  const response = NextResponse.json({
    logoutUrl,
    keycloakLogoutRedirect: true,
  });

  clearAuthSessionCookies(response, request);
  return response;
}

