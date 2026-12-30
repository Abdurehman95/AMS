import { CredentialsSignin } from "next-auth";
import {
  extractRealmRolesFromClaims,
  parseJwtClaims,
} from "@/features/authentication/utils/roles";
import { getServerAuthEnv } from "@/services/auth-service/env.server";
import { buildKeycloakOidcConfig } from "@/services/auth-service/keycloak.config";
import {
  clearLoginFailures,
  isLoginTemporarilyLocked,
  recordFailedLoginAttempt,
} from "@/services/auth-service/login-throttle";
import { resolveBackendAccessFromToken } from "@/services/auth-service/resolve-backend-access";
import type { ApplicationRole } from "@/shared/constants/roles";

export class InvalidCredentialsSignInError extends CredentialsSignin {
  code = "InvalidCredentials";
}

export class AccountSetupRequiredSignInError extends CredentialsSignin {
  code = "AccountSetupRequired";
}

export class AccountTemporarilyLockedSignInError extends CredentialsSignin {
  code = "AccountTemporarilyLocked";
}

export class KeycloakUnavailableSignInError extends CredentialsSignin {
  code = "KeycloakUnavailable";
}

export interface CredentialAuthenticatedPayload {
  id: string;
  name: string | null;
  username: string;
  email: string | null;
  roles: ApplicationRole[];
  assignedRoles: string[];
  permissions?: string[];
  accessToken: string;
  refreshToken?: string;
  idToken?: string;
  expiresAt: number;
}

/**
 * Exchanges username & password server-side against Keycloak `asset-erp` realm's
 * OpenID Connect token endpoint so credentials never touch browser storage and the
 * resulting session holds authentic Keycloak JWT tokens + realm roles.
 *
 * Keycloak Brute Force Detection remains authoritative for existing accounts;
 * login-throttle supplements protection for unknown usernames and lockout UX.
 */
export async function authenticateWithKeycloakCredentials(
  rawUsername: unknown,
  rawPassword: unknown,
  options?: { clientIp?: string | null },
): Promise<CredentialAuthenticatedPayload> {
  const username = typeof rawUsername === "string" ? rawUsername.trim() : "";
  const password = typeof rawPassword === "string" ? rawPassword : "";
  const clientIp = options?.clientIp ?? null;

  if (!username || !password) {
    throw new InvalidCredentialsSignInError();
  }

  if (isLoginTemporarilyLocked(username, clientIp)) {
    throw new AccountTemporarilyLockedSignInError();
  }

  const env = getServerAuthEnv();
  const oidc = buildKeycloakOidcConfig({
    url: env.keycloakUrl,
    realm: env.keycloakRealm,
    clientId: env.keycloakClientId,
    issuer: env.keycloakIssuerUrl,
  });

  const body = new URLSearchParams({
    grant_type: "password",
    client_id: env.keycloakClientId,
    scope: "openid profile email",
    username,
    password,
  });
  if (env.keycloakClientSecret) {
    body.set("client_secret", env.keycloakClientSecret);
  }

  let response: Response;
  try {
    response = await fetch(oidc.tokenEndpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: body.toString(),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    throw new KeycloakUnavailableSignInError();
  }

  if (!response.ok) {
    if (response.status >= 500) {
      throw new KeycloakUnavailableSignInError();
    }
    const errPayload = (await response.json().catch(() => ({}))) as {
      error_description?: string;
    };
    const description =
      typeof errPayload.error_description === "string"
        ? errPayload.error_description.toLowerCase()
        : "";
    if (description.includes("account is not fully set up")) {
      throw new AccountSetupRequiredSignInError();
    }
    if (
      description.includes("temporarily disabled") ||
      description.includes("account disabled")
    ) {
      throw new AccountTemporarilyLockedSignInError();
    }
    const throttleResult = recordFailedLoginAttempt(username, clientIp);
    if (throttleResult.locked) {
      throw new AccountTemporarilyLockedSignInError();
    }
    throw new InvalidCredentialsSignInError();
  }

  const tokenData = (await response.json().catch(() => ({}))) as {
    access_token?: string;
    refresh_token?: string;
    id_token?: string;
    expires_in?: number;
  };

  if (!tokenData.access_token) {
    throw new InvalidCredentialsSignInError();
  }

  clearLoginFailures(username, clientIp);

  const claims = parseJwtClaims(tokenData.access_token);
  const sub =
    typeof claims?.sub === "string" && claims.sub.trim()
      ? claims.sub.trim()
      : username;
  const preferredUsername =
    typeof claims?.preferred_username === "string"
      ? claims.preferred_username
      : username;
  const name =
    typeof claims?.name === "string" ? claims.name : preferredUsername;
  const email = typeof claims?.email === "string" ? claims.email : null;

  const realmRoles = extractRealmRolesFromClaims(claims);
  const rawRealmAccess = claims?.realm_access as { roles?: unknown } | undefined;
  const rawRoles = Array.isArray(rawRealmAccess?.roles)
    ? rawRealmAccess.roles.filter((r): r is string => typeof r === "string")
    : [];

  const backendAccess = await resolveBackendAccessFromToken(
    tokenData.access_token,
  );
  const resolvedRoles = backendAccess?.roles.length
    ? backendAccess.roles
    : realmRoles;

  const expiresIn =
    typeof tokenData.expires_in === "number" && tokenData.expires_in > 0
      ? tokenData.expires_in
      : 300;

  return {
    id: sub,
    name,
    username: preferredUsername,
    email,
    roles: resolvedRoles,
    assignedRoles: backendAccess?.assignedRoles ?? rawRoles,
    permissions: backendAccess?.permissions,
    accessToken: tokenData.access_token,
    refreshToken: tokenData.refresh_token,
    idToken: tokenData.id_token,
    expiresAt: Math.floor(Date.now() / 1000) + expiresIn,
  };
}
