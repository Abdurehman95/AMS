#!/usr/bin/env bash
set -euo pipefail

check_url() {
  local name="$1"
  local url="$2"
  if curl -fsS --max-time 5 "$url" >/dev/null; then
    printf "[OK]   %s (%s)\n" "$name" "$url"
  else
    printf "[FAIL] %s (%s)\n" "$name" "$url"
    return 1
  fi
}

echo "Checking Asset-ERP local services..."
check_url "Keycloak OIDC" "http://localhost:8180/realms/asset-erp/.well-known/openid-configuration"
check_url "Discovery Server" "http://localhost:8761/actuator/health"
check_url "Asset Service" "http://localhost:8081/actuator/health"
check_url "Maintenance Service" "http://localhost:8082/actuator/health"
check_url "Reporting Service" "http://localhost:8083/actuator/health"
check_url "API Gateway" "http://localhost:8080/actuator/health"
check_url "pgAdmin 4" "http://localhost:5050/misc/ping"

if docker ps --format '{{.Names}}' | grep -qx 'asset-erp-postgres'; then
  docker exec asset-erp-postgres pg_isready -U "${POSTGRES_USER:-asset_erp_admin}" -d postgres
fi
