# Asset-ERP Database Architecture

## 1. Logical Database Separation

| Service | Database | Username | Migration Path |
|---|---|---|---|
| `asset-service` | `asset_db` | `asset_service_user` | `services/asset-service/src/main/resources/db/migration` |
| `maintenance-service` | `maintenance_db` | `maintenance_service_user` | `services/maintenance-service/src/main/resources/db/migration` |
| `reporting-service` | `reporting_db` | `reporting_service_user` | `services/reporting-service/src/main/resources/db/migration` |
| `keycloak` | `keycloak_db` | `keycloak_user` | Managed by Keycloak |

## 2. Isolation & Integrity Guarantees

1. **No cross-service foreign keys:** `maintenance_requests.asset_id` is an external `BIGINT` identifier validated via `asset-service` internal APIs.
2. **Database-enforced invariants:**
   - Unique `assets.asset_tag` (`uk_assets_asset_tag`) and `assets.received_item_id` (`uk_assets_received_item`).
   - Partial unique index `uq_asset_assignments_one_active` ensuring at most one `PENDING_CONFIRMATION` or `ACTIVE` assignment per asset.
   - `ck_transfer_departments_differ` preventing same-department transfer requests.
   - `uk_disposal_records_asset` and `uk_disposal_records_request` preventing duplicate disposal completion.
   - `ck_spare_parts_available` ensuring spare part stock never goes negative.
   - `ON DELETE RESTRICT` across all operational history foreign keys so historical records cannot be cascade-deleted.
3. **Schema management:** Flyway executes versioned SQL migrations; Hibernate runs strictly in `ddl-auto: validate` mode with `open-in-view: false`.

## 3. ER Diagrams

- [asset-service-erd.mmd](./diagrams/asset-service-erd.mmd)
- [maintenance-service-erd.mmd](./diagrams/maintenance-service-erd.mmd)
- [reporting-service-erd.mmd](./diagrams/reporting-service-erd.mmd)

