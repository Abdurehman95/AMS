<#
.SYNOPSIS
  Idempotently provisions dedicated non-production QA test users for all 7 Assetra roles in Keycloak.
  Password is supplied strictly via QA_TEST_PASSWORD (never hardcoded).
#>
param(
  [string]$KeycloakUrl = $(if ($env:KEYCLOAK_URL) { $env:KEYCLOAK_URL } else { "http://localhost:8180" }),
  [string]$Realm = $(if ($env:KEYCLOAK_REALM) { $env:KEYCLOAK_REALM } else { "asset-erp" }),
  [string]$AdminUser = $(if ($env:KEYCLOAK_ADMIN) { $env:KEYCLOAK_ADMIN } else { "admin" }),
  [string]$AdminPassword = $env:KEYCLOAK_ADMIN_PASSWORD,
  [string]$QaPassword = $env:QA_TEST_PASSWORD
)

$ErrorActionPreference = "Stop"

if ([string]::IsNullOrWhiteSpace($AdminPassword)) {
  throw "KEYCLOAK_ADMIN_PASSWORD environment variable is required."
}
if ([string]::IsNullOrWhiteSpace($QaPassword)) {
  throw "QA_TEST_PASSWORD environment variable is required (must meet realm policy: 8+ chars, upper, lower, digit, special)."
}

$tokenResp = Invoke-RestMethod -Method Post -Uri "$KeycloakUrl/realms/master/protocol/openid-connect/token" -Body @{
  grant_type = "password"
  client_id  = "admin-cli"
  username   = $AdminUser
  password   = $AdminPassword
}
$headers = @{ Authorization = "Bearer $($tokenResp.access_token)"; "Content-Type" = "application/json" }

$testUsers = @(
  @{ username = "qa_admin";       firstName = "QA"; lastName = "Admin";       email = "qa_admin@test.local";       role = "SYSTEM_ADMIN" },
  @{ username = "qa_store";       firstName = "QA"; lastName = "Store";       email = "qa_store@test.local";       role = "STORE_OFFICER" },
  @{ username = "qa_officer";     firstName = "QA"; lastName = "Officer";     email = "qa_officer@test.local";     role = "ASSET_OFFICER" },
  @{ username = "qa_custodian_a"; firstName = "QA"; lastName = "CustodianA";  email = "qa_cust_a@test.local";      role = "DEPARTMENT_CUSTODIAN" },
  @{ username = "qa_custodian_b"; firstName = "QA"; lastName = "CustodianB";  email = "qa_cust_b@test.local";      role = "DEPARTMENT_CUSTODIAN" },
  @{ username = "qa_tech_a";      firstName = "QA"; lastName = "TechnicianA"; email = "qa_tech_a@test.local";      role = "WORKSHOP_TECHNICIAN" },
  @{ username = "qa_tech_b";      firstName = "QA"; lastName = "TechnicianB"; email = "qa_tech_b@test.local";      role = "WORKSHOP_TECHNICIAN" },
  @{ username = "qa_manager";     firstName = "QA"; lastName = "Manager";     email = "qa_manager@test.local";     role = "AUTHORIZED_MANAGER" },
  @{ username = "qa_auditor";     firstName = "QA"; lastName = "Auditor";     email = "qa_auditor@test.local";     role = "AUDITOR" }
)

foreach ($u in $testUsers) {
  $existing = Invoke-RestMethod -Headers $headers -Uri "$KeycloakUrl/admin/realms/$Realm/users?username=$($u.username)&exact=true"
  if ($existing.Count -eq 0) {
    $createBody = @{
      username        = $u.username
      enabled         = $true
      emailVerified   = $true
      firstName       = $u.firstName
      lastName        = $u.lastName
      email           = $u.email
      credentials     = @(@{ type = "password"; value = $QaPassword; temporary = $false })
      requiredActions = @()
    } | ConvertTo-Json -Depth 4
    Invoke-RestMethod -Method Post -Headers $headers -Uri "$KeycloakUrl/admin/realms/$Realm/users" -Body $createBody | Out-Null
    $existing = Invoke-RestMethod -Headers $headers -Uri "$KeycloakUrl/admin/realms/$Realm/users?username=$($u.username)&exact=true"
    Write-Host "Created $($u.username)"
  } else {
    Write-Host "Exists $($u.username)"
  }
  $userId = $existing[0].id
  $roleRep = Invoke-RestMethod -Headers $headers -Uri "$KeycloakUrl/admin/realms/$Realm/roles/$($u.role)"
  $roleBody = ConvertTo-Json -InputObject @($roleRep) -Depth 4
  Invoke-RestMethod -Method Post -Headers $headers -Uri "$KeycloakUrl/admin/realms/$Realm/users/$userId/role-mappings/realm" -Body $roleBody | Out-Null
}
Write-Host "QA test user provisioning complete."

