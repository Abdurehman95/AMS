# Asset-ERP Frontend Architecture

## 1. Architectural Pattern
The frontend uses a **feature-sliced layered architecture** built on **Next.js App Router (`frontend/app/`)**, separating routing, business entities, user features, multi-step processes, backend API clients, reusable UI infrastructure, and dashboard widgets.

## 2. Layer Responsibilities & Dependency Flow
- **`app/`**: Routing, layouts, root providers (`AppProviders`), `(auth)` login route, `(dashboard)` role workspace routes (`/admin`, `/store`, `/assets`, `/custodian`, `/maintenance`, `/manager`, `/auditor`), and `not-found.tsx`. Contains minimal composition only — no business or API logic.
- **`widgets/`**: Reusable dashboard summary sections (`dashboard-stats/`, `asset-summary/`, `maintenance-summary/`, `recent-activities/`, `pending-approvals/`, `charts/`).
- **`processes/`**: Multi-step cross-feature workflows (`asset-registration/`, `asset-assignment/`, `asset-transfer/`, `maintenance-lifecycle/`, `approval-workflow/`).
- **`features/`**: Self-contained user capabilities (`authentication/`, `asset-registration/`, `asset-management/`, `asset-assignment/`, `asset-transfer/`, `asset-disposal/`, `maintenance-requests/`, `maintenance-work-orders/`, `approvals/`, `reporting/`).
- **`entities/`**: Frontend API-facing TypeScript domain models (`asset/`, `department/`, `employee/`, `assignment/`, `transfer/`, `maintenance/`, `approval/`) mirroring backend response DTOs and enums without copying backend JPA internals.
- **`services/`**: Single centralized Axios client (`api-client.ts`) and typed service clients (`asset-service/`, `maintenance-service/`, `reporting-service/`, `auth-service/`), plus canonical envelope types (`types/api.types.ts`).
- **`shared/` & `components/`**: Application-wide providers (`QueryProvider`, `AppProviders`), role/env constants (`constants/roles.ts`, `constants/env.ts`), shared layout components (`PlaceholderPageShell`), and `shadcn/ui` primitives (`components/ui/{button,card,badge}.tsx`).

## 3. API Communication & Error Handling
- All requests target `NEXT_PUBLIC_API_BASE_URL` (`http://localhost:8080`, `api-gateway`) — never direct microservice ports (`8081`–`8083`) or PostgreSQL (`5432`).
- `apiClient` attaches a unique `X-Correlation-Id` UUID header (matching backend `CorrelationIdGatewayFilter` and `CorrelationIdFilter`) and injects `Authorization: Bearer <token>` via `registerAccessTokenProvider(...)` when authenticated (P2).
- Error responses are normalized from RFC 9457 `ProblemDetail` payloads (`status`, `title`, `detail`, `errorCode`, `correlationId`, `fieldErrors`) into `ApiClientError`.

## 4. State Management Strategy
- **Server state:** `@tanstack/react-query` (`QueryProvider`, `staleTime: 30_000`, `retry: 1`, `refetchOnWindowFocus: false`).
- **Form state:** `react-hook-form` + `zod` (`@hookform/resolvers`).
- **Auth session state:** Prepared for P2 Keycloak PKCE (`S256`) session integration in `features/authentication/` and `proxy.ts`.

