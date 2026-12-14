# Asset-ERP Backend API Integration Inventory

All external frontend calls target `api-gateway` (`http://localhost:8080`). Direct calls to `asset-service` (`8081`), `maintenance-service` (`8082`), or `reporting-service` (`8083`) bypass gateway security and must not be used by the browser.

## 1. Standard Envelopes & Error Format

- **Success Envelope (`ApiResponse<T>`):** `{ success: boolean, message: string, data: T, timestamp: string, correlationId: string | null }`
- **Pagination Envelope (`PageResponse<T>`):** `{ content: T[], page: number, size: number, totalElements: number, totalPages: number, first: boolean, last: boolean }`
- **Error Payload (`application/problem+json` RFC 9457):**
  `{ type, title, status, detail, instance, errorCode, correlationId?, timestamp?, fieldErrors? }`
  - Gateway & service `ErrorCode` values (`common-lib/ErrorCode.java`): `VALIDATION_ERROR` (400), `UNAUTHENTICATED` (401), `ACCESS_DENIED` (403), `RESOURCE_NOT_FOUND` (404), `METHOD_NOT_ALLOWED` (405), `RESOURCE_CONFLICT` (409), `UNPROCESSABLE_ENTITY` (422), `INTERNAL_ERROR` (500), `SERVICE_UNAVAILABLE` (503).

---

## 2. Gateway-Routed Endpoints

### Asset Registration & Reference (`lb://ASSET-SERVICE`)
| Method | Endpoint | Request DTO / Input | Response DTO (`ApiResponse<...>`) | Required Roles |
| --- | --- | --- | --- | --- |
| `POST` | `/api/v1/departments` | `CreateDepartmentRequest` (`code`, `name`, `description`) | `DepartmentResponse` | `SYSTEM_ADMIN`, `ASSET_OFFICER` |
| `GET` | `/api/v1/departments` | Query params (`page`, `size`, `sort`) | `PageResponse<DepartmentResponse>` | Authenticated |
| `GET` | `/api/v1/departments/{id}` | Path `id` | `DepartmentResponse` | Authenticated |
| `PATCH` | `/api/v1/departments/{id}` | `UpdateDepartmentRequest` (`name`, `description`) | `DepartmentResponse` | `SYSTEM_ADMIN`, `ASSET_OFFICER` |
| `PATCH` | `/api/v1/departments/{id}/deactivation` | Path `id` | `DepartmentResponse` | `SYSTEM_ADMIN` |
| `POST` | `/api/v1/asset-categories` | `CreateAssetCategoryRequest` (`code`, `name`, `description`) | `AssetCategoryResponse` | `SYSTEM_ADMIN`, `ASSET_OFFICER` |
| `GET` | `/api/v1/asset-categories` | Query params | `PageResponse<AssetCategoryResponse>` | Authenticated |
| `GET` | `/api/v1/asset-categories/{id}` | Path `id` | `AssetCategoryResponse` | Authenticated |
| `PATCH` | `/api/v1/asset-categories/{id}` | `UpdateAssetCategoryRequest` | `AssetCategoryResponse` | `SYSTEM_ADMIN`, `ASSET_OFFICER` |
| `PATCH` | `/api/v1/asset-categories/{id}/deactivation` | Path `id` | `AssetCategoryResponse` | `SYSTEM_ADMIN` |
| `POST` | `/api/v1/receiving-records` | `CreateReceivingRecordRequest` | `ReceivingRecordResponse` | `STORE_OFFICER` |
| `GET` | `/api/v1/receiving-records` | Query params | `PageResponse<ReceivingRecordResponse>` | `STORE_OFFICER`, `ASSET_OFFICER`, `AUDITOR`, `AUTHORIZED_MANAGER`, `SYSTEM_ADMIN` |
| `GET` | `/api/v1/receiving-records/{id}` | Path `id` | `ReceivingRecordResponse` | `STORE_OFFICER`, `ASSET_OFFICER`, `AUDITOR`, `AUTHORIZED_MANAGER`, `SYSTEM_ADMIN` |
| `POST` | `/api/v1/received-items` | `AddReceivedItemRequest` | `ReceivedItemResponse` | `STORE_OFFICER` |
| `GET` | `/api/v1/received-items` | Query params | `PageResponse<ReceivedItemResponse>` | `STORE_OFFICER`, `ASSET_OFFICER`, `AUDITOR`, `AUTHORIZED_MANAGER`, `SYSTEM_ADMIN` |
| `GET` | `/api/v1/received-items/{id}` | Path `id` | `ReceivedItemResponse` | `STORE_OFFICER`, `ASSET_OFFICER`, `AUDITOR`, `AUTHORIZED_MANAGER`, `SYSTEM_ADMIN` |
| `POST` | `/api/v1/received-items/{id}/verification` | `VerifyReceivedItemRequest` (`outcome`, `notes`) | `ReceivedItemResponse` | `STORE_OFFICER`, `ASSET_OFFICER` |
| `POST` | `/api/v1/received-items/{id}/qualification` | `QualifyReceivedItemRequest` (`outcome`, `notes`) | `ReceivedItemResponse` | `ASSET_OFFICER` |

### Asset Management & Condition (`lb://ASSET-SERVICE`)
| Method | Endpoint | Request DTO / Input | Response DTO (`ApiResponse<...>`) | Required Roles |
| --- | --- | --- | --- | --- |
| `POST` | `/api/v1/assets` | `RegisterAssetRequest` (`receivedItemId`, `assetTag`, `name`, `categoryId`, etc.) | `AssetResponse` | `ASSET_OFFICER` |
| `GET` | `/api/v1/assets` | Filter & pagination query params | `PageResponse<AssetResponse>` | Authenticated |
| `GET` | `/api/v1/assets/{id}` | Path `id` | `AssetResponse` | Authenticated |
| `PATCH` | `/api/v1/assets/{id}` | `UpdateAssetMetadataRequest` | `AssetResponse` | `ASSET_OFFICER` |
| `POST` | `/api/v1/assets/{id}/documents` | `multipart/form-data` | `AssetDocumentResponse` | `ASSET_OFFICER` |
| `GET` | `/api/v1/assets/{id}/documents` | Path `id` | `List<AssetDocumentResponse>` | Authenticated |
| `GET` | `/api/v1/assets/{id}/documents/{documentId}` | Path `id`, `documentId` | Binary `Resource` (`ResponseEntity`) | Authenticated |
| `POST` | `/api/v1/assets/{assetId}/condition-history` | `ChangeConditionRequest` | `AssetConditionHistoryResponse` | `ASSET_OFFICER`, `WORKSHOP_TECHNICIAN` |
| `GET` | `/api/v1/assets/{assetId}/condition-history` | Pagination params | `PageResponse<AssetConditionHistoryResponse>` | Authenticated |
| `GET` | `/api/v1/assets/{assetId}/lifecycle-history` | Path `assetId` | `List<LifecycleEventResponse>` | `ASSET_OFFICER`, `AUDITOR`, `SYSTEM_ADMIN`, `AUTHORIZED_MANAGER` |

### Asset Assignments, Transfers & Disposals (`lb://ASSET-SERVICE`)
| Method | Endpoint | Request DTO / Input | Response DTO (`ApiResponse<...>`) | Required Roles |
| --- | --- | --- | --- | --- |
| `POST` | `/api/v1/assignments` | `CreateAssignmentRequest` (`assetId`, `departmentId`, `custodianSubjectId`) | `AssetAssignmentResponse` | `ASSET_OFFICER` |
| `GET` | `/api/v1/assignments` | Query params | `PageResponse<AssetAssignmentResponse>` | `ASSET_OFFICER`, `AUDITOR`, `SYSTEM_ADMIN`, `AUTHORIZED_MANAGER` |
| `GET` | `/api/v1/assignments/my-pending` | Authenticated custodian JWT | `List<AssetAssignmentResponse>` | `DEPARTMENT_CUSTODIAN` |
| `POST` | `/api/v1/assignments/{id}/confirmation` | Path `id` | `AssetAssignmentResponse` | `DEPARTMENT_CUSTODIAN` |
| `POST` | `/api/v1/assignments/{id}/end` | `EndAssignmentRequest` (`reason`) | `AssetAssignmentResponse` | `ASSET_OFFICER` |
| `GET` | `/api/v1/assets/{assetId}/assignments` | Pagination params | `PageResponse<AssetAssignmentResponse>` | Authenticated |
| `POST` | `/api/v1/transfers` | `SubmitTransferRequest` | `AssetTransferResponse` | `DEPARTMENT_CUSTODIAN`, `ASSET_OFFICER` |
| `GET` | `/api/v1/transfers` | Query params | `PageResponse<AssetTransferResponse>` | `ASSET_OFFICER`, `AUTHORIZED_MANAGER`, `AUDITOR`, `SYSTEM_ADMIN`, `DEPARTMENT_CUSTODIAN` |
| `GET` | `/api/v1/transfers/{id}` | Path `id` | `AssetTransferResponse` | `ASSET_OFFICER`, `AUTHORIZED_MANAGER`, `AUDITOR`, `SYSTEM_ADMIN`, `DEPARTMENT_CUSTODIAN` |
| `POST` | `/api/v1/transfers/{id}/approval` | `TransferDecisionRequest` (`approved`, `notes`) | `AssetTransferResponse` | `AUTHORIZED_MANAGER` |
| `POST` | `/api/v1/transfers/{id}/processing` | Path `id` | `AssetTransferResponse` | `ASSET_OFFICER` |
| `POST` | `/api/v1/transfers/{id}/receipt-confirmation` | Path `id` | `AssetTransferResponse` | `DEPARTMENT_CUSTODIAN` |
| `POST` | `/api/v1/disposals/requests` | `CreateDisposalRequestDto` | `DisposalRequestResponse` | `ASSET_OFFICER` |
| `GET` | `/api/v1/disposals/requests` | Query params | `PageResponse<DisposalRequestResponse>` | `ASSET_OFFICER`, `AUTHORIZED_MANAGER`, `AUDITOR`, `SYSTEM_ADMIN` |
| `GET` | `/api/v1/disposals/requests/{requestId}` | Path `requestId` | `DisposalRequestResponse` | `ASSET_OFFICER`, `AUTHORIZED_MANAGER`, `AUDITOR`, `SYSTEM_ADMIN` |
| `PATCH` | `/api/v1/disposals/requests/{requestId}/submit` | Path `requestId` | `DisposalRequestResponse` | `ASSET_OFFICER` |
| `GET` | `/api/v1/disposals/approvals/pending` | Pagination params | `PageResponse<DisposalRequestResponse>` | `AUTHORIZED_MANAGER`, `AUDITOR`, `SYSTEM_ADMIN` |
| `PATCH` | `/api/v1/disposals/approvals/{requestId}/approve` | `DisposalDecisionDto` | `DisposalRequestResponse` | `AUTHORIZED_MANAGER` |
| `PATCH` | `/api/v1/disposals/approvals/{requestId}/reject` | `DisposalDecisionDto` | `DisposalRequestResponse` | `AUTHORIZED_MANAGER` |
| `POST` | `/api/v1/disposals/requests/{requestId}/complete` | `CompleteDisposalDto` | `DisposalRecordResponse` | `ASSET_OFFICER` |
| `GET` | `/api/v1/disposals/assets/{assetId}/history` | Path `assetId` | `List<DisposalRequestResponse>` | `ASSET_OFFICER`, `AUTHORIZED_MANAGER`, `AUDITOR`, `SYSTEM_ADMIN` |

### Maintenance Requests, Work Orders, Approvals & Spare Parts (`lb://MAINTENANCE-SERVICE`)
| Method | Endpoint | Request DTO / Input | Response DTO (`ApiResponse<...>`) | Required Roles |
| --- | --- | --- | --- | --- |
| `POST` | `/api/v1/maintenance/requests` | `CreateMaintenanceRequestDto` | `MaintenanceRequestResponse` | `DEPARTMENT_CUSTODIAN`, `ASSET_OFFICER` |
| `GET` | `/api/v1/maintenance/requests` | Query params | `PageResponse<MaintenanceRequestResponse>` | `ASSET_OFFICER`, `WORKSHOP_TECHNICIAN`, `AUTHORIZED_MANAGER`, `AUDITOR`, `SYSTEM_ADMIN`, `DEPARTMENT_CUSTODIAN` |
| `GET` | `/api/v1/maintenance/requests/{requestId}` | Path `requestId` | `MaintenanceRequestResponse` | `ASSET_OFFICER`, `WORKSHOP_TECHNICIAN`, `AUTHORIZED_MANAGER`, `AUDITOR`, `SYSTEM_ADMIN`, `DEPARTMENT_CUSTODIAN` |
| `PATCH` | `/api/v1/maintenance/requests/{requestId}/assign` | `AssignTechnicianDto` | `MaintenanceRequestResponse` | `ASSET_OFFICER` |
| `PATCH` | `/api/v1/maintenance/requests/{requestId}/status` | `UpdateMaintenanceStatusDto` | `MaintenanceRequestResponse` | `ASSET_OFFICER`, `WORKSHOP_TECHNICIAN` |
| `POST` | `/api/v1/maintenance/requests/{requestId}/inspections` | `RecordInspectionDto` | `InspectionResponse` | `WORKSHOP_TECHNICIAN` |
| `GET` | `/api/v1/maintenance/requests/{requestId}/inspections` | Path `requestId` | `List<InspectionResponse>` | `ASSET_OFFICER`, `WORKSHOP_TECHNICIAN`, `AUTHORIZED_MANAGER`, `AUDITOR`, `SYSTEM_ADMIN` |
| `POST` | `/api/v1/maintenance/requests/{requestId}/diagnoses` | `RecordDiagnosisDto` | `DiagnosisResponse` | `WORKSHOP_TECHNICIAN` |
| `GET` | `/api/v1/maintenance/requests/{requestId}/diagnoses` | Path `requestId` | `List<DiagnosisResponse>` | `ASSET_OFFICER`, `WORKSHOP_TECHNICIAN`, `AUTHORIZED_MANAGER`, `AUDITOR`, `SYSTEM_ADMIN` |
| `POST` | `/api/v1/maintenance/requests/{requestId}/submit-approval` | `SubmitApprovalDto` | `MaintenanceApprovalResponse` | `ASSET_OFFICER`, `WORKSHOP_TECHNICIAN` |
| `GET` | `/api/v1/maintenance/approvals/pending` | Pagination params | `PageResponse<MaintenanceApprovalResponse>` | `AUTHORIZED_MANAGER`, `AUDITOR`, `SYSTEM_ADMIN` |
| `GET` | `/api/v1/maintenance/requests/{requestId}/approvals` | Path `requestId` | `List<MaintenanceApprovalResponse>` | `ASSET_OFFICER`, `WORKSHOP_TECHNICIAN`, `AUTHORIZED_MANAGER`, `AUDITOR`, `SYSTEM_ADMIN` |
| `PATCH` | `/api/v1/maintenance/approvals/{approvalId}/approve` | `ApprovalDecisionDto` | `MaintenanceApprovalResponse` | `AUTHORIZED_MANAGER` |
| `PATCH` | `/api/v1/maintenance/approvals/{approvalId}/reject` | `ApprovalDecisionDto` | `MaintenanceApprovalResponse` | `AUTHORIZED_MANAGER` |
| `POST` | `/api/v1/maintenance/requests/{requestId}/work-records` | `RecordWorkDto` | `WorkRecordResponse` | `WORKSHOP_TECHNICIAN` |
| `GET` | `/api/v1/maintenance/requests/{requestId}/work-records` | Path `requestId` | `List<WorkRecordResponse>` | `ASSET_OFFICER`, `WORKSHOP_TECHNICIAN`, `AUTHORIZED_MANAGER`, `AUDITOR`, `SYSTEM_ADMIN` |
| `POST` | `/api/v1/maintenance/requests/{requestId}/complete` | `CompleteMaintenanceDto` | `MaintenanceRequestResponse` | `WORKSHOP_TECHNICIAN` |
| `GET` | `/api/v1/maintenance/assets/{assetId}/history` | Path `assetId` | `List<MaintenanceRequestResponse>` | `ASSET_OFFICER`, `WORKSHOP_TECHNICIAN`, `AUTHORIZED_MANAGER`, `AUDITOR`, `SYSTEM_ADMIN`, `DEPARTMENT_CUSTODIAN` |
| `POST` | `/api/v1/maintenance/spare-parts` | `CreateSparePartDto` | `SparePartResponse` | `SYSTEM_ADMIN`, `STORE_OFFICER`, `WORKSHOP_TECHNICIAN` |
| `GET` | `/api/v1/maintenance/spare-parts` | Query params | `PageResponse<SparePartResponse>` | `SYSTEM_ADMIN`, `STORE_OFFICER`, `WORKSHOP_TECHNICIAN`, `ASSET_OFFICER`, `AUDITOR` |
| `GET` | `/api/v1/maintenance/spare-parts/{partId}` | Path `partId` | `SparePartResponse` | `SYSTEM_ADMIN`, `STORE_OFFICER`, `WORKSHOP_TECHNICIAN`, `ASSET_OFFICER`, `AUDITOR` |
| `POST` | `/api/v1/maintenance/requests/{requestId}/materials` | `RecordMaterialUsageDto` | `MaterialUsageResponse` | `WORKSHOP_TECHNICIAN` |
| `GET` | `/api/v1/maintenance/requests/{requestId}/materials` | Path `requestId` | `List<MaterialUsageResponse>` | `ASSET_OFFICER`, `WORKSHOP_TECHNICIAN`, `AUTHORIZED_MANAGER`, `AUDITOR`, `SYSTEM_ADMIN` |
| `GET` | `/api/v1/maintenance/assets/{assetId}/materials-history` | Path `assetId` | `List<MaterialUsageResponse>` | `ASSET_OFFICER`, `WORKSHOP_TECHNICIAN`, `AUTHORIZED_MANAGER`, `AUDITOR`, `SYSTEM_ADMIN` |

### Reporting & Audit (`lb://REPORTING-SERVICE`)
| Method | Endpoint | Response DTO (`ApiResponse<...>`) | Required Roles |
| --- | --- | --- | --- |
| `GET` | `/api/v1/reports/assets/inventory` | `PageResponse<Map<String, Object>>` | `ASSET_OFFICER`, `AUTHORIZED_MANAGER`, `AUDITOR`, `SYSTEM_ADMIN`, `STORE_OFFICER` |
| `GET` | `/api/v1/reports/assets/assignments` | `PageResponse<Map<String, Object>>` | `ASSET_OFFICER`, `AUTHORIZED_MANAGER`, `AUDITOR`, `SYSTEM_ADMIN` |
| `GET` | `/api/v1/reports/assets/transfers` | `PageResponse<Map<String, Object>>` | `ASSET_OFFICER`, `AUTHORIZED_MANAGER`, `AUDITOR`, `SYSTEM_ADMIN` |
| `GET` | `/api/v1/reports/assets/conditions` | `PageResponse<Map<String, Object>>` | `ASSET_OFFICER`, `AUTHORIZED_MANAGER`, `AUDITOR`, `SYSTEM_ADMIN`, `WORKSHOP_TECHNICIAN` |
| `GET` | `/api/v1/reports/maintenance` | `PageResponse<Map<String, Object>>` | `ASSET_OFFICER`, `AUTHORIZED_MANAGER`, `AUDITOR`, `SYSTEM_ADMIN`, `WORKSHOP_TECHNICIAN` |
| `GET` | `/api/v1/reports/maintenance/history/{assetId}` | `List<Map<String, Object>>` | `ASSET_OFFICER`, `AUTHORIZED_MANAGER`, `AUDITOR`, `SYSTEM_ADMIN`, `WORKSHOP_TECHNICIAN` |
| `GET` | `/api/v1/reports/disposals` | `PageResponse<Map<String, Object>>` | `ASSET_OFFICER`, `AUTHORIZED_MANAGER`, `AUDITOR`, `SYSTEM_ADMIN` |
| `GET` | `/api/v1/reports/assets/lifecycle/{assetId}` | `AssetLifecycleReportResponse` | `ASSET_OFFICER`, `AUTHORIZED_MANAGER`, `AUDITOR`, `SYSTEM_ADMIN` |
| `GET` | `/api/v1/reports/management/summary` | `ManagementSummaryResponse` | `AUTHORIZED_MANAGER`, `AUDITOR`, `SYSTEM_ADMIN` |
| `GET` | `/api/v1/reports/history` | `PageResponse<ReportRecordResponse>` | `ASSET_OFFICER`, `AUTHORIZED_MANAGER`, `AUDITOR`, `SYSTEM_ADMIN` |
| `GET` | `/api/v1/audit/logs` | `PageResponse<AuditLogResponse>` | `AUDITOR`, `AUTHORIZED_MANAGER`, `SYSTEM_ADMIN`, `ASSET_OFFICER` |
| `GET` | `/api/v1/audit/logs/{auditId}` | `AuditLogResponse` | `AUDITOR`, `AUTHORIZED_MANAGER`, `SYSTEM_ADMIN`, `ASSET_OFFICER` |
| `GET` | `/api/v1/audit/entities/{entityType}/{entityId}` | `PageResponse<AuditLogResponse>` | `AUDITOR`, `AUTHORIZED_MANAGER`, `SYSTEM_ADMIN`, `ASSET_OFFICER` |
| `GET` | `/api/v1/audit/users/{userId}` | `PageResponse<AuditLogResponse>` | `AUDITOR`, `AUTHORIZED_MANAGER`, `SYSTEM_ADMIN` |

---

## 3. Identified Integration Gaps (Documented Only — Backend Unchanged)

1. **Missing CORS Policy on `api-gateway` (`GatewaySecurityConfig.java`):** No CORS headers (`Access-Control-Allow-Origin`) are configured on `http://localhost:8080` for `http://localhost:3000`. Direct browser XHR/Fetch calls to `:8080` will fail preflight unless proxied via Next.js server routes/rewrites or CORS is configured on `api-gateway` later.
2. **Missing User / Custodian / Technician Lookup API:** No `/api/v1/users` or `/api/v1/auth/me` endpoint exists. Requests requiring `custodianSubjectId`, `toCustodianSubjectId`, or `technicianSubjectId` currently require supplying Keycloak subject IDs directly unless a directory lookup endpoint or manual input is used.
3. **Gateway Does Not Route Downstream Health or OpenAPI Docs:** `http://localhost:8080` routes only `/api/v1/**`; `/actuator/health` on `:8080` checks `api-gateway` itself, while service OpenAPI specs live on `:8081`–`:8083`.
4. **No Pre-Seeded Realm Users in `asset-erp-realm.json`:** `"users": []` is empty by design; test users must be created manually in Keycloak (`http://localhost:8180`).
5. **No Asset/Audit Delete Endpoints (Intentional):** Assets are retired only via `/api/v1/disposals/**`, and audit logs are immutable read-only endpoints.

