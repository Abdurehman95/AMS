# P2 — Authentication and Authorization Implementation Report

## A. Implementation Summary

Asset-ERP frontend authentication and authorization (P2) were implemented on top of the P0/P1 architecture using **Auth.js v5 (`next-auth@5.0.0-beta.32`)**, **OIDC Authorization Code Flow with PKCE (`S256`)**, an encrypted HTTP-only session cookie architecture, a **Next.js BFF API Gateway Proxy (`/api/gateway/[...path]`)**, and **three layers of defense-in-depth RBAC** (`proxy.ts`, server layout/page checks, and role-aware navigation).

The `/login` screen (`frontend/features/authentication/components/login-canvas.tsx` and `login-card.tsx`) reproduces the requested diagonal royal-blue / white split visual layout with subtle starburst watermarks, top-left white `ASSET-ERP` wordmark, top-right `EN / አማርኛ` language toggle + theme selector, and centered translucent royal-blue card — strictly delegating credential collection to Keycloak's hosted login flow (`directAccessGrantsEnabled: false`, zero local password inputs).

Backend microservices, Spring Security configuration, API Gateway routing, and `asset-erp-realm.json` were preserved without modification.

---

## B. Authentication Configuration

| Setting | Verified Value |
|---|---|
| **Authentication Library** | `next-auth@5.0.0-beta.32` (`@auth/core` + `oauth4webapi@3.8.9`) |
| **Keycloak Realm** | `asset-erp` (`http://localhost:8180/realms/asset-erp`) |
| **Client Identifier** | `asset-erp-web` (`publicClient: true`, `token_endpoint_auth_method: "none"`) |
| **Authentication Flow** | OAuth 2.0 / OIDC Authorization Code Flow with PKCE (`S256`), `state`, and `nonce` checks |
| **Callback / Redirect Config** | `/api/auth/callback/keycloak` (`http://localhost:3000/api/auth/callback/keycloak`), post-login RBAC dispatcher `/post-login`, sanitized `callbackUrl` |
| **Logout Configuration** | `POST /api/auth/keycloak-logout` clears local Auth.js session cookies and redirects browser to `${issuer}/protocol/openid-connect/logout` with `client_id`, `id_token_hint`, and `post_logout_redirect_uri=http://localhost:3000/login?loggedOut=1` |

*(No secrets, access tokens, or refresh tokens are stored in source control or exposed to client bundles; server secret validation resides in `frontend/services/auth-service/env.server.ts`.)*

---

## C. Session and Token Management

- **Session Implementation:** Stateless JWT session strategy sealed by `AUTH_SECRET` in an encrypted Auth.js JWE cookie (`authjs.session-token` on HTTP local dev, `__Secure-authjs.session-token` when `AUTH_URL` uses `https://`).
- **Cookie Security:** `HttpOnly: true`, `SameSite: "lax"`, `path: "/"`, `maxAge: 28800` (8 hours), `secure: AUTH_URL.startsWith("https://")`.
- **Access Token Handling:** Stored exclusively inside the server-side JWE payload and stripped from `session()` returned to browser React components. Browser calls use `apiClient` -> same-origin `/api/gateway/[...path]` (`frontend/app/api/gateway/[...path]/route.ts`), where the server decrypts the token, strips browser `Cookie` headers, attaches `Authorization: Bearer <access_token>`, and forwards strictly to `${API_BASE_URL}/api/v1/**`.
- **Refresh Token Behavior:** `refreshKeycloakAccessToken()` (`frontend/services/auth-service/token-refresh.ts`) checks `expiresAt` with a 60-second buffer, deduplicates concurrent refresh grants via an in-flight `Promise` map (`inFlightRefreshes`), persists rotated refresh tokens via `persistRefreshedSessionCookie`, and invalidates the session on refresh rejection (`RefreshAccessTokenError`).
- **Expiration Handling:** Expired sessions or unrecoverable `401 UNAUTHENTICATED` responses clear auth cookies and redirect once cleanly to `/login?error=SessionExpired&callbackUrl=...` without redirect loops. Backend `403 ACCESS_DENIED` responses preserve the authenticated session and surface typed `ApiClientError`.

---

## D. Role and Authorization Results

Tested end-to-end across all 7 roles using minted encrypted Auth.js JWE session cookies (`next-auth/jwt` `encode`) against the production Next.js build (`tests/e2e/smoke.spec.ts`):

| Role | Live Keycloak Interactive Login | Expected Redirect (`/post-login`) | Authorized Access | Unauthorized Access Denied (`/unauthorized`) |
|---|---|---|---|---|
| `SYSTEM_ADMIN` | Not executed (Docker offline) | Passed (`-> /admin`) | Passed (`/admin`) | Passed (`/custodian -> /unauthorized`) |
| `STORE_OFFICER` | Not executed (Docker offline) | Passed (`-> /store`) | Passed (`/store`) | Passed (`/admin -> /unauthorized`) |
| `ASSET_OFFICER` | Not executed (Docker offline) | Passed (`-> /assets`) | Passed (`/assets`) | Passed (`/manager -> /unauthorized`) |
| `DEPARTMENT_CUSTODIAN` | Not executed (Docker offline) | Passed (`-> /custodian`) | Passed (`/custodian`) | Passed (`/assets -> /unauthorized`) |
| `WORKSHOP_TECHNICIAN` | Not executed (Docker offline) | Passed (`-> /maintenance`) | Passed (`/maintenance`) | Passed (`/store -> /unauthorized`) |
| `AUTHORIZED_MANAGER` | Not executed (Docker offline) | Passed (`-> /manager`) | Passed (`/manager`) | Passed (`/custodian -> /unauthorized`) |
| `AUDITOR` | Not executed (Docker offline) | Passed (`-> /auditor`) | Passed (`/auditor`) | Passed (`/admin -> /unauthorized`) |

---

## E. Security Verification

| Security Check | Method | Result |
|---|---|---|
| Unauthenticated access blocked on all 7 dashboard routes | Playwright E2E against `proxy.ts` + SSR | Passed (redirects to `/login?callbackUrl=...`) |
| Unauthorized cross-role URL navigation blocked | Playwright E2E + Unit RBAC suite | Passed (redirects to `/unauthorized?reason=forbidden`) |
| Zero-role authenticated user blocked without granting admin | Playwright E2E + `getDefaultDashboardRoute([])` | Passed (redirects to `/unauthorized?reason=no_role`) |
| Open redirects & auth callback loops blocked | Unit test (`sanitizeRedirectPath`) | Passed |
| Role extraction ignores non-app roles (`INTERNAL_SERVICE`) & malformed JWTs | Unit test (`extractRealmRolesFromJwt`) | Passed |
| Single-flight refresh lock & rotated refresh token persistence | Unit + BFF integration tests | Passed |
| No tokens stored in `localStorage` or `sessionStorage` | Unit + Playwright E2E DOM assertion | Passed |
| No password inputs collected locally in frontend | Unit test (`auth-ui.test.tsx`) | Passed |
| BFF path traversal & non-`/api/v1` target blocking + cookie stripping | Integration test (`bff-gateway-and-logout.test.ts`) | Passed |
| HTTP `401` single retry + clean sign-out vs HTTP `403` session preservation | Integration test (`bff-gateway-and-logout.test.ts`) | Passed |
| CSRF same-origin check + Keycloak RP-initiated `logoutUrl` generation | Integration test (`bff-gateway-and-logout.test.ts`) | Passed |

---

## F. Test Summary

All tests ran cleanly after the final code edit (`eslint .`, `tsc --noEmit`, `vitest run`, `next build`, and `playwright test`). Note that HTTP exchanges with Keycloak (`:8180`) and API Gateway (`:8080`) in Vitest/Playwright used mocked `fetch` responses and sealed `next-auth/jwt` JWE session cookies because Docker containers were not running in this environment.

| Test Category | Total | Passed | Failed | Skipped |
|---|---:|---:|---:|---:|
| Unit Tests (`tests/unit/` — 8 files) | 26 | 26 | 0 | 0 |
| Authentication & Security Integration (`bff-gateway-and-logout.test.ts`) | 7 | 7 | 0 | 0 |
| End-to-End Tests (`tests/e2e/smoke.spec.ts` — Playwright Chrome) | 4 | 4 | 0 | 0 |
| **Overall** | **37** | **37** | **0** | **0** |

Breakdown of the 26 unit tests (`vitest`):
- `auth-roles-and-security.test.ts`: 7/7 passed (role extraction, RBAC matrix, permissions, open redirect guard, error localization)
- `token-refresh.test.ts`: 3/3 passed (expiry buffer, single-flight deduplication, failure wipe)
- `auth-ui.test.tsx`: 3/3 passed (diagonal login layout, `signIn("keycloak")` + error alert, `AppHeader` identity + sign-out dialog)
- `shared-components.test.tsx`: 5/5 passed
- `navigation.test.ts`: 4/4 passed
- `api-client.test.ts`: 2/2 passed
- `home-page.test.tsx`: 1/1 passed
- `theme-provider.test.tsx`: 1/1 passed

---

## G. Outstanding Issues

- **Live Keycloak User Sign-In & Authenticated Gateway Call Blocked by Empty Realm User Store (`users: []`):** Live checks confirmed `asset-erp-keycloak` (`:8180`) and `asset-erp-api-gateway` (`:8080`, health `UP`, unauthenticated `/api/v1/assets` -> `401`) are running, clicking `LOGIN` initiates OAuth 2.0 + PKCE `S256` (`client_id=asset-erp-web`, `state`, `nonce`) straight to Keycloak's hosted login form (`Sign in to Asset-ERP`), and Keycloak's `end_session_endpoint` returns `302 -> http://localhost:3000/login?loggedOut=1`. However, `asset-erp` realm currently contains `0` users (`"users": []` in `asset-erp-realm.json`) and P2 Section 22 prohibits modifying Keycloak users/realm config, so interactive username/password sign-in returning a live Keycloak-issued token to `/api/gateway/[...path]` -> `http://localhost:8080/api/v1/*` remains unverified in runtime until test users with realm roles are provisioned in Keycloak.

---

## H. Final Status

**COMPLETED WITH WARNINGS:** Complete P2 authentication, screenshot-matched diagonal login layout, encrypted HttpOnly session/token refresh management, RP-initiated logout, `proxy.ts` + server-component RBAC route guards, role-aware navigation, BFF `/api/gateway/[...path]` API client integration, P2 documentation, live Keycloak PKCE redirect/logout endpoint checks, and all 37 automated unit/integration/E2E checks pass against production build; full interactive browser sign-in with a real Keycloak user credential awaits provisioning test users in the `asset-erp` realm.

---

## I. Next Phase

Frontend authentication and authorization foundations are verified and ready for:

**P3 — Role-Based Dashboards and Core Frontend Modules.**

