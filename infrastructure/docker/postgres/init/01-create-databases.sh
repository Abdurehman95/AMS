#!/bin/bash
set -euo pipefail

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "postgres" \
  -v asset_pw="$ASSET_DB_PASSWORD" \
  -v maint_pw="$MAINTENANCE_DB_PASSWORD" \
  -v report_pw="$REPORTING_DB_PASSWORD" \
  -v kc_pw="$KEYCLOAK_DB_PASSWORD" <<'EOSQL'
CREATE USER asset_service_user WITH PASSWORD :'asset_pw';
CREATE USER maintenance_service_user WITH PASSWORD :'maint_pw';
CREATE USER reporting_service_user WITH PASSWORD :'report_pw';
CREATE USER keycloak_user WITH PASSWORD :'kc_pw';

CREATE DATABASE asset_db OWNER asset_service_user;
CREATE DATABASE maintenance_db OWNER maintenance_service_user;
CREATE DATABASE reporting_db OWNER reporting_service_user;
CREATE DATABASE keycloak_db OWNER keycloak_user;

REVOKE ALL ON DATABASE asset_db FROM PUBLIC;
REVOKE ALL ON DATABASE maintenance_db FROM PUBLIC;
REVOKE ALL ON DATABASE reporting_db FROM PUBLIC;
REVOKE ALL ON DATABASE keycloak_db FROM PUBLIC;
EOSQL

