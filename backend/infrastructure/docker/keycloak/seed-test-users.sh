#!/usr/bin/env bash
set -euo pipefail

KEYCLOAK_URL="${KEYCLOAK_URL:-http://localhost:8180}"
REALM="${KEYCLOAK_REALM:-asset-erp}"
ADMIN_USER="${KEYCLOAK_ADMIN:-admin}"
ADMIN_PASSWORD="${KEYCLOAK_ADMIN_PASSWORD:?KEYCLOAK_ADMIN_PASSWORD is required}"
QA_PASSWORD="${QA_TEST_PASSWORD:?QA_TEST_PASSWORD is required}"

ADMIN_TOKEN="$(curl -sf -X POST "${KEYCLOAK_URL}/realms/master/protocol/openid-connect/token" \
  -d "grant_type=password" \
  -d "client_id=admin-cli" \
  -d "username=${ADMIN_USER}" \
  -d "password=${ADMIN_PASSWORD}" | node -e "const d = JSON.parse(require('fs').readFileSync(0,'utf8')); console.log(d.access_token || '');")"

if [[ -z "${ADMIN_TOKEN}" ]]; then
  echo "Failed to acquire Keycloak admin token" >&2
  exit 1
fi

provision_user() {
  local username="$1" first="$2" last="$3" email="$4" role="$5"
  local existing_id
  existing_id="$(curl -sf -H "Authorization: Bearer ${ADMIN_TOKEN}" \
    "${KEYCLOAK_URL}/admin/realms/${REALM}/users?username=${username}&exact=true" \
    | node -e "const arr = JSON.parse(require('fs').readFileSync(0,'utf8')); console.log(arr[0]?.id || '');")"

  if [[ -z "${existing_id}" ]]; then
    curl -sf -X POST -H "Authorization: Bearer ${ADMIN_TOKEN}" -H "Content-Type: application/json" \
      "${KEYCLOAK_URL}/admin/realms/${REALM}/users" \
      -d "{\"username\":\"${username}\",\"enabled\":true,\"emailVerified\":true,\"firstName\":\"${first}\",\"lastName\":\"${last}\",\"email\":\"${email}\",\"credentials\":[{\"type\":\"password\",\"value\":\"${QA_PASSWORD}\",\"temporary\":false}],\"requiredActions\":[]}" >/dev/null
    existing_id="$(curl -sf -H "Authorization: Bearer ${ADMIN_TOKEN}" \
      "${KEYCLOAK_URL}/admin/realms/${REALM}/users?username=${username}&exact=true" \
      | node -e "const arr = JSON.parse(require('fs').readFileSync(0,'utf8')); console.log(arr[0]?.id || '');")"
    echo "Created ${username}"
  else
    echo "Exists ${username}"
  fi

  local role_json
  role_json="$(curl -sf -H "Authorization: Bearer ${ADMIN_TOKEN}" \
    "${KEYCLOAK_URL}/admin/realms/${REALM}/roles/${role}")"
  curl -sf -X POST -H "Authorization: Bearer ${ADMIN_TOKEN}" -H "Content-Type: application/json" \
    "${KEYCLOAK_URL}/admin/realms/${REALM}/users/${existing_id}/role-mappings/realm" \
    -d "[${role_json}]" >/dev/null
}

provision_user qa_admin       QA Admin       qa_admin@test.local  SYSTEM_ADMIN
provision_user qa_store       QA Store       qa_store@test.local  STORE_OFFICER
provision_user qa_officer     QA Officer     qa_officer@test.local ASSET_OFFICER
provision_user qa_custodian_a QA CustodianA  qa_cust_a@test.local DEPARTMENT_CUSTODIAN
provision_user qa_custodian_b QA CustodianB  qa_cust_b@test.local DEPARTMENT_CUSTODIAN
provision_user qa_tech_a      QA TechnicianA qa_tech_a@test.local WORKSHOP_TECHNICIAN
provision_user qa_tech_b      QA TechnicianB qa_tech_b@test.local WORKSHOP_TECHNICIAN
provision_user qa_manager     QA Manager     qa_manager@test.local AUTHORIZED_MANAGER
provision_user qa_auditor     QA Auditor     qa_auditor@test.local AUDITOR
echo "QA test user provisioning complete."

