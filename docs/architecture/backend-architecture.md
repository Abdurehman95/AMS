# Asset-ERP Backend Architecture

## 1. System Topology

```mermaid
flowchart LR
    Client["Client / Web App"] -->|"Bearer JWT"| GW["api-gateway :8080"]
    KC["Keycloak :8180 / :8080\n(realm: asset-erp)"] -.->|"OIDC / JWKS"| GW
    KC -.->|"OIDC / JWKS"| AS
    KC -.->|"OIDC / JWKS"| MS
    KC -.->|"OIDC / JWKS"| RS

    EUREKA["discovery-server :8761\n(Eureka Registry)"]
    GW <-->|"Service Discovery"| EUREKA
    AS <-->|"Register / Fetch"| EUREKA
    MS <-->|"Register / Fetch"| EUREKA
    RS <-->|"Register / Fetch"| EUREKA

    GW -->|"/api/v1/assets/**, assignments, transfers,\ndisposals, receiving, categories, departments"| AS["asset-service :8081"]
    GW -->|"/api/v1/maintenance/**"| MS["maintenance-service :8082"]
    GW -->|"/api/v1/reports/**, /api/v1/audit/**"| RS["reporting-service :8083"]

    MS -->|"REST /internal/v1/assets/**"| AS
    RS -->|"REST /internal/v1/reporting/**"| AS
    RS -->|"REST /internal/v1/reporting/maintenance*"| MS
    AS -->|"REST /internal/v1/audit/events"| RS
    MS -->|"REST /internal/v1/audit/events"| RS

    AS --> ADB[("PostgreSQL\nasset_db")]
    MS --> MDB[("PostgreSQL\nmaintenance_db")]
    RS --> RDB[("PostgreSQL\nreporting_db")]
```

## 2. Service Boundaries & Ownership

Strict database-per-service isolation is enforced across all modules (`ddl-auto: validate`, `open-in-view: false`, Flyway-managed DDL):

1. **`asset-service` (`asset_db`)**
   - Owns reference & user metadata (`departments`, `asset_categories`, `user_accounts`), receiving & qualification (`receiving_records`, `received_items`), asset registry & local document files (`assets`, `asset_documents`), custodian assignments (`asset_assignments` with partial unique active index `uq_asset_assignments_one_active`), inter-department transfers (`asset_transfer_requests`), condition/lifecycle history (`asset_condition_history`), and asset disposal (`asset_disposal_requests`, `disposal_records`).
   - Does **not** expose any hard `DELETE /api/v1/assets/{id}` endpoint; retirement occurs solely through disposal completion (`DISPOSED`).

2. **`maintenance-service` (`maintenance_db`)**
   - Owns **internal workshop maintenance only** (`maintenance_requests`, `maintenance_inspections`, `maintenance_diagnoses`, `maintenance_approvals`, `maintenance_work_records`, `spare_parts`, `maintenance_material_usage`).
   - Does not access `asset_db` directly; validates asset eligibility and triggers asset status transitions (`IN_MAINTENANCE` / `ACTIVE`) via HTTP calls to `asset-service`'s `/internal/v1/assets/**` endpoints forwarding caller authorization & correlation headers.

3. **`reporting-service` (`reporting_db`)**
   - Owns report execution history (`report_records`) and centralized immutable audit logging (`audit_logs` with `JSONB details`).
   - Aggregates operational datasets on demand from `asset-service` (`/internal/v1/reporting/**`) and `maintenance-service` (`/internal/v1/reporting/maintenance*`) and redacts sensitive fields when storing audit events.

See [service-ownership-matrix.md](service-ownership-matrix.md) and [database-architecture.md](database-architecture.md) for table-level ERDs and ownership rules.

## 3. Security, Correlation & Error Handling

- **Authentication & RBAC:** All business services and `api-gateway` act as stateless OAuth2 JWT resource servers backed by Keycloak realm `asset-erp`. Realm roles (`SYSTEM_ADMIN`, `STORE_OFFICER`, `ASSET_OFFICER`, `DEPARTMENT_CUSTODIAN`, `WORKSHOP_TECHNICIAN`, `AUTHORIZED_MANAGER`, `AUDITOR`, `INTERNAL_SERVICE`) are mapped via `KeycloakRealmRoleConverter` to `ROLE_<NAME>` Spring Security authorities and enforced with `@PreAuthorize`.
- **Correlation Tracking:** `CorrelationIdGatewayFilter` (gateway) and `CorrelationIdFilter` (servlet services) propagate and populate `X-Correlation-Id` across HTTP hops and SLF4J MDC.
- **Unified Error Format:** `GlobalExceptionHandler`, `RestAuthenticationEntryPoint`, and `RestAccessDeniedHandler` emit flat RFC 9457 `application/problem+json` payloads containing top-level `type`, `title`, `status`, `detail`, `instance`, `errorCode`, `correlationId`, and `timestamp` fields (with optional `fieldErrors` on validation failures). Downstream `404` / `403` errors encountered during cross-service calls are propagated faithfully rather than masked as `503`.

## 4. Infrastructure Components

- **Eureka Discovery (`discovery-server`):** Service registry on port `8761`.
- **API Gateway (`api-gateway`):** Reactive WebFlux gateway on port `8080` routing `/api/v1/**` traffic to Eureka-registered services (`lb://ASSET-SERVICE`, `lb://MAINTENANCE-SERVICE`, `lb://REPORTING-SERVICE`) while stripping inbound `Cookie` headers.
- **Database Provisioning:** [01-create-databases.sh](../../backend/infrastructure/docker/postgres/init/01-create-databases.sh) provisions isolated PostgreSQL roles and databases (`asset_db`, `maintenance_db`, `reporting_db`, `keycloak_db`) with `PUBLIC` privileges revoked.

