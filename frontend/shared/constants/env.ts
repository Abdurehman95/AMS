export const frontendEnv = {
  appUrl: process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
  apiBaseUrl:
    process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8080",
  keycloakUrl:
    process.env.NEXT_PUBLIC_KEYCLOAK_URL ?? "http://localhost:8180",
  keycloakRealm:
    process.env.NEXT_PUBLIC_KEYCLOAK_REALM ?? "asset-erp",
  keycloakClientId:
    process.env.NEXT_PUBLIC_KEYCLOAK_CLIENT_ID ?? "asset-erp-web",
} as const;
