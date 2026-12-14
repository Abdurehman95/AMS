# Asset-ERP Backend API Documentation

All external endpoints are routed through `api-gateway` (`http://localhost:8080`) and require a valid Keycloak Bearer JWT from realm `asset-erp` unless noted otherwise (`GET /actuator/health`, `/v3/api-docs/**`, `/swagger-ui/**` are permitted per service configuration).

## OpenAPI / Swagger Endpoints

- **Asset Service:** `http://localhost:8081/swagger-ui.html` (spec: `/v3/api-docs`)
- **Maintenance Service:** `http://localhost:8082/swagger-ui.html` (spec: `/v3/api-docs`)
- **Reporting Service:** `http://localhost:8083/swagger-ui.html` (spec: `/v3/api-docs`)

## Response & Error Envelopes

- Standard data responses use `ApiResponse<T>` (`success`, `message`, `data`, `correlationId`, `timestamp`).
- Paginated responses use `PageResponse<T>` with validated `page`, `size`, and `sort` query parameters (`PageableValidator`).
- Errors return flat RFC 9457 `application/problem+json` bodies including `errorCode` (`VALIDATION_ERROR`, `RESOURCE_NOT_FOUND`, `RESOURCE_CONFLICT`, `BUSINESS_RULE_VIOLATION`, `FORBIDDEN`, `UNAUTHORIZED`, `SERVICE_UNAVAILABLE`, `INTERNAL_ERROR`), `correlationId`, and `timestamp`.

---

## 1. Asset Service (`/api/v1/**` -> `lb://ASSET-SERVICE`)

### Departments & Categories
| Method | Path | Allowed Roles | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/v1/departments` | `SYSTEM_ADMIN`, `ASSET_OFFICER` | Create department |
| `GET` | `/api/v1/departments` | Authenticated | List departments |
| `GET` | `/api/v1/departments/{id}` | Authenticated | Get department |
| `PATCH` | `/api/v1/departments/{id}` | `SYSTEM_ADMIN`, `ASSET_OFFICER` | Update department |
| `PATCH` | `/api/v1/departments/{id}/deactivation` | `SYSTEM_ADMIN` | Deactivate department |
| `POST` | `/api/v1/asset-categories` | `SYSTEM_ADMIN`, `ASSET_OFFICER` | Create asset category |
| `GET` | `/api/v1/asset-categories` | Authenticated | List asset categories |
| `GET` | `/api/v1/asset-categories/{id}` | Authenticated | Get asset category |
| `PATCH` | `/api/v1/asset-categories/{id}` | `SYSTEM_ADMIN`, `ASSET_OFFICER` | Update asset category |
| `PATCH` | `/api/v1/asset-categories/{id}/deactivation` | `SYSTEM_ADMIN` | Deactivate asset category |

### Receiving & Qualification
| Method | Path | Allowed Roles | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/v1/receiving-records` | `STORE_OFFICER` | Create receiving header record |
| `GET` | `/api/v1/receiving-records` | `STORE_OFFICER`, `ASSET_OFFICER`, `AUDITOR`, `AUTHORIZED_MANAGER`, `SYSTEM_ADMIN` | List receiving records |
| `GET` | `/api/v1/receiving-records/{id}` | `STORE_OFFICER`, `ASSET_OFFICER`, `AUDITOR`, `AUTHORIZED_MANAGER`, `SYSTEM_ADMIN` | Get receiving record |
| `POST` | `/api/v1/received-items` | `STORE_OFFICER` | Add received item |
| `GET` | `/api/v1/received-items` | `STORE_OFFICER`, `ASSET_OFFICER`, `AUDITOR`, `AUTHORIZED_MANAGER`, `SYSTEM_ADMIN` | List received items |
| `GET` | `/api/v1/received-items/{id}` | `STORE_OFFICER`, `ASSET_OFFICER`, `AUDITOR`, `AUTHORIZED_MANAGER`, `SYSTEM_ADMIN` | Get received item |
| `POST` | `/api/v1/received-items/{id}/verification` | `STORE_OFFICER`, `ASSET_OFFICER` | Record verification decision |
| `POST` | `/api/v1/received-items/{id}/qualification` | `ASSET_OFFICER` | Qualify verified item as fixed asset or non-fixed item |

### Fixed Assets, Documents & Condition/Lifecycle History
| Method | Path | Allowed Roles | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/v1/assets` | `ASSET_OFFICER` | Register fixed asset (from qualified `FIXED_ASSET` item) |
| `GET` | `/api/v1/assets` | Authenticated | Search/filter assets (paginated) |
| `GET` | `/api/v1/assets/{id}` | Authenticated | Get asset details |
| `PATCH` | `/api/v1/assets/{id}` | `ASSET_OFFICER` | Update mutable asset metadata |
| `POST` | `/api/v1/assets/{id}/documents` | `ASSET_OFFICER` | Upload supporting asset document (`multipart/form-data`) |
| `GET` | `/api/v1/assets/{id}/documents` | Authenticated | List asset document metadata |
| `GET` | `/api/v1/assets/{id}/documents/{documentId}` | Authenticated | Download stored document |
| `POST` | `/api/v1/assets/{assetId}/condition-history` | `ASSET_OFFICER`, `WORKSHOP_TECHNICIAN` | Record condition evaluation |
| `GET` | `/api/v1/assets/{assetId}/condition-history` | Authenticated | Get asset condition history |
| `GET` | `/api/v1/assets/{assetId}/lifecycle-history` | `ASSET_OFFICER`, `AUDITOR`, `SYSTEM_ADMIN`, `AUTHORIZED_MANAGER` | Get asset lifecycle history |

### Assignments, Transfers & Disposals
| Method | Path | Allowed Roles | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/v1/assignments` | `ASSET_OFFICER` | Assign active asset to custodian/department |
| `GET` | `/api/v1/assignments` | `ASSET_OFFICER`, `AUDITOR`, `SYSTEM_ADMIN`, `AUTHORIZED_MANAGER` | List assignments |
| `GET` | `/api/v1/assignments/my-pending` | `DEPARTMENT_CUSTODIAN` | List caller's pending assignment confirmations |
| `POST` | `/api/v1/assignments/{id}/confirmation` | `DEPARTMENT_CUSTODIAN` | Confirm or reject assigned custody |
| `POST` | `/api/v1/assignments/{id}/end` | `ASSET_OFFICER` | End active/pending assignment |
| `GET` | `/api/v1/assets/{assetId}/assignments` | Authenticated | List asset assignment history |
| `POST` | `/api/v1/transfers` | `DEPARTMENT_CUSTODIAN`, `ASSET_OFFICER` | Create inter-department transfer request |
| `GET` | `/api/v1/transfers` | `ASSET_OFFICER`, `AUTHORIZED_MANAGER`, `AUDITOR`, `SYSTEM_ADMIN`, `DEPARTMENT_CUSTODIAN` | List transfer requests |
| `GET` | `/api/v1/transfers/{id}` | `ASSET_OFFICER`, `AUTHORIZED_MANAGER`, `AUDITOR`, `SYSTEM_ADMIN`, `DEPARTMENT_CUSTODIAN` | Get transfer request |
| `POST` | `/api/v1/transfers/{id}/approval` | `AUTHORIZED_MANAGER` | Approve or reject transfer request (non-self) |
| `POST` | `/api/v1/transfers/{id}/processing` | `ASSET_OFFICER` | Process approved transfer |
| `POST` | `/api/v1/transfers/{id}/receipt-confirmation` | `DEPARTMENT_CUSTODIAN` | Confirm physical transfer receipt |
| `POST` | `/api/v1/disposals/requests` | `ASSET_OFFICER` | Create disposal request |
| `GET` | `/api/v1/disposals/requests` | `ASSET_OFFICER`, `AUTHORIZED_MANAGER`, `AUDITOR`, `SYSTEM_ADMIN` | List disposal requests |
| `GET` | `/api/v1/disposals/requests/{requestId}` | `ASSET_OFFICER`, `AUTHORIZED_MANAGER`, `AUDITOR`, `SYSTEM_ADMIN` | Get disposal request |
| `PATCH` | `/api/v1/disposals/requests/{requestId}/submit` | `ASSET_OFFICER` | Submit disposal request for manager approval |
| `GET` | `/api/v1/disposals/approvals/pending` | `AUTHORIZED_MANAGER`, `AUDITOR`, `SYSTEM_ADMIN` | List pending disposal approvals |
| `PATCH` | `/api/v1/disposals/approvals/{requestId}/approve` | `AUTHORIZED_MANAGER` | Approve disposal request (non-self) |
| `PATCH` | `/api/v1/disposals/approvals/{requestId}/reject` | `AUTHORIZED_MANAGER` | Reject disposal request (non-self) |
| `POST` | `/api/v1/disposals/requests/{requestId}/complete` | `ASSET_OFFICER` | Complete disposal (marks asset `DISPOSED` & creates disposal record) |
| `GET` | `/api/v1/disposals/assets/{assetId}/history` | `ASSET_OFFICER`, `AUTHORIZED_MANAGER`, `AUDITOR`, `SYSTEM_ADMIN` | Get asset disposal history |

---

## 2. Maintenance Service (`/api/v1/maintenance/**` -> `lb://MAINTENANCE-SERVICE`)

| Method | Path | Allowed Roles | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/v1/maintenance/requests` | `DEPARTMENT_CUSTODIAN`, `ASSET_OFFICER` | Create internal maintenance request |
| `GET` | `/api/v1/maintenance/requests` | `ASSET_OFFICER`, `WORKSHOP_TECHNICIAN`, `AUTHORIZED_MANAGER`, `AUDITOR`, `SYSTEM_ADMIN`, `DEPARTMENT_CUSTODIAN` | List maintenance requests |
| `GET` | `/api/v1/maintenance/requests/{requestId}` | `ASSET_OFFICER`, `WORKSHOP_TECHNICIAN`, `AUTHORIZED_MANAGER`, `AUDITOR`, `SYSTEM_ADMIN`, `DEPARTMENT_CUSTODIAN` | Get maintenance request |
| `PATCH` | `/api/v1/maintenance/requests/{requestId}/assign` | `ASSET_OFFICER` | Assign internal technician |
| `PATCH` | `/api/v1/maintenance/requests/{requestId}/status` | `ASSET_OFFICER`, `WORKSHOP_TECHNICIAN` | Update maintenance request status |
| `POST` | `/api/v1/maintenance/requests/{requestId}/inspections` | `WORKSHOP_TECHNICIAN` | Record technical inspection |
| `GET` | `/api/v1/maintenance/requests/{requestId}/inspections` | `ASSET_OFFICER`, `WORKSHOP_TECHNICIAN`, `AUTHORIZED_MANAGER`, `AUDITOR`, `SYSTEM_ADMIN` | List inspections |
| `POST` | `/api/v1/maintenance/requests/{requestId}/diagnoses` | `WORKSHOP_TECHNICIAN` | Record diagnosis and repair plan |
| `GET` | `/api/v1/maintenance/requests/{requestId}/diagnoses` | `ASSET_OFFICER`, `WORKSHOP_TECHNICIAN`, `AUTHORIZED_MANAGER`, `AUDITOR`, `SYSTEM_ADMIN` | List diagnoses |
| `POST` | `/api/v1/maintenance/requests/{requestId}/submit-approval` | `ASSET_OFFICER`, `WORKSHOP_TECHNICIAN` | Submit diagnosed request for manager approval |
| `GET` | `/api/v1/maintenance/approvals/pending` | `AUTHORIZED_MANAGER`, `AUDITOR`, `SYSTEM_ADMIN` | List pending maintenance approvals |
| `GET` | `/api/v1/maintenance/requests/{requestId}/approvals` | `ASSET_OFFICER`, `WORKSHOP_TECHNICIAN`, `AUTHORIZED_MANAGER`, `AUDITOR`, `SYSTEM_ADMIN` | List approval history for request |
| `PATCH` | `/api/v1/maintenance/approvals/{approvalId}/approve` | `AUTHORIZED_MANAGER` | Approve maintenance request (non-self) |
| `PATCH` | `/api/v1/maintenance/approvals/{approvalId}/reject` | `AUTHORIZED_MANAGER` | Reject maintenance request (non-self) |
| `POST` | `/api/v1/maintenance/requests/{requestId}/work-records` | `WORKSHOP_TECHNICIAN` | Record workshop repair work log |
| `GET` | `/api/v1/maintenance/requests/{requestId}/work-records` | `ASSET_OFFICER`, `WORKSHOP_TECHNICIAN`, `AUTHORIZED_MANAGER`, `AUDITOR`, `SYSTEM_ADMIN` | List repair work records |
| `POST` | `/api/v1/maintenance/requests/{requestId}/complete` | `WORKSHOP_TECHNICIAN` | Complete maintenance and restore asset to `ACTIVE` |
| `GET` | `/api/v1/maintenance/assets/{assetId}/history` | `ASSET_OFFICER`, `WORKSHOP_TECHNICIAN`, `AUTHORIZED_MANAGER`, `AUDITOR`, `SYSTEM_ADMIN`, `DEPARTMENT_CUSTODIAN` | Get asset maintenance history |
| `POST` | `/api/v1/maintenance/spare-parts` | `SYSTEM_ADMIN`, `STORE_OFFICER`, `WORKSHOP_TECHNICIAN` | Register spare part SKU |
| `GET` | `/api/v1/maintenance/spare-parts` | `SYSTEM_ADMIN`, `STORE_OFFICER`, `WORKSHOP_TECHNICIAN`, `ASSET_OFFICER`, `AUDITOR` | List spare parts |
| `GET` | `/api/v1/maintenance/spare-parts/{partId}` | `SYSTEM_ADMIN`, `STORE_OFFICER`, `WORKSHOP_TECHNICIAN`, `ASSET_OFFICER`, `AUDITOR` | Get spare part |
| `POST` | `/api/v1/maintenance/requests/{requestId}/materials` | `WORKSHOP_TECHNICIAN` | Consume spare parts on approved work order |
| `GET` | `/api/v1/maintenance/requests/{requestId}/materials` | `ASSET_OFFICER`, `WORKSHOP_TECHNICIAN`, `AUTHORIZED_MANAGER`, `AUDITOR`, `SYSTEM_ADMIN` | List request material usages |
| `GET` | `/api/v1/maintenance/assets/{assetId}/materials-history` | `ASSET_OFFICER`, `WORKSHOP_TECHNICIAN`, `AUTHORIZED_MANAGER`, `AUDITOR`, `SYSTEM_ADMIN` | Get asset spare-part usage history |

---

## 3. Reporting & Audit Service (`/api/v1/reports/**`, `/api/v1/audit/**` -> `lb://REPORTING-SERVICE`)

### Operational & Management Reports
| Method | Path | Allowed Roles | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/v1/reports/assets/inventory` | `ASSET_OFFICER`, `AUTHORIZED_MANAGER`, `AUDITOR`, `SYSTEM_ADMIN`, `STORE_OFFICER` | Asset inventory report |
| `GET` | `/api/v1/reports/assets/assignments` | `ASSET_OFFICER`, `AUTHORIZED_MANAGER`, `AUDITOR`, `SYSTEM_ADMIN` | Asset assignment report |
| `GET` | `/api/v1/reports/assets/transfers` | `ASSET_OFFICER`, `AUTHORIZED_MANAGER`, `AUDITOR`, `SYSTEM_ADMIN` | Asset transfer report |
| `GET` | `/api/v1/reports/assets/conditions` | `ASSET_OFFICER`, `AUTHORIZED_MANAGER`, `AUDITOR`, `SYSTEM_ADMIN`, `WORKSHOP_TECHNICIAN` | Asset condition summary report |
| `GET` | `/api/v1/reports/maintenance` | `ASSET_OFFICER`, `AUTHORIZED_MANAGER`, `AUDITOR`, `SYSTEM_ADMIN`, `WORKSHOP_TECHNICIAN` | Maintenance operations report |
| `GET` | `/api/v1/reports/maintenance/history/{assetId}` | `ASSET_OFFICER`, `AUTHORIZED_MANAGER`, `AUDITOR`, `SYSTEM_ADMIN`, `WORKSHOP_TECHNICIAN` | Asset-specific maintenance report |
| `GET` | `/api/v1/reports/disposals` | `ASSET_OFFICER`, `AUTHORIZED_MANAGER`, `AUDITOR`, `SYSTEM_ADMIN` | Asset disposal report |
| `GET` | `/api/v1/reports/assets/lifecycle/{assetId}` | `ASSET_OFFICER`, `AUTHORIZED_MANAGER`, `AUDITOR`, `SYSTEM_ADMIN` | Consolidated asset lifecycle report |
| `GET` | `/api/v1/reports/management/summary` | `AUTHORIZED_MANAGER`, `AUDITOR`, `SYSTEM_ADMIN` | Executive summary across domains |
| `GET` | `/api/v1/reports/history` | `ASSET_OFFICER`, `AUTHORIZED_MANAGER`, `AUDITOR`, `SYSTEM_ADMIN` | Generated report execution history |

### Audit Logs (Read-Only External API)
| Method | Path | Allowed Roles | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/v1/audit/logs` | `AUDITOR`, `AUTHORIZED_MANAGER`, `SYSTEM_ADMIN`, `ASSET_OFFICER` | Query audit trail (service/entity/action/date/correlation filters) |
| `GET` | `/api/v1/audit/logs/{auditId}` | `AUDITOR`, `AUTHORIZED_MANAGER`, `SYSTEM_ADMIN`, `ASSET_OFFICER` | Get single audit entry |
| `GET` | `/api/v1/audit/entities/{entityType}/{entityId}` | `AUDITOR`, `AUTHORIZED_MANAGER`, `SYSTEM_ADMIN`, `ASSET_OFFICER` | Get entity audit timeline |
| `GET` | `/api/v1/audit/users/{userId}` | `AUDITOR`, `AUTHORIZED_MANAGER`, `SYSTEM_ADMIN` | Get user action audit trail |

---

## 4. Service-to-Service Internal Endpoints (Not Routed by Gateway)

- `asset-service`:
  - `GET /internal/v1/assets/{assetId}/eligibility`
  - `GET /internal/v1/assets/{assetId}/summary`
  - `POST /internal/v1/assets/{assetId}/status-transitions`
  - `GET /internal/v1/assets/{assetId}/history`
  - `GET /internal/v1/reporting/{assets,assignments,transfers,disposals}`
- `maintenance-service`:
  - `GET /internal/v1/reporting/maintenance`
  - `GET /internal/v1/reporting/maintenance/history/{assetId}`
- `reporting-service`:
  - `POST /internal/v1/audit/events`

