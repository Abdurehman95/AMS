# Authorization Architecture (RBAC)

## 1. Seven Interactive Application Roles

Centralized in `frontend/shared/constants/roles.ts` matching `backend/infrastructure/docker/keycloak/asset-erp-realm.json`:

| Role | Primary Workspace | Responsibility |
|---|---|---|
| `SYSTEM_ADMIN` | `/admin` | System administration, departments/categories deactivation & governance |
| `STORE_OFFICER` | `/store` | Receiving records, received items verification, spare parts creation |
| `ASSET_OFFICER` | `/assets` | Fixed asset registration, qualification, documents, assignments, transfers, disposals |
| `DEPARTMENT_CUSTODIAN` | `/custodian` | Pending custody confirmations, transfer physical receipt confirmations |
| `WORKSHOP_TECHNICIAN` | `/maintenance` | Workshop inspections, diagnoses, work records, materials, completion |
| `AUTHORIZED_MANAGER` | `/manager` | Approval/rejection decisions (transfers, maintenance, disposals) & summaries |
| `AUDITOR` | `/auditor` | Immutable audit logs, compliance trails, lifecycle reports |

*(Note: `INTERNAL_SERVICE` exists in Keycloak for backend service-to-service communication and is intentionally excluded from interactive frontend roles.)*

## 2. Role Extraction from Validated Keycloak Claims

Implemented in `frontend/features/authentication/utils/roles.ts` (`extractRealmRolesFromJwt`, `extractRealmRolesFromClaims`) mirroring backend `KeycloakRealmRoleConverter.java`:

1. Reads `realm_access.roles` from the verified Keycloak access token (fallback `id_token`).
2. Trims strings, strips optional `ROLE_` prefix, filters strictly against `APPLICATION_ROLES`, and deduplicates.
3. Missing, malformed, or unrecognized claims resolve to `[]` — **never** defaults to `SYSTEM_ADMIN` or any privileged workspace.

## 3. Centralized Permissions & Route Matrix

Centralized in `frontend/shared/constants/permissions.ts` (`ROLE_PERMISSIONS`, `PROTECTED_ROUTE_ROLES`) derived strictly from backend `@PreAuthorize` rules documented in `docs/frontend/authentication-and-roles.md`.

Reusable helpers (`features/authentication/utils/roles.ts` and `useAuthorization()` hook):
- `hasRole(roles, role)`
- `hasAnyRole(roles, requiredRoles)`
- `hasPermission(roles, permission)`
- `canAccessRoute(roles, pathname)`

## 4. Multi-Role Dashboard Landing & Open-Redirect Safety

When an authenticated user holds multiple Asset-ERP roles, `/post-login` (`frontend/app/post-login/page.tsx`) resolves their primary workspace using deterministic `ROLE_LANDING_PRIORITY`:
1. `SYSTEM_ADMIN` (`/admin`)
2. `AUTHORIZED_MANAGER` (`/manager`)
3. `ASSET_OFFICER` (`/assets`)
4. `STORE_OFFICER` (`/store`)
5. `WORKSHOP_TECHNICIAN` (`/maintenance`)
6. `DEPARTMENT_CUSTODIAN` (`/custodian`)
7. `AUDITOR` (`/auditor`)

If a validated safe relative `callbackUrl` / `next` parameter passes both `sanitizeRedirectPath` (blocking `//`, external hosts, `javascript:`, `\`, and `/api/auth` loops) AND `canAccessRoute(user.roles, targetPath)`, the user proceeds directly to that requested route; otherwise they land on their default dashboard or `/unauthorized?reason=no_role`.

## 5. Defense-in-Depth Enforcement Layers

1. **Request Proxy (`frontend/proxy.ts`):** Intercepts requests to protected prefixes (`/admin`, `/store`, `/assets`, `/custodian`, `/maintenance`, `/manager`, `/auditor`) and `/login`, checking encrypted Auth.js JWT validity and role permissions before render.
2. **Server Layout & Page Boundaries (`app/(dashboard)/layout.tsx` & each route `page.tsx`):** Invokes `requireAuthenticatedSession()` and `requireAuthorizedRoles(...)` on the server so unauthenticated or unauthorized users never trigger protected SSR content.
3. **Role-Aware Navigation (`AppShell` & `NAVIGATION_GROUPS`):** Filters sidebar items and header workspace links using `getNavigationForRoles(session.user.roles)`.
4. **Authoritative Backend Security:** API Gateway and downstream Spring Security resource servers validate Bearer JWT signatures via Keycloak JWKS and enforce `@PreAuthorize` rules on every `/api/v1/**` request.

