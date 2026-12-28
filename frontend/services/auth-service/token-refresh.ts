import { createHash } from "node:crypto";
import type { JWT } from "next-auth/jwt";
import {
  extractRealmRolesFromJwt,
  parseJwtClaims,
} from "@/features/authentication/utils/roles";
import { getServerAuthEnv } from "@/services/auth-service/env.server";
import { buildKeycloakOidcConfig } from "@/services/auth-service/keycloak.config";
import { resolveBackendAccessFromToken } from "@/services/auth-service/resolve-backend-access";

const TOKEN_REFRESH_BUFFER_SECONDS = 60;
const REFRESH_GRACE_TTL_MS = 30_000;
const MAX_GRACE_CACHE_ENTRIES = 256;

interface KeycloakTokenResponse {
  access_token: string;
  refresh_token?: string;
  id_token?: string;
  expires_in?: number;
  error?: string;
}

const inFlightRefreshes = new Map<string, Promise<JWT>>();
const recentlyRefreshedTokens = new Map<
  string,
  { token: JWT; expiresAtMs: number }
>();

function pruneGraceCache(nowMs: number): void {
  for (const [key, entry] of recentlyRefreshedTokens.entries()) {
    if (nowMs >= entry.expiresAtMs) {
      recentlyRefreshedTokens.delete(key);
    }
  }
  while (recentlyRefreshedTokens.size > MAX_GRACE_CACHE_ENTRIES) {
    const oldestKey = recentlyRefreshedTokens.keys().next().value;
    if (!oldestKey) break;
    recentlyRefreshedTokens.delete(oldestKey);
  }
}

export function isAccessTokenExpiringSoon(
  expiresAt?: number,
  nowSeconds = Math.floor(Date.now() / 1000),
): boolean {
  if (!expiresAt || !Number.isFinite(expiresAt)) {
    return true;
  }
  return nowSeconds >= expiresAt - TOKEN_REFRESH_BUFFER_SECONDS;
}

async function performKeycloakRefresh(token: JWT): Promise<JWT> {
  if (!token.refreshToken) {
    return {
      ...token,
      accessToken: undefined,
      refreshToken: undefined,
      error: "RefreshAccessTokenError",
    };
  }

  const env = getServerAuthEnv();
  const oidc = buildKeycloakOidcConfig({
    url: env.keycloakUrl,
    realm: env.keycloakRealm,
    clientId: env.keycloakClientId,
    issuer: env.keycloakIssuerUrl,
  });

  const body = new URLSearchParams({
    grant_type: "refresh_token",
    client_id: env.keycloakClientId,
    refresh_token: token.refreshToken,
  });

  if (env.keycloakClientSecret) {
    body.set("client_secret", env.keycloakClientSecret);
  }

  try {
    const response = await fetch(oidc.tokenEndpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: body.toString(),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });

    const data = (await response.json()) as Partial<KeycloakTokenResponse>;
    if (!response.ok || !data.access_token) {
      return {
        ...token,
        accessToken: undefined,
        refreshToken: undefined,
        expiresAt: 0,
        error: "RefreshAccessTokenError",
      };
    }

    const nowSeconds = Math.floor(Date.now() / 1000);
    const expiresIn =
      typeof data.expires_in === "number" && data.expires_in > 0
        ? data.expires_in
        : 300;
    const updatedRoles = extractRealmRolesFromJwt(data.access_token);
    const refreshedClaims = parseJwtClaims(data.id_token ?? data.access_token);
    const backendAccess = await resolveBackendAccessFromToken(data.access_token);

    return {
      ...token,
      name:
        typeof refreshedClaims?.name === "string"
          ? refreshedClaims.name
          : token.name,
      email:
        typeof refreshedClaims?.email === "string"
          ? refreshedClaims.email
          : token.email,
      preferredUsername:
        typeof refreshedClaims?.preferred_username === "string"
          ? refreshedClaims.preferred_username
          : token.preferredUsername,
      accessToken: data.access_token,
      refreshToken: data.refresh_token ?? token.refreshToken,
      idToken: data.id_token ?? token.idToken,
      expiresAt: nowSeconds + expiresIn,
      roles: backendAccess?.roles.length
        ? backendAccess.roles
        : updatedRoles.length > 0
          ? updatedRoles
          : token.roles ?? [],
      assignedRoles: backendAccess?.assignedRoles ?? token.assignedRoles,
      permissions: backendAccess?.permissions ?? token.permissions,
      error: undefined,
    };
  } catch {
    return {
      ...token,
      accessToken: undefined,
      refreshToken: undefined,
      expiresAt: 0,
      error: "RefreshAccessTokenError",
    };
  }
}

/**
 * Single-flight refresh helper respecting Keycloak refresh-token rotation.
 * Concurrent calls referencing the same refresh token share one network exchange,
 * and a short grace cache prevents staggered parallel dashboard requests from
 * replaying an already-rotated single-use refresh token.
 */
export async function refreshKeycloakAccessToken(token: JWT): Promise<JWT> {
  const tokenFingerprint = token.refreshToken
    ? createHash("sha256").update(token.refreshToken).digest("hex").slice(0, 24)
    : "none";
  const flightKey = `${token.sub ?? "anon"}:${tokenFingerprint}`;

  const nowMs = Date.now();
  pruneGraceCache(nowMs);
  const cached = recentlyRefreshedTokens.get(flightKey);
  if (cached && nowMs < cached.expiresAtMs && cached.token.accessToken) {
    return cached.token;
  }

  const existing = inFlightRefreshes.get(flightKey);
  if (existing) {
    return existing;
  }

  const refreshPromise = performKeycloakRefresh(token)
    .then((result) => {
      if (result.accessToken && result.error !== "RefreshAccessTokenError") {
        recentlyRefreshedTokens.set(flightKey, {
          token: result,
          expiresAtMs: Date.now() + REFRESH_GRACE_TTL_MS,
        });
      }
      return result;
    })
    .finally(() => {
      inFlightRefreshes.delete(flightKey);
    });
  inFlightRefreshes.set(flightKey, refreshPromise);
  return refreshPromise;
}

export function resetInFlightRefreshesForTest(): void {
  inFlightRefreshes.clear();
  recentlyRefreshedTokens.clear();
}

