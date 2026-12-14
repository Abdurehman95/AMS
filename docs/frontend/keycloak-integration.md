# Keycloak Integration & Authentication Discovery Report

## 1. Pre-Implementation Discovery (Verified Repository Facts)

This section documents the exact Keycloak, API Gateway, and microservice security settings inspected prior to implementing P2. No configuration values were guessed or invented, and the existing backend and realm definitions were left unmodified.

| Property | Verified Value | Source |
|---|---|---|
| **Keycloak URL** | `http://localhost:8180` | `compose.yaml` (`ports: "8180:8080"`, `KC_HOSTNAME: http://localhost:8180`), `frontend/.env.example` |
| **Keycloak Version** | `26.0.7` (`quay.io/keycloak/keycloak:26.0.7`) | `compose.yaml` |
| **Realm** | `asset-erp` (`enabled: true`, `registrationAllowed: false`, `sslRequired: "external"`) | `backend/infrastructure/docker/keycloak/asset-erp-realm.json` |
| **Frontend Client ID** | `asset-erp-web` (`enabled: true`, `protocol: "openid-connect"`) | `backend/infrastructure/docker/keycloak/asset-erp-realm.json` |
| **Client Type** | **Public OIDC client** (`publicClient: true`, no `client_secret`) | `backend/infrastructure/docker/keycloak/asset-erp-realm.json` |
| **Authentication Flow** | **OAuth 2.0 / OIDC Authorization Code Flow with PKCE `S256`** (`standardFlowEnabled: true`, `pkce.code.challenge.method: "S256"`, `directAccessGrantsEnabled: false`, `implicitFlowEnabled: false`) | `backend/infrastructure/docker/keycloak/asset-erp-realm.json` |
| **Valid Redirect URIs** | `["http://localhost:3000/*"]` | `backend/infrastructure/docker/keycloak/asset-erp-realm.json` |
| **Web Origins** | `["http://localhost:3000"]` | `backend/infrastructure/docker/keycloak/asset-erp-realm.json` |
| **Post-Logout Redirect Behavior** | Falls back to `redirectUris` (`http://localhost:3000/*`) in Keycloak 26 when `post.logout.redirect.uris` is not overridden; RP-initiated logout via `id_token_hint` + `post_logout_redirect_uri=http://localhost:3000/login` | `backend/infrastructure/docker/keycloak/asset-erp-realm.json` |
| **JWT Issuer (`iss`)** | `http://localhost:8180/realms/asset-erp` | `backend/api-gateway/src/main/resources/application.yml`, `asset/maintenance/reporting application.yml` |
| **JWT Audience (`aud`)** | No custom audience validator configured on Spring Security resource servers; default Spring `JwtIssuerValidator` (`iss` + signature via JWKS + `exp`/`nbf`) applies | `GatewaySecurityConfig.java`, `SecurityConfig.java` across all services |
| **Role Claim Location** | `realm_access.roles` (top-level object claim inside Keycloak JWT / ID token or access token) | `KeycloakRealmRoleConverter.java` |
| **Backend Role Mapping** | Reads `realm_access.roles`, trims non-empty strings, prefixes `ROLE_` if missing (`SimpleGrantedAuthority`). Principal name uses `sub` with fallback to `preferred_username`. | `KeycloakRealmRoleConverter.java` |
| **Realm Roles Defined** | `SYSTEM_ADMIN`, `STORE_OFFICER`, `ASSET_OFFICER`, `DEPARTMENT_CUSTODIAN`, `WORKSHOP_TECHNICIAN`, `AUTHORIZED_MANAGER`, `AUDITOR`, plus `INTERNAL_SERVICE` (service-to-service only) | `backend/infrastructure/docker/keycloak/asset-erp-realm.json` |
| **Token Expiration Behavior** | Uses Keycloak realm defaults (no explicit override in `asset-erp-realm.json`; default standard access token lifespan in Keycloak is 300s with SSO session idle/max defaults). Refresh tokens are issued under standard Authorization Code flow (`openid` scope). | `backend/infrastructure/docker/keycloak/asset-erp-realm.json` |
| **Backend API Gateway & CORS** | `http://localhost:8080` routes `/api/v1/**`; `RemoveRequestHeader=Cookie`; **no CORS headers configured** for browser origin `http://localhost:3000`; RFC 9457 `application/problem+json` on `401`/`403` | `GatewaySecurityConfig.java`, `backend/api-gateway/src/main/resources/application.yml` |
| **Pre-seeded Realm Users** | `"users": []` (empty — local test users must be provisioned in Keycloak at `http://localhost:8180` if testing live interactively) | `backend/infrastructure/docker/keycloak/asset-erp-realm.json` |

---

## 2. Architecture & Library Selection

### Authentication Library
- **Library Installed:** `next-auth@5.0.0-beta.32` (Auth.js v5 with `@auth/core` and `oauth4webapi@3.8.9`), explicitly supporting Next.js `16.x` and React `19.x` (`frontend/package.json`).
- **Configured Provider (`frontend/services/auth-service/auth-config.ts`):** Built-in `Keycloak` OIDC provider with `clientId: "asset-erp-web"`, `token_endpoint_auth_method: "none"`, `issuer: "http://localhost:8180/realms/asset-erp"`, and `checks: ["pkce", "state", "nonce"]`.
- **Important Flow Constraint:** Because `directAccessGrantsEnabled` is `false` in `asset-erp-realm.json`, Resource Owner Password Grant (collecting user passwords directly inside Asset-ERP) is both disallowed by P2 requirements and disabled in Keycloak. Authentication uses the **Authorization Code + PKCE (`S256`)** redirect flow via Keycloak's hosted login page.

### BFF API Gateway Integration
- Because `api-gateway` (`http://localhost:8080`) has no browser CORS policy for `http://localhost:3000` and strips inbound cookies (`RemoveRequestHeader=Cookie`), Asset-ERP uses an encrypted server-side HttpOnly session cookie combined with a **Next.js BFF Route Handler (`/api/gateway/[...path]`)**:
  - Client components call `/api/gateway/...` on the same origin (`:3000`).
  - The BFF route reads the server-side session, validates an active access token (refreshing when near expiry via single-flight renewal), attaches `Authorization: Bearer <access_token>`, and forwards strictly to the configured `API_BASE_URL` (`/api/v1/**` paths only).
  - Neither access tokens nor refresh tokens are persisted in `localStorage` or `sessionStorage`.

---

## 3. Environment Configuration

Use `frontend/.env.local` (excluded from Git via `.gitignore`) modeled on `frontend/.env.example`:

- `AUTH_SECRET`: Server-only random secret (`>= 32` characters, e.g., `openssl rand -base64 32` or Node `crypto.randomBytes(32).toString('base64')`) used to sign/encrypt the server-managed HttpOnly session cookie.
- `AUTH_URL` / `NEXT_PUBLIC_APP_URL`: `http://localhost:3000`
- `KEYCLOAK_URL` / `NEXT_PUBLIC_KEYCLOAK_URL`: `http://localhost:8180`
- `KEYCLOAK_REALM` / `NEXT_PUBLIC_KEYCLOAK_REALM`: `asset-erp`
- `KEYCLOAK_CLIENT_ID` / `NEXT_PUBLIC_KEYCLOAK_CLIENT_ID`: `asset-erp-web`
- `API_BASE_URL` / `NEXT_PUBLIC_API_BASE_URL`: `http://localhost:8080`
- No `KEYCLOAK_CLIENT_SECRET` is required for `asset-erp-web` because `publicClient: true` is configured in `asset-erp-realm.json` (and confidential credentials must never be prefixed with `NEXT_PUBLIC_`).

---

## 4. Redirect & Logout Configuration

- **Login Redirect URI:** `http://localhost:3000/api/auth/callback/keycloak` (matches `redirectUris: ["http://localhost:3000/*"]`).
- **Logout Flow:**
  1. User confirms sign-out in header account menu (`LogoutButton`).
  2. Frontend invokes sign-out route (`/api/auth/keycloak-logout`), which clears the encrypted HttpOnly session cookie locally AND builds the validated Keycloak RP-initiated logout URL (`${issuer}/protocol/openid-connect/logout` with `client_id`, optional `id_token_hint`, and `post_logout_redirect_uri=http://localhost:3000/login`).
  3. Keycloak terminates its SSO session and redirects back to `/login?loggedOut=1`.
- **No Keycloak realm changes required:** Existing `redirectUris: ["http://localhost:3000/*"]` and `webOrigins: ["http://localhost:3000"]` already cover `/api/auth/callback/keycloak` and `/login`.
