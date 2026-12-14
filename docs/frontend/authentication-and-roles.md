# Authentication & Role Matrix

## 1. Keycloak Configuration (`backend/infrastructure/docker/keycloak/asset-erp-realm.json`)
- **Realm:** `asset-erp` (`enabled: true`, `registrationAllowed: false`, `sslRequired: "external"`)
- **Frontend OIDC Client (`asset-erp-web`):**
  - `publicClient: true` (no client secret)
  - `standardFlowEnabled: true` (Authorization Code flow)
  - `pkce.code.challenge.method: "S256"`
  - `directAccessGrantsEnabled: false`, `implicitFlowEnabled: false`
  - `redirectUris: ["http://localhost:3000/*"]`
  - `webOrigins: ["http://localhost:3000"]`
- **Token Issuer:** `http://localhost:8180/realms/asset-erp` (host/Docker config aligned via `KC_HOSTNAME=http://localhost:8180`)
- **Role Claim Mapping (`KeycloakRealmRoleConverter.java`):** Reads `realm_access.roles` from the JWT and prefixes each role with `ROLE_` (`ROLE_ASSET_OFFICER`, etc.). Principal name is `sub` (falling back to `preferred_username`).

## 2. Gateway & Service Security Behavior
- **Public paths:** `/actuator/health`, `/actuator/health/**`, `/v3/api-docs/**`, `/swagger-ui/**`, `/swagger-ui.html`.
- **Protected paths:** All `/api/v1/**` routes require a valid Bearer JWT (`401 UNAUTHENTICATED` on missing/invalid token, `403 ACCESS_DENIED` on insufficient `@PreAuthorize` role).
- **Stateless sessions:** CSRF disabled; `SessionCreationPolicy.STATELESS` on all three resource servers; Gateway strips inbound `Cookie` headers via `RemoveRequestHeader=Cookie`.

## 3. Verified Role-Permission Matrix (From Controller `@PreAuthorize` Annotations)

| Capability | `SYSTEM_ADMIN` | `STORE_OFFICER` | `ASSET_OFFICER` | `DEPARTMENT_CUSTODIAN` | `WORKSHOP_TECHNICIAN` | `AUTHORIZED_MANAGER` | `AUDITOR` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Read assets, categories, departments, documents, condition history | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| Create/update departments & categories | Yes | No | Yes | No | No | No | No |
| Deactivate departments & categories | Yes | No | No | No | No | No | No |
| Create receiving records / add received items | No | Yes | No | No | No | No | No |
| Verify received items | No | Yes | Yes | No | No | No | No |
| Qualify received items & register/update assets & upload docs | No | No | Yes | No | No | No | No |
| Create/end assignments | No | No | Yes | No | No | No | No |
| View `my-pending` assignments & confirm custody | No | No | No | Yes | No | No | No |
| Submit transfer request | No | No | Yes | Yes | No | No | No |
| Approve/reject transfer or disposal or maintenance | No | No | No | No | No | Yes *(non-self)* | No |
| Process approved transfer | No | No | Yes | No | No | No | No |
| Confirm transfer physical receipt | No | No | No | Yes | No | No | No |
| Create/submit/complete disposal requests | No | No | Yes | No | No | No | No |
| Update asset condition history | No | No | Yes | No | Yes | No | No |
| Create maintenance request | No | No | Yes | Yes | No | No | No |
| Assign workshop technician | No | No | Yes | No | No | No | No |
| Submit maintenance for approval / update status | No | No | Yes | No | Yes | No | No |
| Record inspection, diagnosis, work record, materials, complete | No | No | No | No | Yes | No | No |
| Create spare parts | Yes | Yes | No | No | Yes | No | No |
| View inventory reports | Yes | Yes | Yes | No | No | Yes | Yes |
| View executive management summary | Yes | No | No | No | No | Yes | Yes |
| View audit logs (`/api/v1/audit/logs`) | Yes | No | Yes | No | No | Yes | Yes |
| View user audit trail (`/api/v1/audit/users/{userId}`) | Yes | No | No | No | No | Yes | Yes |

## 4. Implemented P2 Integration Summary

1. **Keycloak OIDC PKCE (`S256`):** Implemented via `next-auth@5.0.0-beta.32` (`Auth.js v5` Keycloak provider configured in `frontend/services/auth-service/auth-config.ts` with `token_endpoint_auth_method: "none"` for public client `asset-erp-web` and checks `["pkce", "state", "nonce"]`).
2. **Server-Side Route & Boundary Guards:**
   - `frontend/proxy.ts` enforces session presence and role authorization on `/admin`, `/store`, `/assets`, `/custodian`, `/maintenance`, `/manager`, and `/auditor`.
   - `frontend/app/(dashboard)/layout.tsx` and each role page invoke `requireAuthenticatedSession()` / `requireAuthorizedRoles(...)` inside Server Components.
   - Multi-role landing redirection runs through `/post-login` using `ROLE_LANDING_PRIORITY`.
3. **Authoritative Backend Enforcement:** API Gateway and downstream Spring Security resource servers validate Bearer JWTs attached exclusively on the server via Next.js BFF route `/api/gateway/[...path]` and enforce `@PreAuthorize` rules on every `/api/v1/**` call.


