# Database Setup & Inspection

## 1. Isolation Model
PostgreSQL 16 (`asset-erp-postgres`) runs four dedicated databases initialized by [01-create-databases.sh](../../backend/infrastructure/docker/postgres/init/01-create-databases.sh) (with standalone SQL reference in [create-databases.sql](../../backend/infrastructure/scripts/create-databases.sql)):

| Database | Owner User | Service | Flyway Migrations |
| --- | --- | --- | --- |
| `asset_db` | `asset_service_user` | `asset-service` | `V1`–`V6` |
| `maintenance_db` | `maintenance_service_user` | `maintenance-service` | `V1`–`V4` |
| `reporting_db` | `reporting_service_user` | `reporting-service` | `V1`–`V2` |
| `keycloak_db` | `keycloak_user` | `keycloak` | Managed by Keycloak |

`PUBLIC` access is revoked on all four databases, and `ddl-auto: validate` + `open-in-view: false` are enforced across all services.

## 2. Inspecting Tables via `docker exec`
Application tables live inside `asset_db`, `maintenance_db`, and `reporting_db` (not the default `postgres` database):

```bash
docker exec -it asset-erp-postgres psql -U asset_service_user -d asset_db -c "\dt"
docker exec -it asset-erp-postgres psql -U maintenance_service_user -d maintenance_db -c "\dt"
docker exec -it asset-erp-postgres psql -U reporting_service_user -d reporting_db -c "\dt"
```

Describe any table structure with `\d <table_name>`, e.g.:
```bash
docker exec -it asset-erp-postgres psql -U asset_service_user -d asset_db -c "\d assets"
```

## 3. Connecting from Desktop Tools (DBeaver / pgAdmin Desktop)
- **Host:** `127.0.0.1` *(avoids Windows IPv6 `[::1]` relay collisions)*
- **Port:** `5432`
- **Database:** `asset_db`, `maintenance_db`, or `reporting_db`
- **Username:** `asset_erp_admin` *(superuser)* or the per-database owner user above
- **Password:** matching value from `.env` (`CHANGE_ME_LOCAL` in `.env.example`)

## 4. Browser UI via pgAdmin (`http://localhost:5050`)
`compose.yaml` includes **pgAdmin 4** pre-configured with [servers.json](../../backend/infrastructure/docker/pgadmin/servers.json):

1. Open **`http://localhost:5050/`** in your browser.
2. Sign in with `PGADMIN_DEFAULT_EMAIL` and `PGADMIN_DEFAULT_PASSWORD` from `.env` (default local email: `admin@asseterp.com`).
3. Expand **Servers -> Asset-ERP -> Asset-ERP PostgreSQL** and enter the `POSTGRES_PASSWORD` from `.env` (`123456` / `CHANGE_ME_LOCAL`).
4. Expand **Databases -> `asset_db` / `maintenance_db` / `reporting_db` -> Schemas -> public -> Tables** to view table structures and query data.

