import { cache } from "react";
import { redirect } from "next/navigation";
import { encode, getToken, type JWT } from "next-auth/jwt";
import { connection, type NextRequest, type NextResponse } from "next/server";
import type { AppSession } from "@/features/authentication/types/auth.types";
import { sanitizeRedirectPath } from "@/features/authentication/utils/redirect";
import { hasAnyRole } from "@/features/authentication/utils/roles";
import {
  auth,
  getAuthCookieConfig,
} from "@/services/auth-service/auth-config";
import { getServerAuthEnv } from "@/services/auth-service/env.server";
import { buildKeycloakOidcConfig } from "@/services/auth-service/keycloak.config";
import {
  isAccessTokenExpiringSoon,
  refreshKeycloakAccessToken,
} from "@/services/auth-service/token-refresh";
import type { ApplicationRole } from "@/shared/constants/roles";

export const getServerSession = cache(async (): Promise<AppSession | null> => {
  await connection();
  const session = await auth();
  if (!session || !session.user?.id || session.error === "RefreshAccessTokenError") {
    return null;
  }

  return {
    user: {
      id: session.user.id,
      name: session.user.name ?? null,
      username: session.user.username ?? null,
      email: session.user.email ?? null,
      roles: session.user.roles ?? [],
      assignedRoles: session.user.assignedRoles,
      permissions: session.user.permissions,
    },
    expires: session.expires,
    error: session.error,
  };
});

/**
 * Enforces an authenticated session inside Server Components / Layouts.
 * Redirects unauthenticated or expired sessions cleanly to `/login`.
 */
export async function requireAuthenticatedSession(
  callbackPath?: string,
): Promise<AppSession> {
  const session = await getServerSession();
  if (!session) {
    const safeCallback = sanitizeRedirectPath(callbackPath, "");
    const target = safeCallback
      ? `/login?callbackUrl=${encodeURIComponent(safeCallback)}`
      : "/login";
    redirect(target);
  }
  return session;
}

/**
 * Enforces server-side page authorization inside route pages as defense in depth
 * alongside `proxy.ts` and backend Spring Security `@PreAuthorize`.
 */
export async function requireAuthorizedRoles(
  allowedRoles: readonly ApplicationRole[],
  currentPath?: string,
): Promise<AppSession> {
  const session = await requireAuthenticatedSession(currentPath);
  if (!hasAnyRole(session.user.roles, allowedRoles)) {
    const reason =
      session.user.roles.length === 0 ? "no_role" : "forbidden";
    redirect(`/unauthorized?reason=${reason}`);
  }
  return session;
}

export interface ServerAccessTokenResult {
  accessToken: string | null;
  jwt?: JWT | null;
  refreshedJwt: JWT | null;
  expired: boolean;
}

/**
 * Extracts and, when nearing expiry, refreshes the server-side Keycloak access token
 * from the encrypted Auth.js session cookie without ever exposing it to browser JS.
 */
export async function resolveServerAccessToken(
  request: NextRequest,
): Promise<ServerAccessTokenResult> {
  const env = getServerAuthEnv();
  const cookieCfg = getAuthCookieConfig();

  const token = await getToken({
    req: request,
    secret: env.authSecret,
    secureCookie: cookieCfg.useSecureCookies,
    salt: cookieCfg.sessionTokenName,
  });

  if (!token || !token.sub || token.error === "RefreshAccessTokenError") {
    return { accessToken: null, jwt: null, refreshedJwt: null, expired: true };
  }

  if (!isAccessTokenExpiringSoon(token.expiresAt) && token.accessToken) {
    return {
      accessToken: token.accessToken,
      jwt: token,
      refreshedJwt: null,
      expired: false,
    };
  }

  const refreshed = await refreshKeycloakAccessToken(token);
  if (refreshed.error === "RefreshAccessTokenError" || !refreshed.accessToken) {
    return { accessToken: null, jwt: null, refreshedJwt: null, expired: true };
  }

  return {
    accessToken: refreshed.accessToken,
    jwt: refreshed,
    refreshedJwt: refreshed,
    expired: false,
  };
}

export async function forceRefreshServerAccessToken(
  request: NextRequest,
): Promise<ServerAccessTokenResult> {
  const env = getServerAuthEnv();
  const cookieCfg = getAuthCookieConfig();

  const token = await getToken({
    req: request,
    secret: env.authSecret,
    secureCookie: cookieCfg.useSecureCookies,
    salt: cookieCfg.sessionTokenName,
  });

  if (!token || !token.refreshToken) {
    return { accessToken: null, jwt: null, refreshedJwt: null, expired: true };
  }

  const refreshed = await refreshKeycloakAccessToken(token);
  if (refreshed.error === "RefreshAccessTokenError" || !refreshed.accessToken) {
    return { accessToken: null, jwt: null, refreshedJwt: null, expired: true };
  }

  return {
    accessToken: refreshed.accessToken,
    jwt: refreshed,
    refreshedJwt: refreshed,
    expired: false,
  };
}

const MAX_COOKIE_CHUNK_BYTES = 3800;

export async function persistRefreshedSessionCookie(
  response: NextResponse | Response,
  jwtPayload: JWT,
  request?: NextRequest,
): Promise<void> {
  const env = getServerAuthEnv();
  const cookieCfg = getAuthCookieConfig();

  const sealed = await encode({
    token: jwtPayload,
    secret: env.authSecret,
    salt: cookieCfg.sessionTokenName,
    maxAge: 8 * 60 * 60,
  });

  if (!("cookies" in response) || typeof response.cookies?.set !== "function") {
    return;
  }

  const baseName = cookieCfg.sessionTokenName;
  const baseOptions = {
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    secure: cookieCfg.useSecureCookies,
  };

  // Determine how many existing chunk cookies need clearing if payload shrank.
  let maxExistingChunks = 0;
  if (request) {
    const chunkPrefix = `${baseName}.`;
    for (const c of request.cookies.getAll()) {
      if (c.name.startsWith(chunkPrefix)) {
        const idx = Number(c.name.slice(chunkPrefix.length));
        if (Number.isInteger(idx) && idx >= maxExistingChunks) {
          maxExistingChunks = idx + 1;
        }
      }
    }
  }

  if (sealed.length <= MAX_COOKIE_CHUNK_BYTES) {
    response.cookies.set(baseName, sealed, {
      ...baseOptions,
      maxAge: 8 * 60 * 60,
    });
    for (let i = 0; i < Math.max(maxExistingChunks, 4); i++) {
      if (request || i < maxExistingChunks) {
        response.cookies.set(`${baseName}.${i}`, "", {
          ...baseOptions,
          maxAge: 0,
        });
      }
    }
    return;
  }

  // Split large sealed JWTs into Auth.js-compatible .0, .1, ... chunks so browsers never drop them.
  response.cookies.set(baseName, "", { ...baseOptions, maxAge: 0 });
  const chunkCount = Math.ceil(sealed.length / MAX_COOKIE_CHUNK_BYTES);
  for (let i = 0; i < chunkCount; i++) {
    const slice = sealed.slice(
      i * MAX_COOKIE_CHUNK_BYTES,
      (i + 1) * MAX_COOKIE_CHUNK_BYTES,
    );
    response.cookies.set(`${baseName}.${i}`, slice, {
      ...baseOptions,
      maxAge: 8 * 60 * 60,
    });
  }
  for (let i = chunkCount; i < maxExistingChunks; i++) {
    response.cookies.set(`${baseName}.${i}`, "", {
      ...baseOptions,
      maxAge: 0,
    });
  }
}

export function clearAuthSessionCookies(
  response: NextResponse,
  request?: NextRequest,
): void {
  const cookieCfg = getAuthCookieConfig();
  const cookieNames = new Set<string>([
    cookieCfg.sessionTokenName,
    "authjs.session-token",
    "__Secure-authjs.session-token",
    cookieCfg.callbackUrlName,
    cookieCfg.csrfTokenName,
  ]);

  if (request) {
    for (const cookie of request.cookies.getAll()) {
      if (
        cookie.name.startsWith("authjs.") ||
        cookie.name.startsWith("__Secure-authjs.") ||
        cookie.name.startsWith("__Host-authjs.")
      ) {
        cookieNames.add(cookie.name);
      }
    }
  }

  for (const name of cookieNames) {
    response.cookies.set(name, "", {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      secure:
        name.startsWith("__Secure-") || name.startsWith("__Host-")
          ? true
          : cookieCfg.useSecureCookies,
      maxAge: 0,
    });
  }
}

export function buildKeycloakLogoutUrl(idTokenHint?: string | null): string {
  const env = getServerAuthEnv();
  const oidc = buildKeycloakOidcConfig({
    url: env.keycloakUrl,
    realm: env.keycloakRealm,
    clientId: env.keycloakClientId,
    issuer: env.keycloakIssuerUrl,
  });

  const logoutUrl = new URL(oidc.logoutEndpoint);
  logoutUrl.searchParams.set("client_id", env.keycloakClientId);
  logoutUrl.searchParams.set(
    "post_logout_redirect_uri",
    `${env.appUrl}/login?loggedOut=1`,
  );

  if (idTokenHint) {
    logoutUrl.searchParams.set("id_token_hint", idTokenHint);
  }

  return logoutUrl.toString();
}

