-- Standalone PostgreSQL role and database bootstrap script for Asset-ERP.
-- Replace placeholder passwords before executing outside Docker initialization.

CREATE USER asset_service_user WITH PASSWORD 'REPLACE_FROM_ENV';
CREATE USER maintenance_service_user WITH PASSWORD 'REPLACE_FROM_ENV';
CREATE USER reporting_service_user WITH PASSWORD 'REPLACE_FROM_ENV';
CREATE USER keycloak_user WITH PASSWORD 'REPLACE_FROM_ENV';

CREATE DATABASE asset_db OWNER asset_service_user;
CREATE DATABASE maintenance_db OWNER maintenance_service_user;
CREATE DATABASE reporting_db OWNER reporting_service_user;
CREATE DATABASE keycloak_db OWNER keycloak_user;

REVOKE ALL ON DATABASE asset_db FROM PUBLIC;
REVOKE ALL ON DATABASE maintenance_db FROM PUBLIC;
REVOKE ALL ON DATABASE reporting_db FROM PUBLIC;
REVOKE ALL ON DATABASE keycloak_db FROM PUBLIC;

