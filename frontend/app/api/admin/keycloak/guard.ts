import { getToken } from "next-auth/jwt";
import { NextResponse, type NextRequest } from "next/server";
import { getAuthCookieConfig } from "@/services/auth-service/auth-config";
import { getServerAuthEnv } from "@/services/auth-service/env.server";
import { KeycloakAdminError } from "@/services/keycloak-admin/client";
import type { ApplicationRole } from "@/shared/constants/roles";

export async function requireSystemAdminApi(
  request: NextRequest,
): Promise<{ subject: string } | NextResponse> {
  const env = getServerAuthEnv();
  const cookieCfg = getAuthCookieConfig();

  const token = await getToken({
    req: request,
    secret: env.authSecret,
    secureCookie: cookieCfg.useSecureCookies,
    salt: cookieCfg.sessionTokenName,
  });

  if (!token || !token.sub || token.error === "RefreshAccessTokenError") {
    return NextResponse.json(
      { detail: "Authentication required." },
      { status: 401 },
    );
  }

  const roles = (
    Array.isArray(token.roles) ? token.roles : []
  ) as ApplicationRole[];
  if (!roles.includes("SYSTEM_ADMIN")) {
    return NextResponse.json(
      { detail: "SYSTEM_ADMIN role is required." },
      { status: 403 },
    );
  }

  return { subject: token.sub };
}

export function handleKeycloakAdminError(error: unknown): NextResponse {
  if (error instanceof KeycloakAdminError) {
    return NextResponse.json(
      {
        errorCode: error.code,
        detail: error.message,
      },
      { status: error.status },
    );
  }
  return NextResponse.json(
    {
      errorCode: "KEYCLOAK_ADMIN_UNEXPECTED_ERROR",
      detail: "Unexpected error communicating with Keycloak Admin API.",
    },
    { status: 500 },
  );
}

