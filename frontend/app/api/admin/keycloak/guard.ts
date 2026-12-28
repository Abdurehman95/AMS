import { NextResponse, type NextRequest } from "next/server";
import {
  clearAuthSessionCookies,
  resolveServerAccessToken,
} from "@/services/auth-service/session";
import { KeycloakAdminError } from "@/services/keycloak-admin/client";
import type { ApplicationRole } from "@/shared/constants/roles";

export async function requireSystemAdminApi(
  request: NextRequest,
): Promise<{ subject: string; accessToken: string } | NextResponse> {
  const tokenState = await resolveServerAccessToken(request);
  const token = tokenState.jwt;

  if (tokenState.expired || !tokenState.accessToken || !token?.sub) {
    const res = NextResponse.json(
      { detail: "Authentication required." },
      { status: 401 },
    );
    clearAuthSessionCookies(res, request);
    return res;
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

  return { subject: token.sub, accessToken: tokenState.accessToken };
}

export function handleKeycloakAdminError(error: unknown): NextResponse {
  if (error instanceof KeycloakAdminError) {
    return NextResponse.json(
      {
        errorCode: error.code,
        detail: error.status >= 500
          ? "Keycloak administration request failed."
          : error.message,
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
