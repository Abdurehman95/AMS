# 03 – Advanced Services and Integration

## Phase 3: Workshop Maintenance, Disposal, Reporting, and System Quality

| Document Information | Details |
|---|---|
| Project | Integrated Fixed Asset and Workshop Management System (Asset-ERP) |
| Phase | Phase 3 – Advanced Services and Integration |
| Document | 03-advanced-services-and-integration.md |
| Scope | Backend development only |
| Backend Technology | Java 24, Spring Boot, Spring Cloud |
| Service Discovery | Netflix Eureka |
| API Gateway | Spring Cloud Gateway |
| Database | PostgreSQL 16 |
| ORM | Spring Data JPA / Hibernate |
| Database Migration | Flyway |
| Authentication | Keycloak / Spring Security |
| Testing | JUnit, Mockito, Testcontainers |
| Containerization | Docker / Docker Compose |
| CI | GitHub Actions |

---

## 1. Overview

Phase 3 completes the advanced backend capabilities of the Integrated Fixed Asset and Workshop Management System (Asset-ERP). It builds upon the backend foundation and core business services established in Phases 1 and 2.

This phase focuses on workshop maintenance management, maintenance approval, spare parts and material consumption, asset disposal, reporting, audit logging, service integration, and backend quality assurance.

The objective is to ensure that the system supports the complete fixed-asset lifecycle, from registration and assignment through maintenance, condition monitoring, and eventual disposal. All operations must enforce role-based authorization, preserve asset history, maintain transactional data integrity, and provide reliable REST APIs for future frontend integration.

### 1.1 Scope

This phase includes:

- Maintenance request management.
- Asset inspection and diagnosis.
- Maintenance execution and completion.
- Approval of major maintenance activities.
- Spare parts and material consumption records.
- Asset disposal requests and approval.
- Disposal completion and historical records.
- Asset inventory and lifecycle reports.
- Audit logging and accountability.
- Integration between backend services.
- Integration, security, and end-to-end backend testing.

### 1.2 Scope Restrictions

- Backend implementation only. No Next.js pages, components, or frontend tasks.
- No outsourced maintenance or external garage/provider workflows.
- No replacement of the existing Keycloak authentication configuration.
- No changes to previously established authentication or authorization mechanisms unless a specific backend requirement requires an extension.
- Existing Phase 1 and Phase 2 implementations must be reused rather than duplicated.
- All APIs must remain suitable for integration with a future role-based frontend.

### 1.3 Architectural Context

The system follows a service-oriented backend architecture.

| Component | Responsibility |
|---|---|
| Spring Cloud Gateway | Central API entry point and request routing |
| Eureka Server | Service registration and discovery |
| Asset Service | Asset registration, assignment, and lifecycle information |
| Maintenance Service | Maintenance requests, inspection, diagnosis, repair, and maintenance records |
| Disposal Service | Disposal requests, approval, and disposal records |
| Reporting Service | Asset, assignment, maintenance, and disposal reports |
| Keycloak | Authentication and identity management |
| Spring Security | JWT validation and backend authorization |
| PostgreSQL | Persistent relational data storage |
| Flyway | Database schema versioning and migrations |

**Architecture note:** Reuse the existing service boundaries established in Phases 1 and 2. If disposal or reporting already belongs to an existing service, extend that service rather than introducing a duplicate microservice.

---

## 2. Maintenance Management

### 2.1 Purpose and Overview

The Maintenance Management module manages the internal maintenance lifecycle of organizational assets. It allows Department / Asset Custodians to report asset problems, Asset Officers to coordinate maintenance requests, and Workshop Technicians to inspect, diagnose, repair, and record maintenance activities.

The module must maintain a complete history of maintenance activities associated with each asset. It must also ensure that maintenance records are linked to the correct asset and that asset condition and availability are updated according to the maintenance outcome.

All maintenance activities are performed internally by authorized workshop personnel. The system does not include outsourced maintenance providers.

### 2.2 Functional Requirements

The following requirement references are provisional and must be checked against the approved SRS.

| Requirement ID | Requirement | Description |
|---|---|---|
| FR-16 | Maintenance Request Management | The system shall allow authorized users to create and manage maintenance requests for organizational assets. |
| FR-17 | Asset Inspection | The system shall allow Workshop Technicians to inspect assets and record inspection findings. |
| FR-18 | Fault Diagnosis | The system shall allow Workshop Technicians to record diagnosed faults, causes, and recommended repair activities. |
| FR-19 | Maintenance Execution | The system shall allow Workshop Technicians to record repair activities and update maintenance progress. |
| FR-20 | Maintenance History | The system shall maintain historical maintenance records associated with each asset. |

### 2.3 Main Entities and Database Tables

| Entity / Table | Description | Relationship |
|---|---|---|
| maintenance_requests | Stores maintenance requests submitted for assets. | References assets. |
| maintenance_inspections | Stores inspection details and findings. | References maintenance_requests. |
| maintenance_diagnoses | Stores diagnosed faults and recommended actions. | References maintenance_requests. |
| maintenance_work_records | Stores repair activities and completion details. | References maintenance_requests. |
| assets | Stores the asset's current status and condition. | Referenced by maintenance_requests. |
| asset_condition_history | Records historical changes to asset condition. | References assets and, where applicable, maintenance records. |

### 2.4 Entity Relationships

- One asset may have multiple maintenance requests.
- Each maintenance request belongs to one asset.
- One maintenance request may have multiple inspection records.
- A maintenance request may have one or more diagnosis records where the workflow requires reassessment.
- A maintenance request may have multiple work records if repairs are performed in stages.
- Maintenance completion may produce an asset condition history record.
- Maintenance records must remain associated with the original asset even after the asset is disposed of.

### 2.5 REST API Endpoints

Base path: `/api/v1/maintenance`

| Method | Endpoint | Description |
|---|---|---|
| POST | `/requests` | Create a maintenance request. |
| GET | `/requests` | Retrieve maintenance requests using supported filters. |
| GET | `/requests/{requestId}` | Retrieve a specific maintenance request. |
| PATCH | `/requests/{requestId}/assign` | Assign a maintenance request to a Workshop Technician. |
| PATCH | `/requests/{requestId}/status` | Update the maintenance request status according to permitted transitions. |
| POST | `/requests/{requestId}/inspections` | Record an asset inspection. |
| GET | `/requests/{requestId}/inspections` | Retrieve inspection records. |
| POST | `/requests/{requestId}/diagnoses` | Record a diagnosis. |
| GET | `/requests/{requestId}/diagnoses` | Retrieve diagnosis records. |
| POST | `/requests/{requestId}/work-records` | Record repair activities. |
| GET | `/requests/{requestId}/work-records` | Retrieve repair records. |
| POST | `/requests/{requestId}/complete` | Complete a maintenance request after validation. |
| GET | `/assets/{assetId}/history` | Retrieve maintenance history for an asset. |

### 2.6 Relevant User Roles

| Role | Responsibilities |
|---|---|
| Department / Asset Custodian | Report asset faults and submit maintenance requests. |
| Asset Officer | Review requests, coordinate maintenance, and monitor progress. |
| Workshop Technician | Inspect, diagnose, repair, and record maintenance activities. |
| Authorized Manager | Review major maintenance activities requiring approval. |
| Auditor / Management | Review maintenance history and accountability records. |
| System Administrator | Manage system-level access and configuration. |
| Store Officer | No direct maintenance execution responsibility; may support inventory-related processes where authorized. |

### 2.7 Security and Audit

- Require authentication for all maintenance endpoints.
- Enforce role-based access using Keycloak roles and Spring Security.
- Only authorized custodians may submit requests for assets assigned to them, subject to the existing assignment model.
- Only authorized Asset Officers may coordinate and assign maintenance requests.
- Only authorized Workshop Technicians may create inspection, diagnosis, and repair records.
- Completed maintenance records must not be silently overwritten or deleted.
- Record the user, timestamp, operation, and affected maintenance request for important changes.
- Validate asset ownership and request relationships before performing operations.

---

## 3. Maintenance Approval

### 3.1 Purpose and Overview

The Maintenance Approval module controls maintenance activities that require authorization before execution. It ensures that major repair activities are reviewed by an Authorized Manager before the Workshop Technician proceeds.

The approval process must provide a traceable decision history, including the approval status, responsible manager, decision date, and comments. Routine maintenance activities that do not require management approval should continue through the normal maintenance workflow.

The system must enforce approval rules on the backend rather than relying exclusively on frontend validation.

### 3.2 Functional Requirements

| Requirement ID | Requirement | Description |
|---|---|---|
| FR-21 | Major Maintenance Approval | The system shall require management approval for maintenance activities classified as major. |
| FR-22 | Approval Decision Management | The system shall allow authorized managers to approve or reject submitted major maintenance requests. |
| FR-23 | Approval History | The system shall maintain a history of maintenance approval decisions. |

**Note:** The exact criteria defining major maintenance, including any financial thresholds or maintenance categories, must follow the approved SRS and organizational policy. Do not invent a monetary threshold during implementation.

### 3.3 Main Entities and Database Tables

| Entity / Table | Description | Relationship |
|---|---|---|
| maintenance_approvals | Stores approval decisions and related information. | References maintenance_requests. |
| maintenance_requests | Stores the maintenance request requiring approval. | May have associated approval records. |
| user_accounts | Stores application-level user references. | Identifies the manager making an approval decision. |
| audit_logs | Stores approval-related audit events. | References the affected entity and actor. |

### 3.4 Entity Relationships

- One maintenance request may have one or more approval records if the business workflow supports resubmission.
- Each approval record belongs to one maintenance request.
- Each approval decision is associated with an authorized manager.
- Approval decisions must be retained as historical records.
- A rejected request must not proceed to major repair execution without a valid subsequent approval.

### 3.5 REST API Endpoints

Base path: `/api/v1/maintenance`

| Method | Endpoint | Description |
|---|---|---|
| POST | `/requests/{requestId}/submit-approval` | Submit a major maintenance request for approval. |
| GET | `/approvals/pending` | Retrieve pending maintenance approvals. |
| GET | `/requests/{requestId}/approvals` | Retrieve approval history for a maintenance request. |
| PATCH | `/approvals/{approvalId}/approve` | Approve a major maintenance request. |
| PATCH | `/approvals/{approvalId}/reject` | Reject a major maintenance request with a reason. |

### 3.6 Relevant User Roles

| Role | Responsibilities |
|---|---|
| Asset Officer | Submit qualifying maintenance requests for approval. |
| Authorized Manager | Approve or reject major maintenance requests. |
| Workshop Technician | Execute major maintenance only after the required approval is granted. |
| Auditor / Management | Review approval decisions and history. |
| System Administrator | Manage role configuration and access policies. |

### 3.7 Security and Audit

- Only users with the appropriate management authorization may approve or reject major maintenance.
- A user must not approve a request unless the user has the required permission.
- Approval decisions must be associated with the authenticated user's identity.
- Approval endpoints must validate the current request and approval status.
- Repeated approval or rejection of an already finalized approval must be prevented.
- Record the decision, actor, timestamp, and comments.
- Preserve rejected and approved decisions for accountability.

---

## 4. Spare Parts and Materials Management

### 4.1 Purpose and Overview

The Spare Parts and Materials Management module records parts and materials consumed during internal workshop maintenance activities. It provides traceability between maintenance work and the resources used to repair organizational assets.

The module must allow authorized Workshop Technicians to record the spare parts and materials used during a maintenance activity, including quantities and relevant references. This information supports maintenance cost analysis, asset history, inventory accountability, and future reporting.

This module records maintenance consumption. It must not introduce an independent procurement or external supplier workflow unless such functionality is explicitly included in the approved SRS.

### 4.2 Functional Requirements

| Requirement ID | Requirement | Description |
|---|---|---|
| FR-24 | Spare Parts Recording | The system shall allow authorized users to record spare parts consumed during maintenance. |
| FR-25 | Material Consumption Recording | The system shall record materials and quantities consumed during maintenance activities. |
| FR-26 | Maintenance Resource History | The system shall maintain a history of parts and materials associated with maintenance records. |

### 4.3 Main Entities and Database Tables

| Entity / Table | Description | Relationship |
|---|---|---|
| spare_parts | Stores spare part information. | Referenced by maintenance_material_usage. |
| maintenance_material_usage | Records spare parts or materials consumed during maintenance. | References maintenance_requests and, where applicable, spare_parts. |
| maintenance_requests | Identifies the maintenance activity consuming the resources. | Parent of maintenance_material_usage. |
| maintenance_work_records | Stores repair activities associated with resource consumption. | May be referenced by usage records. |

### 4.4 Entity Relationships

- One maintenance request may have multiple material usage records.
- One spare part may appear in multiple maintenance usage records.
- Each usage record must reference the maintenance activity to which it belongs.
- Quantity and unit information must be stored for each consumption record.
- Historical usage records must remain available after maintenance completion.

### 4.5 REST API Endpoints

Base path: `/api/v1/maintenance`

| Method | Endpoint | Description |
|---|---|---|
| POST | `/spare-parts` | Register a spare part reference. |
| GET | `/spare-parts` | Retrieve available spare part records. |
| GET | `/spare-parts/{partId}` | Retrieve a specific spare part. |
| POST | `/requests/{requestId}/materials` | Record material or spare part consumption. |
| GET | `/requests/{requestId}/materials` | Retrieve materials consumed during maintenance. |
| GET | `/assets/{assetId}/materials-history` | Retrieve material usage history associated with an asset. |

### 4.6 Relevant User Roles

| Role | Responsibilities |
|---|---|
| Workshop Technician | Record parts and materials consumed during maintenance. |
| Asset Officer | Review maintenance resource usage. |
| Store Officer | Support spare part availability information if an existing store inventory process is integrated. |
| Authorized Manager | Review major maintenance resource usage where required. |
| Auditor / Management | Review resource consumption records. |
| System Administrator | Manage system configuration and access policies. |

### 4.7 Security and Audit

- Only authorized personnel may create or update consumption records.
- Validate that the referenced maintenance request exists.
- Validate that quantities are positive and units are valid.
- Prevent unauthorized changes to completed maintenance records.
- Record the actor and timestamp for material usage creation and modification.
- If spare part availability is integrated with the Store module, enforce inventory consistency within the appropriate transaction or integration workflow.

**Implementation assumption:** The SRS must determine whether spare parts are merely recorded or whether the system also deducts them from store inventory. Do not implement automatic stock deduction without confirming that requirement.

---

## 5. Disposal Management

### 5.1 Purpose and Overview

The Disposal Management module manages the final stage of the fixed-asset lifecycle. It allows authorized Asset Officers to initiate disposal requests for assets that are no longer suitable for organizational use, while ensuring that disposal decisions are reviewed and approved by an Authorized Manager.

The module must preserve disposal request details, approval decisions, disposal completion information, and the relationship between the disposed asset and its historical records.

An asset must not be marked as disposed before the required approval and disposal completion steps have been performed.

### 5.2 Functional Requirements

| Requirement ID | Requirement | Description |
|---|---|---|
| FR-27 | Asset Disposal Request | The system shall allow authorized users to initiate asset disposal requests. |
| FR-28 | Disposal Approval and Recording | The system shall support management approval and recording of completed asset disposal activities. |

**Note:** FR-27 and FR-28 are provisional mappings. Confirm the exact requirement identifiers and wording against the approved SRS.

### 5.3 Main Entities and Database Tables

| Entity / Table | Description | Relationship |
|---|---|---|
| asset_disposal_requests | Stores asset disposal requests and their status. | References assets. |
| disposal_records | Stores completed disposal information. | References asset_disposal_requests and assets. |
| assets | Stores the asset's current lifecycle status. | Referenced by disposal requests and records. |
| asset_condition_history | Stores historical asset condition information. | References assets. |
| user_accounts | Identifies the users involved in disposal decisions. | Referenced by request and approval records. |
| audit_logs | Stores disposal-related audit events. | References the affected records and actor. |

### 5.4 Entity Relationships

- One asset may have disposal request history, subject to the system's disposal rules.
- Each disposal request belongs to one asset.
- A disposal request must retain its initiating user and submission date.
- Disposal approval decisions must be traceable.
- A completed disposal record must reference the approved disposal request.
- Disposal must update the asset's lifecycle status.
- Historical asset assignments, maintenance records, and audit records must remain accessible after disposal.

### 5.5 REST API Endpoints

Base path: `/api/v1/disposals`

| Method | Endpoint | Description |
|---|---|---|
| POST | `/requests` | Create an asset disposal request. |
| GET | `/requests` | Retrieve disposal requests using supported filters. |
| GET | `/requests/{requestId}` | Retrieve a specific disposal request. |
| PATCH | `/requests/{requestId}/submit` | Submit a disposal request for approval. |
| GET | `/approvals/pending` | Retrieve pending disposal approvals. |
| PATCH | `/approvals/{requestId}/approve` | Approve an asset disposal request. |
| PATCH | `/approvals/{requestId}/reject` | Reject a disposal request with a reason. |
| POST | `/requests/{requestId}/complete` | Record completion of an approved disposal. |
| GET | `/assets/{assetId}/history` | Retrieve disposal history for an asset. |

### 5.6 Relevant User Roles

| Role | Responsibilities |
|---|---|
| Asset Officer | Initiate disposal requests and manage disposal records. |
| Authorized Manager | Approve or reject disposal requests. |
| Department / Asset Custodian | Provide relevant asset condition or disposal information when required. |
| Auditor / Management | Review disposal decisions and completed disposal records. |
| System Administrator | Manage access and system configuration. |
| Store Officer | Support asset-related records where the existing receiving or inventory workflow requires it. |
| Workshop Technician | Provide maintenance and condition information where relevant to disposal assessment. |

### 5.7 Security and Audit

- Only authorized Asset Officers may initiate disposal requests.
- Only Authorized Managers may approve or reject disposal requests.
- Only authorized users may complete an approved disposal.
- Prevent disposal completion when approval is missing or rejected.
- Prevent disposal of an asset that is already disposed.
- Preserve all previous asset records and relationships.
- Record disposal initiation, approval, rejection, and completion events.
- Capture the responsible user and timestamp for each significant operation.

---

## 6. Reporting

### 6.1 Purpose and Overview

The Reporting module provides structured backend reporting capabilities for asset inventory, assignment, maintenance, and disposal. It enables authorized users to retrieve accurate information about organizational assets and their lifecycle activities.

Reports must use the authoritative data stored by the relevant business services. The reporting implementation must support filtering, pagination, date ranges, and appropriate access restrictions. Reports should provide a consistent view of asset ownership, assignment, maintenance history, and disposal status.

### 6.2 Functional Requirements

| Requirement ID | Requirement | Description |
|---|---|---|
| FR-29 | Asset Inventory Reporting | The system shall generate reports containing registered organizational asset information. |
| FR-30 | Asset Assignment Reporting | The system shall generate reports showing asset assignments and custodians. |
| FR-31 | Maintenance Reporting | The system shall generate reports on maintenance requests, activities, and history. |
| FR-32 | Disposal Reporting | The system shall generate reports on disposal requests, approvals, and completed disposals. |

**Note:** These reporting IDs are proposed placeholders. Confirm their exact numbering against the SRS.

### 6.3 Main Entities and Database Tables

| Entity / Table | Description | Relationship |
|---|---|---|
| report_records | Stores report generation metadata where report history is required. | References the report creator. |
| assets | Provides asset inventory information. | Source of asset reports. |
| asset_assignments | Provides assignment and custodian information. | Source of assignment reports. |
| maintenance_requests | Provides maintenance request and status information. | Source of maintenance reports. |
| maintenance_work_records | Provides repair and maintenance execution details. | Source of maintenance reports. |
| asset_disposal_requests | Provides disposal request information. | Source of disposal reports. |
| disposal_records | Provides completed disposal information. | Source of disposal reports. |

### 6.4 Entity Relationships and Data Sources

- Inventory reports use asset registration and classification data.
- Assignment reports use asset assignment and department information.
- Maintenance reports use maintenance requests, inspections, diagnoses, and work records.
- Disposal reports use disposal requests, approval information, and disposal records.
- Report metadata may store the creator, report type, generation time, and applied filters.
- Reporting must not modify source business records.

### 6.5 REST API Endpoints

Base path: `/api/v1/reports`

| Method | Endpoint | Description |
|---|---|---|
| GET | `/assets/inventory` | Generate an asset inventory report. |
| GET | `/assets/assignments` | Generate an asset assignment report. |
| GET | `/maintenance` | Generate a maintenance activity report. |
| GET | `/maintenance/history/{assetId}` | Retrieve maintenance history for an asset. |
| GET | `/disposals` | Generate an asset disposal report. |
| GET | `/assets/lifecycle/{assetId}` | Retrieve a consolidated lifecycle report for an asset. |
| GET | `/history` | Retrieve report generation history where supported. |

### 6.6 Relevant User Roles

| Role | Responsibilities |
|---|---|
| Asset Officer | Generate asset inventory, assignment, and lifecycle reports. |
| Authorized Manager | Review organizational asset and maintenance reports. |
| Auditor / Management | Access reports required for audit and accountability. |
| Workshop Technician | Access maintenance-related reports within assigned responsibilities. |
| Department / Asset Custodian | Access permitted information about assigned assets. |
| Store Officer | Access receiving and inventory-related information within authorized scope. |
| System Administrator | Manage system-level reporting access and configuration. |

### 6.7 Security and Audit

- Enforce role-based access for each report type.
- Restrict users to information permitted by their role and organizational scope.
- Apply pagination and filter validation to avoid excessive database queries.
- Ensure reports do not expose unauthorized personal or organizational information.
- Record report generation activities where audit history is required.
- Ensure report generation does not modify asset or maintenance data.
- Apply consistent date, status, and department filters.

**Implementation assumption:** PDF, Excel, and other export formats should only be implemented if they are required by the SRS. The core reporting APIs should be completed independently of any future frontend export functionality.

---

## 7. Audit Logging and Accountability

### 7.1 Purpose and Overview

The Audit Logging module records important operations performed by authenticated users across the Asset-ERP backend. It provides accountability and traceability for asset registration, assignment, transfer, maintenance, approval, disposal, and other significant lifecycle activities.

Audit records must provide sufficient information to identify who performed an operation, what was affected, when it occurred, and the result of the operation.

Audit logging must be implemented consistently across the backend services. It must not depend exclusively on frontend activity tracking.

### 7.2 Functional Requirements

| Requirement ID | Requirement | Description |
|---|---|---|
| FR-33 | User Activity Logging | The system shall record important user activities performed through the backend. |
| FR-34 | Record Change Tracking | The system shall preserve relevant information about significant changes to business records. |
| FR-35 | Audit History Access | The system shall allow authorized users to retrieve audit information for accountability. |

**Note:** These requirement IDs are provisional and must be verified against the SRS.

### 7.3 Main Entities and Database Tables

| Entity / Table | Description | Relationship |
|---|---|---|
| audit_logs | Stores user activity and significant business operation records. | References the actor and affected entity through identifiers. |
| user_accounts | Stores application-level user references. | Identifies the actor. |
| assets | Represents assets affected by audited operations. | May be referenced by audit records. |
| maintenance_requests | Represents maintenance records affected by audited operations. | May be referenced by audit records. |
| asset_disposal_requests | Represents disposal records affected by audited operations. | May be referenced by audit records. |
| asset_assignments | Represents assignment records affected by audited operations. | May be referenced by audit records. |

### 7.4 Recommended Audit Fields

| Field | Description |
|---|---|
| id | Unique audit record identifier. |
| actor_id | Authenticated application user identifier. |
| action | Operation performed, such as CREATE, UPDATE, APPROVE, or REJECT. |
| entity_type | Type of affected business entity. |
| entity_id | Identifier of the affected record. |
| old_values | Relevant previous values where change tracking is required. |
| new_values | Relevant new values where change tracking is required. |
| timestamp | Date and time of the operation. |
| service_name | Backend service that generated the event. |
| correlation_id | Identifier used to correlate related requests across services. |
| result | Operation outcome where applicable. |

Sensitive credentials, access tokens, passwords, and unnecessary personal information must never be stored in audit records.

### 7.5 REST API Endpoints

Base path: `/api/v1/audit`

| Method | Endpoint | Description |
|---|---|---|
| GET | `/logs` | Retrieve audit logs using supported filters. |
| GET | `/logs/{auditId}` | Retrieve a specific audit record. |
| GET | `/entities/{entityType}/{entityId}` | Retrieve audit history for a business entity. |
| GET | `/users/{userId}` | Retrieve permitted audit activity for a user. |

Audit creation should be performed internally by backend services. A public endpoint for arbitrary audit creation must not be exposed.

### 7.6 Relevant User Roles

| Role | Responsibilities |
|---|---|
| Auditor / Management | Review audit records and accountability history. |
| Authorized Manager | Review relevant approval and management activity. |
| Asset Officer | Access audit information within authorized operational responsibilities. |
| System Administrator | Manage audit-related system configuration where permitted. |
| Store Officer | No unrestricted audit access; access must follow assigned permissions. |
| Department / Asset Custodian | No unrestricted audit access. |
| Workshop Technician | No unrestricted audit access. |

### 7.7 Security and Audit

- Audit creation must be performed by trusted backend components.
- Audit retrieval must require explicit authorization.
- Audit records must not be editable or deletable through ordinary business APIs.
- Use the authenticated identity from the validated security context.
- Capture timestamps consistently.
- Correlate distributed operations using correlation identifiers.
- Avoid storing passwords, JWTs, refresh tokens, and other secrets.
- Restrict access to audit data to authorized roles.
- Ensure that failed operations are logged where required by the security and audit policy.

**Implementation note:** If the services use separate databases, audit events should be stored in the appropriate service-owned audit store or forwarded to a dedicated audit component. Do not directly access another service's database to create audit records.

---

## 8. Service Integration

### 8.1 Purpose and Overview

The Service Integration module ensures that the Asset-ERP backend services communicate through well-defined REST APIs and service discovery mechanisms. Spring Cloud Gateway provides a central API entry point, while Netflix Eureka provides service registration and discovery.

The integration layer must support reliable communication between the Asset, Maintenance, Disposal, and Reporting services without creating direct database dependencies between services.

The services must maintain clear ownership of their business data and expose only the APIs required by other services.

### 8.2 Functional and Technical Requirements

| Requirement ID | Requirement | Description |
|---|---|---|
| NFR-01 | Service Discovery | Backend services shall register with Eureka and discover other services through the service registry. |
| NFR-02 | Centralized API Routing | External API requests shall be routed through Spring Cloud Gateway. |
| NFR-03 | Secure Service Communication | Service endpoints shall enforce appropriate authentication and authorization. |
| NFR-04 | Data Ownership | Each business service shall maintain ownership of its own data. |
| NFR-05 | Integration Reliability | Service communication shall handle expected errors and failures without corrupting business data. |
| NFR-06 | API Consistency | Services shall expose consistent versioned REST APIs. |

**Note:** These are technical NFR references for this implementation document, not confirmed SRS identifiers.

### 8.3 Main Components and Data Ownership

| Component / Service | Responsibility | Data Ownership |
|---|---|---|
| API Gateway | External request routing and gateway-level security integration. | No business data ownership. |
| Eureka Server | Service registration and discovery. | Service registry information. |
| Asset Service | Asset registration, assignment, condition, and lifecycle data. | Asset-related database/schema. |
| Maintenance Service | Maintenance requests, inspections, diagnoses, work records, and material usage. | Maintenance-related database/schema. |
| Disposal Service | Disposal requests, decisions, and completion records. | Disposal-related database/schema. |
| Reporting Service | Reporting and report metadata. | Reporting-related database/schema. |
| Keycloak | Authentication and identity management. | Identity data managed by Keycloak. |

### 8.4 Service Relationships

- The Gateway routes incoming requests to registered backend services.
- Eureka provides service discovery for registered applications.
- Maintenance Service retrieves required asset information through Asset Service APIs.
- Disposal Service validates asset information through Asset Service APIs before disposal operations.
- Reporting Service obtains required business data through supported service APIs or approved reporting integration mechanisms.
- Business services must not directly read or write another service's database.
- Keycloak provides identity information, while Spring Security validates JWTs and enforces backend authorization.

### 8.5 REST API and Gateway Routing

The following routes are illustrative and must be aligned with the actual service names and application configuration.

| Method | Gateway Path | Destination Service | Description |
|---|---|---|---|
| ALL | `/api/v1/assets/**` | Asset Service | Routes asset-related operations. |
| ALL | `/api/v1/maintenance/**` | Maintenance Service | Routes maintenance operations. |
| ALL | `/api/v1/disposals/**` | Disposal Service | Routes disposal operations. |
| ALL | `/api/v1/reports/**` | Reporting Service | Routes reporting operations. |
| ALL | `/api/v1/audit/**` | Audit component / authorized service | Routes audit retrieval operations. |

### 8.6 Relevant User Roles

The integration layer does not introduce new business roles.

All existing roles must be preserved:

- System Administrator
- Store Officer
- Asset Officer
- Department / Asset Custodian
- Workshop Technician
- Authorized Manager
- Auditor / Management

Authorization must be enforced by the relevant business service. Gateway routing must not be treated as a replacement for service-level authorization.

### 8.7 Security and Integration

- Validate JWTs using the established Keycloak configuration.
- Preserve existing role and permission mappings.
- Apply service-level authorization to protected business endpoints.
- Do not expose Eureka administration endpoints publicly.
- Restrict internal service endpoints to authorized communication paths.
- Configure request timeouts and controlled error handling.
- Use correlation IDs to trace requests across services.
- Avoid passing credentials or tokens into application logs.
- Use service discovery rather than hardcoded service IP addresses.
- Avoid direct cross-service database access.
- Maintain API versioning and backward compatibility where practical.

### 8.8 Integration Failure Handling

| Scenario | Expected Backend Behavior |
|---|---|
| Eureka unavailable | Existing service instances should handle discovery failures according to configured resilience behavior. |
| Destination service unavailable | Return a controlled service-unavailable response. |
| Invalid JWT | Reject the request with an appropriate unauthorized response. |
| Insufficient role permission | Reject the request with an appropriate forbidden response. |
| Invalid business reference | Return a meaningful validation or not-found response. |
| Service timeout | Return a controlled timeout or gateway error response. |
| Duplicate request | Prevent duplicate business operations where idempotency is required. |

---

## 9. Testing and Backend Quality Assurance

### 9.1 Purpose and Overview

The Testing module ensures that the advanced backend functionality is correct, secure, reliable, and consistent with the business requirements. Testing must cover individual business rules, database persistence, service integration, authorization, and complete backend workflows.

The implementation must reuse the existing testing conventions established in Phases 1 and 2. Tests must verify both successful operations and expected failure conditions.

### 9.2 Functional and Quality Requirements

| Requirement ID | Requirement | Description |
|---|---|---|
| NFR-07 | Unit Testing | Business logic shall be tested independently using automated unit tests. |
| NFR-08 | Integration Testing | Database persistence and service integration shall be verified through automated tests. |
| NFR-09 | Security Testing | Protected endpoints shall be tested for authentication and authorization behavior. |
| NFR-10 | Workflow Testing | Critical business workflows shall be tested from initiation through completion. |
| NFR-11 | Regression Testing | Changes shall not break previously implemented Phase 1 and Phase 2 functionality. |

**Note:** These NFR identifiers are proposed implementation references. Confirm them against the approved SRS.

### 9.3 Testing Tools

| Tool | Purpose |
|---|---|
| JUnit 5 | Backend unit and integration test framework. |
| Mockito | Mocking dependencies and isolating business logic. |
| Spring Boot Test | Testing Spring application components and configurations. |
| Spring Security Test | Testing authorization and security behavior. |
| Testcontainers | Running PostgreSQL and other required dependencies in isolated test environments. |
| MockMvc | Testing Spring MVC REST endpoints. |
| Maven | Running automated backend test suites. |

### 9.4 Main Testing Areas

#### 9.4.1 Maintenance Testing

- Create a maintenance request for a valid asset.
- Reject a request referencing a nonexistent asset.
- Verify that only authorized users can assign maintenance requests.
- Record inspection findings.
- Record diagnosis details.
- Record repair activities.
- Complete a maintenance request using valid state transitions.
- Verify that maintenance history is associated with the correct asset.
- Verify that completed records cannot be modified through unauthorized operations.

#### 9.4.2 Maintenance Approval Testing

- Submit a major maintenance request for approval.
- Verify that a pending approval is visible to authorized managers.
- Approve a valid request.
- Reject a valid request with a reason.
- Prevent unauthorized users from approving requests.
- Prevent execution of major maintenance before approval.
- Prevent duplicate decisions on a finalized approval.

#### 9.4.3 Spare Parts and Materials Testing

- Register or retrieve a valid spare part reference.
- Record material usage for an existing maintenance request.
- Reject invalid or negative quantities.
- Reject usage records referencing nonexistent maintenance requests.
- Verify material usage history.
- Verify that completed maintenance records retain their resource history.

#### 9.4.4 Disposal Testing

- Create a disposal request for a valid asset.
- Submit a disposal request for approval.
- Approve and reject disposal requests.
- Prevent disposal completion before approval.
- Prevent disposal of an already disposed asset.
- Verify that completed disposal records remain accessible.
- Verify that previous asset history is preserved.

#### 9.4.5 Reporting Testing

- Generate an asset inventory report.
- Generate an assignment report.
- Generate a maintenance report.
- Generate a disposal report.
- Verify date and status filters.
- Verify pagination.
- Verify role-based report access.
- Verify that report generation does not modify business records.

#### 9.4.6 Audit Testing

- Verify that significant operations generate audit records.
- Verify that audit records contain the correct actor and timestamp.
- Verify that sensitive credentials are not included.
- Verify that unauthorized users cannot retrieve restricted audit records.
- Verify that ordinary business APIs cannot modify audit records.

#### 9.4.7 Service Integration Testing

- Verify service registration with Eureka.
- Verify Gateway routing to backend services.
- Verify JWT validation for protected requests.
- Verify service-to-service communication.
- Verify controlled handling of unavailable services.
- Verify that business services do not directly access other services' databases.

### 9.5 Testing Roles and Security Scenarios

| Role | Test Scenarios |
|---|---|
| System Administrator | Verify permitted system-level access and restricted business operations. |
| Store Officer | Verify authorized receiving and inventory-related access. |
| Asset Officer | Verify maintenance coordination, asset operations, and disposal initiation. |
| Department / Asset Custodian | Verify maintenance request submission and access to assigned assets. |
| Workshop Technician | Verify inspection, diagnosis, repair, and material recording permissions. |
| Authorized Manager | Verify major maintenance and disposal approval permissions. |
| Auditor / Management | Verify authorized reporting and audit-history access. |

### 9.6 Definition of Testing Completion

- All new unit tests pass.
- All relevant database integration tests pass.
- All critical security tests pass.
- All critical backend workflows pass.
- Existing Phase 1 and Phase 2 tests remain successful.
- No unresolved critical test failures remain.
- Tests execute successfully through the Maven build.

---

## 10. Cross-Service Data Integrity and Transaction Management

### 10.1 Purpose

Advanced lifecycle operations may involve multiple backend services. This section defines the rules required to preserve data consistency without violating service ownership.

### 10.2 Data Integrity Rules

| Rule ID | Rule | Description |
|---|---|---|
| INT-01 | Asset Reference Validation | Maintenance and disposal operations must validate the referenced asset. |
| INT-02 | Maintenance Approval Enforcement | Major maintenance must not proceed without required approval. |
| INT-03 | Disposal Approval Enforcement | Disposal completion must not proceed without required approval. |
| INT-04 | Lifecycle History Preservation | Maintenance and disposal must not erase historical asset information. |
| INT-05 | Service Data Ownership | Services must not directly modify another service's database. |
| INT-06 | Duplicate Prevention | Critical operations must prevent unintended duplicate submissions or completion records. |
| INT-07 | Audit Consistency | Important business operations must generate appropriate audit records. |

### 10.3 Transaction Management

- Use Spring `@Transactional` for operations contained within a single service and database.
- Keep database transactions as short as practical.
- Do not attempt to use a single local database transaction across independent microservices.
- Use explicit service APIs for cross-service validation.
- If a workflow spans multiple services, define failure handling and compensation behavior.
- Consider an outbox pattern for reliable publication of important domain events if asynchronous messaging is introduced.
- Do not introduce Kafka, RabbitMQ, or another message broker unless it is approved as part of the architecture.

### 10.4 Lifecycle Consistency

The following lifecycle rules must be enforced:

1. An asset under maintenance must retain its identity and historical records.
2. Maintenance status changes must follow valid workflow transitions.
3. Major maintenance requiring approval must not proceed before approval.
4. Disposal must not bypass the approval process.
5. A disposed asset must not be treated as an active assignable asset.
6. Disposal must preserve previous assignments and maintenance history.
7. All significant lifecycle transitions must be traceable.

---

## 11. Database Migration and Schema Management

### 11.1 Purpose

All database changes introduced during Phase 3 must be managed through Flyway. Migrations must follow the existing database ownership boundaries established in previous phases.

### 11.2 Database Tables

The following tables represent the primary Phase 3 data structures. Reuse tables already created in Phase 1 or Phase 2 rather than creating duplicates.

| Table | Owning Service | Purpose |
|---|---|---|
| maintenance_requests | Maintenance Service | Maintenance request records. |
| maintenance_inspections | Maintenance Service | Inspection results. |
| maintenance_diagnoses | Maintenance Service | Diagnosis information. |
| maintenance_approvals | Maintenance Service | Major maintenance approval history. |
| maintenance_work_records | Maintenance Service | Repair execution records. |
| spare_parts | Maintenance Service or existing inventory owner | Spare part references, according to approved ownership. |
| maintenance_material_usage | Maintenance Service | Parts and materials consumed during maintenance. |
| asset_disposal_requests | Disposal Service | Disposal request records. |
| disposal_records | Disposal Service | Completed disposal information. |
| report_records | Reporting Service | Report generation metadata where required. |
| audit_logs | Existing audit owner or dedicated audit component | Audit history. |

### 11.3 Migration Requirements

- Use versioned Flyway SQL migration files.
- Follow the naming convention `V{version}__{description}.sql`.
- Never modify an already-applied migration in a shared or established environment.
- Add new migrations for schema changes.
- Define primary keys, foreign keys, unique constraints, and indexes where appropriate.
- Define appropriate column types and nullability.
- Add database constraints for essential data integrity rules.
- Ensure migration scripts are repeatable in a clean test environment.
- Test migrations against PostgreSQL 16.
- Do not create cross-service foreign keys between independently owned databases.

### 11.4 Indexing Considerations

Evaluate indexes for:

- Maintenance request status.
- Maintenance request asset references.
- Maintenance approval status.
- Maintenance request creation dates.
- Spare part references.
- Disposal request status.
- Disposal asset references.
- Disposal completion dates.
- Audit actor identifiers.
- Audit entity type and entity identifier.
- Audit timestamps.
- Report type and generation date.

Indexes must be justified by expected query patterns and should not be added indiscriminately.

---

## 12. API Standards and Error Handling

### 12.1 API Standards

All public backend APIs must follow the existing API conventions established in Phase 1.

| Standard | Requirement |
|---|---|
| API Versioning | Use `/api/v1` for versioned endpoints. |
| HTTP Methods | Use appropriate REST methods and semantics. |
| Request Validation | Validate request payloads using Bean Validation where applicable. |
| Response Format | Maintain a consistent response structure. |
| Error Responses | Return meaningful and consistent error information. |
| Pagination | Apply pagination to potentially large collections. |
| Filtering | Support validated filters for status, date, asset, and other relevant fields. |
| Security | Protect endpoints using the existing Keycloak and Spring Security configuration. |
| Documentation | Document APIs using OpenAPI / Swagger. |

### 12.2 Error Handling

| HTTP Status | Usage |
|---|---|
| 400 Bad Request | Invalid request data or business validation failure. |
| 401 Unauthorized | Missing or invalid authentication. |
| 403 Forbidden | Authenticated user lacks the required permission. |
| 404 Not Found | Requested business record does not exist. |
| 409 Conflict | Invalid state transition, duplicate operation, or conflicting business state. |
| 422 Unprocessable Entity | Valid request structure but unacceptable business operation, where this convention is used. |
| 500 Internal Server Error | Unexpected backend failure. |
| 503 Service Unavailable | Required service is unavailable. |
| 504 Gateway Timeout | A downstream service request timed out. |

Error responses must not expose stack traces, database credentials, internal tokens, or other sensitive implementation details.

---

## 13. Definition of Done / Acceptance Criteria

Phase 3 is considered complete when all applicable criteria below are satisfied.

### 13.1 Maintenance Management

- [ ] Authorized custodians can submit maintenance requests.
- [ ] Asset Officers can review and assign maintenance requests.
- [ ] Workshop Technicians can record inspections.
- [ ] Workshop Technicians can record diagnosis information.
- [ ] Workshop Technicians can record repair activities.
- [ ] Maintenance requests follow valid status transitions.
- [ ] Completed maintenance records are retained.
- [ ] Asset maintenance history is accessible through the backend API.

### 13.2 Maintenance Approval

- [ ] Major maintenance requests can be submitted for approval.
- [ ] Authorized Managers can approve or reject requests.
- [ ] Approval decisions are stored with actor and timestamp information.
- [ ] Major maintenance cannot proceed without the required approval.
- [ ] Duplicate or invalid approval decisions are rejected.

### 13.3 Spare Parts and Materials

- [ ] Spare part references can be managed according to the approved data ownership model.
- [ ] Technicians can record materials consumed during maintenance.
- [ ] Quantity and reference validation is implemented.
- [ ] Material usage is linked to the relevant maintenance request.
- [ ] Historical usage records remain available.

### 13.4 Disposal Management

- [ ] Authorized Asset Officers can initiate disposal requests.
- [ ] Disposal requests can be submitted for approval.
- [ ] Authorized Managers can approve or reject disposal requests.
- [ ] Disposal cannot be completed before approval.
- [ ] Completed disposal records are persisted.
- [ ] Disposed assets cannot be treated as active assignable assets.
- [ ] Previous asset history remains accessible.

### 13.5 Reporting

- [ ] Asset inventory reports are available through REST APIs.
- [ ] Assignment reports are available through REST APIs.
- [ ] Maintenance reports are available through REST APIs.
- [ ] Disposal reports are available through REST APIs.
- [ ] Appropriate filters and pagination are implemented.
- [ ] Report access follows role-based authorization.

### 13.6 Audit Logging

- [ ] Important business operations generate audit records.
- [ ] Audit records identify the actor, action, affected entity, and timestamp.
- [ ] Audit records cannot be modified through ordinary business endpoints.
- [ ] Sensitive information is excluded from audit records.
- [ ] Authorized users can retrieve relevant audit history.

### 13.7 Service Integration

- [ ] All required services register with Eureka.
- [ ] Gateway routes requests to the appropriate services.
- [ ] Keycloak JWT validation remains operational.
- [ ] Role-based authorization is enforced by the relevant backend services.
- [ ] Cross-service operations use APIs rather than direct database access.
- [ ] Integration failures are handled consistently.
- [ ] API documentation is available.

### 13.8 Database and Testing

- [ ] All Phase 3 schema changes use Flyway migrations.
- [ ] Migrations execute successfully against PostgreSQL 16.
- [ ] No duplicate tables or conflicting service-owned schemas are introduced.
- [ ] Unit tests pass.
- [ ] Database integration tests pass.
- [ ] Security tests pass.
- [ ] Critical workflow tests pass.
- [ ] Phase 1 and Phase 2 regression tests pass.
- [ ] The complete backend Maven build succeeds.

### 13.9 Documentation

- [ ] REST APIs are documented.
- [ ] Database changes are documented.
- [ ] Business rules and workflow transitions are documented.
- [ ] Role and permission requirements are documented.
- [ ] Integration dependencies are documented.
- [ ] Known assumptions and limitations are recorded.

---

## 14. Implementation Dependencies and Assumptions

### 14.1 Dependencies

| Dependency | Required From | Reason |
|---|---|---|
| Backend foundation | Phase 1 | Gateway, Eureka, security, shared configuration, and common conventions. |
| Asset Service | Phase 2 | Asset records, identifiers, status, and lifecycle information. |
| Assignment Management | Phase 2 | Custodian and department relationships. |
| Asset Condition History | Phase 2 | Maintenance and disposal lifecycle traceability. |
| User and Role Management | Phase 1 | Authentication and authorization. |
| Database Migration Structure | Phases 1 and 2 | Consistent Flyway versioning and schema ownership. |

### 14.2 Assumptions Requiring Confirmation

| ID | Assumption | Required Action |
|---|---|---|
| A-01 | Major maintenance is determined by organizational rules. | Confirm classification criteria in the SRS. |
| A-02 | Maintenance is performed internally. | Do not introduce outsourced maintenance workflows. |
| A-03 | Spare parts may be linked to an existing Store or Inventory module. | Confirm whether stock deduction is required. |
| A-04 | Disposal requires management approval. | Confirm the exact approval workflow and authorized role. |
| A-05 | Reports may require downloadable formats. | Confirm supported formats in the SRS. |
| A-06 | Audit information may be stored in a dedicated component or service-owned audit store. | Confirm the architecture's audit ownership model. |
| A-07 | Cross-service communication uses REST APIs. | Confirm whether asynchronous messaging is required. |
| A-08 | FR-16 to FR-35 mappings in this document are provisional. | Reconcile all IDs and descriptions with the approved SRS. |

### 14.3 Phase 3 Expected Outcome

After successful completion of Phase 3, the Asset-ERP backend shall support:

1. Complete internal workshop maintenance workflows.
2. Inspection, diagnosis, and repair history.
3. Management approval for major maintenance.
4. Spare parts and material consumption records.
5. Controlled asset disposal and disposal history.
6. Asset inventory, assignment, maintenance, and disposal reporting.
7. Traceable user activity and business accountability.
8. Secure integration between backend services.
9. Automated backend testing and quality assurance.
10. A complete backend foundation ready for future frontend integration.

**Final scope statement:** Phase 3 completes the advanced backend functionality of Asset-ERP. It must extend the existing architecture and database ownership model rather than redesigning or duplicating Phase 1 and Phase 2 implementations.