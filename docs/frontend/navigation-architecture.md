# Asset-ERP Navigation Architecture

## 1. Centralized Configuration (`frontend/shared/constants/navigation.ts`)
Navigation groups and items are declared in `NAVIGATION_GROUPS`:

| Group | Item Label | Route | Allowed Backend Roles |
| --- | --- | --- | --- |
| Asset Operations | Store & Receiving | `/store` | `STORE_OFFICER`, `SYSTEM_ADMIN` |
| Asset Operations | Fixed Assets | `/assets` | `ASSET_OFFICER`, `SYSTEM_ADMIN` |
| Asset Operations | Custodian Desk | `/custodian` | `DEPARTMENT_CUSTODIAN` |
| Workshop & Approvals | Internal Workshop | `/maintenance` | `WORKSHOP_TECHNICIAN`, `ASSET_OFFICER`, `SYSTEM_ADMIN` |
| Workshop & Approvals | Approvals & Summary | `/manager` | `AUTHORIZED_MANAGER`, `SYSTEM_ADMIN` |
| Governance & System | Audit & Reports | `/auditor` | `AUDITOR`, `AUTHORIZED_MANAGER`, `ASSET_OFFICER`, `SYSTEM_ADMIN` |
| Governance & System | Administration | `/admin` | `SYSTEM_ADMIN` |

## 2. Role Filtering & P2 Readiness
- `getNavigationForRoles(roles: readonly ApplicationRole[])` filters items using actual backend roles discovered in P0 and removes empty groups. Multi-role users automatically receive merged access to all permitted routes.
- Hiding navigation items is strictly a UX concern; backend `@PreAuthorize` checks remain authoritative.
- During P1, `AppShell` infers a preview role from the current route (or uses the header's **P1 Fixture** Role Preview selector) without introducing fake authentication. In P2, `AppShell` will receive authenticated `realm_access.roles` from Keycloak.

