export interface ServerAuthEnv {
  appUrl: string;
  apiBaseUrl: string;
  keycloakUrl: string;
  keycloakRealm: string;
  keycloakIssuerUrl: string;
  keycloakClientId: string;
  keycloakClientSecret: string;
  authSecret: string;
}

const MIN_SECRET_LENGTH = 32;

function isNextBuildPhase(): boolean {
  return process.env.NEXT_PHASE === "phase-production-build";
}

function resolveRequiredAuthSecret(): string {
  const secret =
    process.env.AUTH_SECRET?.trim() ??
    process.env.NEXTAUTH_SECRET?.trim() ??
    "";

  if (!secret || secret.startsWith("REPLACE_WITH_")) {
    if (isNextBuildPhase() || process.env.VITEST === "true") {
      return "build-or-test-placeholder-secret-not-for-production-32bytes";
    }
    throw new Error(
      "Missing or placeholder AUTH_SECRET environment variable. Generate a secure secret with `openssl rand -base64 32` and set AUTH_SECRET in frontend/.env.local.",
    );
  }

  if (secret.length < MIN_SECRET_LENGTH && process.env.NODE_ENV === "production" && !isNextBuildPhase()) {
    throw new Error(
      `AUTH_SECRET must be at least ${MIN_SECRET_LENGTH} characters in production.`,
    );
  }

  return secret;
}

function normalizeUrl(raw: string, envName: string): string {
  try {
    const parsed = new URL(raw);
    return parsed.toString().replace(/\/+$/, "");
  } catch {
    throw new Error(`Invalid ${envName} URL configured: "${raw}".`);
  }
}

export function getServerAuthEnv(): ServerAuthEnv {
  const keycloakUrl = normalizeUrl(
    process.env.KEYCLOAK_URL ??
      process.env.NEXT_PUBLIC_KEYCLOAK_URL ??
      "http://localhost:8180",
    "KEYCLOAK_URL",
  );
  const keycloakRealm = (
    process.env.KEYCLOAK_REALM ??
    process.env.NEXT_PUBLIC_KEYCLOAK_REALM ??
    "asset-erp"
  ).trim();
  if (!keycloakRealm) {
    throw new Error("KEYCLOAK_REALM cannot be empty.");
  }

  const keycloakIssuerUrl = normalizeUrl(
    process.env.KEYCLOAK_ISSUER_URL ??
      `${keycloakUrl}/realms/${keycloakRealm}`,
    "KEYCLOAK_ISSUER_URL",
  );

  const keycloakClientId = (
    process.env.KEYCLOAK_CLIENT_ID ??
    process.env.NEXT_PUBLIC_KEYCLOAK_CLIENT_ID ??
    "asset-erp-web"
  ).trim();
  if (!keycloakClientId) {
    throw new Error("KEYCLOAK_CLIENT_ID cannot be empty.");
  }

  const appUrl = normalizeUrl(
    process.env.AUTH_URL ??
      process.env.NEXT_PUBLIC_APP_URL ??
      "http://localhost:3000",
    "AUTH_URL",
  );

  const apiBaseUrl = normalizeUrl(
    process.env.API_BASE_URL ??
      process.env.NEXT_PUBLIC_API_BASE_URL ??
      "http://localhost:8080",
    "API_BASE_URL",
  );

  return {
    appUrl,
    apiBaseUrl,
    keycloakUrl,
    keycloakRealm,
    keycloakIssuerUrl,
    keycloakClientId,
    keycloakClientSecret: process.env.KEYCLOAK_CLIENT_SECRET?.trim() ?? "",
    authSecret: resolveRequiredAuthSecret(),
  };
}

