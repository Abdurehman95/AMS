import { frontendEnv } from "@/shared/constants/env";

export interface KeycloakOidcConfig {
  url: string;
  realm: string;
  clientId: string;
  issuer: string;
  authorizationEndpoint: string;
  tokenEndpoint: string;
  logoutEndpoint: string;
  jwksUri: string;
  pkceMethod: "S256";
}

export function getKeycloakOidcConfig(): KeycloakOidcConfig {
  const baseRealmUrl = `${frontendEnv.keycloakUrl}/realms/${frontendEnv.keycloakRealm}`;
  return {
    url: frontendEnv.keycloakUrl,
    realm: frontendEnv.keycloakRealm,
    clientId: frontendEnv.keycloakClientId,
    issuer: baseRealmUrl,
    authorizationEndpoint: `${baseRealmUrl}/protocol/openid-connect/auth`,
    tokenEndpoint: `${baseRealmUrl}/protocol/openid-connect/token`,
    logoutEndpoint: `${baseRealmUrl}/protocol/openid-connect/logout`,
    jwksUri: `${baseRealmUrl}/protocol/openid-connect/certs`,
    pkceMethod: "S256",
  };
}

