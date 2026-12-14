# Session and Token Management

## 1. Selected Library & Session Architecture

- **Library:** `next-auth@5.0.0-beta.32` (Auth.js v5) with `@auth/core` (`oauth4webapi`) Keycloak OIDC provider.
- **Model:** Encrypted stateless HTTP-only JWE session cookie + Next.js Backend-for-Frontend (BFF) proxy (`/api/gateway/[...path]`).
- **Storage Guarantee:** Access tokens, refresh tokens, and ID tokens reside exclusively inside the Auth.js encrypted server-decoded JWE cookie (`authjs.session-token` or `__Secure-authjs.session-token`). They are **never** serialized into `session()` for React Client Components, **never** placed in `localStorage` or `sessionStorage`, and **never** logged.

## 2. Cookie Security Strategy

Configured in `frontend/services/auth-service/auth-config.ts` (`getAuthCookieConfig()`):

- `HttpOnly`: Enabled on all auth cookies (`sessionToken`, `csrfToken`, `callbackUrl`, `pkceCodeVerifier`, `state`, `nonce`) — inaccessible to browser JavaScript.
- `SameSite`: `"lax"` — supports top-level OIDC redirects from Keycloak while protecting state-changing endpoints against third-party CSRF.
- `Secure` & Cookie Prefix: Determined from `AUTH_URL.startsWith("https://")`. When HTTPS is enabled in production, `__Secure-` / `__Host-` prefixes and `secure: true` activate automatically while preserving local HTTP `http://localhost:3000` compatibility.
- **Session Lifetime:** `8 * 60 * 60` seconds (`28,800s` max age), while Keycloak access tokens refresh automatically ahead of expiration.

## 3. Access Token Handling

- Initial login exchanges the OAuth 2.0 Authorization Code + PKCE (`S256`) verifier cleanly via Keycloak's `token_endpoint` using `token_endpoint_auth_method: "none"` (`asset-erp-web` public client).
- Client browser calls in `frontend/services/api-client.ts` target same-origin `/api/gateway`, routing through `frontend/app/api/gateway/[...path]/route.ts`:
  1. Validates target path begins strictly with `/api/v1/` (rejects path traversal and non-API routes).
  2. Checks `Origin` on state-changing requests (`POST`, `PUT`, `PATCH`, `DELETE`).
  3. Reads the sealed server JWT via `resolveServerAccessToken`, decrypts `accessToken`, strips browser `Cookie` headers, and forwards `Authorization: Bearer <access_token>` to `API_BASE_URL` (`http://localhost:8080`).

## 4. Refresh Token Rotation & Single-Flight Concurrency

Implemented in `frontend/services/auth-service/token-refresh.ts`:

- **Buffer Threshold:** `TOKEN_REFRESH_BUFFER_SECONDS = 60` proactively refreshes access tokens within 60 seconds of `expiresAt`.
- **Single-Flight Concurrency Guard:** Concurrent server renders or parallel BFF API calls referencing the same `(sub, refreshToken)` share a single in-flight Promise (`inFlightRefreshes`), preventing parallel refresh races that invalidate rotated Keycloak refresh tokens.
- **Cookie Persistence:** Whenever `/api/gateway/[...path]` renews a token, `persistRefreshedSessionCookie` seals and writes the updated `Set-Cookie` header back to the browser so rotated refresh tokens are preserved.
- **Refresh Failure Termination:** When Keycloak rejects a refresh token (`invalid_grant`, expired SSO session, network error), `accessToken` and `refreshToken` are wiped immediately, `error: "RefreshAccessTokenError"` is recorded, `proxy.ts` / BFF routes return `401` / clear session cookies, and the user is redirected to `/login?error=SessionExpired`.

## 5. Logout Behavior (Local + Keycloak RP-Initiated SSO)

1. User triggers `LogoutButton` (`frontend/features/authentication/components/logout-button.tsx`) and confirms in the dialog.
2. Client sends a same-origin `POST /api/auth/keycloak-logout`.
3. Server clears Auth.js session cookies (`Max-Age=0`), constructs `${KEYCLOAK_ISSUER_URL}/protocol/openid-connect/logout` with `client_id`, `id_token_hint`, and `post_logout_redirect_uri=http://localhost:3000/login?loggedOut=1`, and returns `{ logoutUrl }`.
4. Browser navigates to `logoutUrl`, terminating Keycloak's SSO session before returning to `/login?loggedOut=1`.

## 6. Error Handling Strategy

- **HTTP `401` (`UNAUTHENTICATED`):** BFF attempts one forced token refresh retry; if still `401`, clears cookies and `apiClient` dispatches a single redirect to `/login?error=SessionExpired&callbackUrl=...` (loop-guarded).
- **HTTP `403` (`ACCESS_DENIED`):** Preserves the authenticated session, does NOT clear cookies or log out, and throws normalized `ApiClientError` (`403`) to display contextual feedback.
- **HTTP `503` (`SERVICE_UNAVAILABLE`):** Normalized without exposing internal URLs, tokens, or stack traces.

