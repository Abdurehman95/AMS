# Asset-ERP Service Ownership Matrix

| Service | Owned Database | PostgreSQL User | Owned Tables | External References (No Cross-DB FKs) |
|---|---|---|---|---|
| `asset-service` | `asset_db` | `asset_service_user` | `user_accounts`, `departments`, `asset_categories`, `receiving_records`, `received_items`, `assets`, `asset_documents`, `asset_assignments`, `asset_transfer_requests`, `asset_condition_history`, `asset_disposal_requests`, `disposal_records` | Keycloak `sub` (`VARCHAR(100)`), emits audit events via REST to `reporting-service` |
| `maintenance-service` | `maintenance_db` | `maintenance_service_user` | `maintenance_requests`, `maintenance_inspections`, `maintenance_diagnoses`, `maintenance_approvals`, `maintenance_work_records`, `spare_parts`, `maintenance_material_usage` | `asset_id BIGINT` validated via `asset-service` internal API, Keycloak `sub`, emits audit events via REST to `reporting-service` |
| `reporting-service` | `reporting_db` | `reporting_service_user` | `report_records`, `audit_logs` | Queries `asset-service` and `maintenance-service` via REST APIs; ingests audit events via `POST /internal/v1/audit/events` |
| `keycloak` | `keycloak_db` | `keycloak_user` | Keycloak internal schema | Issues signed OIDC JWTs with `sub` and `realm_access.roles` |

