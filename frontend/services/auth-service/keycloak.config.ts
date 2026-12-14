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

export function buildKeycloakOidcConfig(params: {
  url: string;
  realm: string;
  clientId: string;
  issuer?: string;
}): KeycloakOidcConfig {
  const cleanUrl = params.url.replace(/\/+$/, "");
  const cleanIssuer = (
    params.issuer ?? `${cleanUrl}/realms/${params.realm}`
  ).replace(/\/+$/, "");

  return {
    url: cleanUrl,
    realm: params.realm,
    clientId: params.clientId,
    issuer: cleanIssuer,
    authorizationEndpoint: `${cleanIssuer}/protocol/openid-connect/auth`,
    tokenEndpoint: `${cleanIssuer}/protocol/openid-connect/token`,
    logoutEndpoint: `${cleanIssuer}/protocol/openid-connect/logout`,
    jwksUri: `${cleanIssuer}/protocol/openid-connect/certs`,
    pkceMethod: "S256",
  };
}

export function getKeycloakOidcConfig(): KeycloakOidcConfig {
  return buildKeycloakOidcConfig({
    url: frontendEnv.keycloakUrl,
    realm: frontendEnv.keycloakRealm,
    clientId: frontendEnv.keycloakClientId,
  });
}
