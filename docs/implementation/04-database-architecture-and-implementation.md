# 04 — Database Architecture and Implementation

**Project:** Integrated Fixed Asset and Workshop Management System (Asset-ERP)  
**Phase:** Database Architecture and Implementation  
**Document:** `04-database-architecture-and-implementation.md`  
**Database:** PostgreSQL 16  
**ORM:** Spring Data JPA / Hibernate  
**Migration Tool:** Flyway  
**Backend:** Java 24 / Spring Boot  
**Architecture:** Spring Cloud Microservices  

---

# 1. Overview

This document defines the database architecture, schema design, relationships, migration strategy, persistence implementation, and database testing requirements for the Integrated Fixed Asset and Workshop Management System (Asset-ERP).

The database layer must support the complete fixed-asset lifecycle, including:

- Receiving and qualification of assets.
- Asset registration and categorization.
- Asset assignment and transfer.
- Asset condition tracking and history.
- Workshop maintenance requests and activities.
- Maintenance inspection, diagnosis, and approval.
- Spare parts and material consumption.
- Asset disposal.
- Reporting and accountability.
- Audit logging.

The database implementation will use PostgreSQL 16, with Spring Data JPA and Hibernate for persistence and Flyway for version-controlled schema migrations.

The system follows a service-oriented database ownership model. Each business service is responsible for its own database schema and persistence operations. Cross-service relationships must be managed through service APIs or explicitly designed integration mechanisms rather than direct database foreign keys.

## 1.1 Objectives

The objectives of this document are to:

1. Define database ownership for each backend service.
2. Identify the required database tables and their relationships.
3. Specify primary keys, foreign keys, constraints, and indexes.
4. Define database migration organization using Flyway.
5. Specify JPA entity and repository implementation.
6. Establish database connection and configuration standards.
7. Define cross-service data references and integration.
8. Establish database security and integrity requirements.
9. Define database testing and acceptance criteria.

## 1.2 Technology Stack

| Component | Technology |
|---|---|
| Programming Language | Java 24 |
| Backend Framework | Spring Boot |
| Microservices Framework | Spring Cloud |
| Service Discovery | Netflix Eureka |
| API Gateway | Spring Cloud Gateway |
| Database | PostgreSQL 16 |
| ORM | Spring Data JPA / Hibernate |
| Database Migration | Flyway |
| Authentication | Keycloak |
| Authorization | Spring Security |
| Containerization | Docker |
| Local Orchestration | Docker Compose |
| Backend Testing | JUnit and Mockito |
| Database Integration Testing | Testcontainers |
| Version Control | Git / GitHub |
| Continuous Integration | GitHub Actions |

---

# 2. Database Architecture

## 2.1 Database Ownership Strategy

The system will use service-owned databases.

Each service is responsible for:

- Defining its own database schema.
- Managing its own Flyway migrations.
- Creating and maintaining its JPA entities.
- Implementing repositories and persistence operations.
- Enforcing its own data integrity rules.
- Managing transactions within its own database boundary.

Other services must not directly modify its database tables.

## 2.2 Database Allocation

The initial logical database allocation is:

| Database | Owning Service | Responsibility |
|---|---|---|
| `asset_db` | Asset Service | Asset registration, receiving, categorization, assignment, transfer, condition, and disposal |
| `maintenance_db` | Maintenance Service | Maintenance requests, inspections, diagnoses, approvals, work records, spare parts, and material usage |
| `reporting_db` | Reporting Service | Report metadata, audit records, and reporting-related data |

**Implementation note:** These are separate logical PostgreSQL databases. They may run on the same PostgreSQL 16 server during development.

## 2.3 Logical Database Architecture

```mermaid
flowchart TD
    PG["PostgreSQL 16 Server"]

    PG --> A["asset_db"]
    PG --> M["maintenance_db"]
    PG --> R["reporting_db"]

    A --> A1["Asset registration"]
    A --> A2["Receiving and categories"]
    A --> A3["Assignments and transfers"]
    A --> A4["Condition and disposal"]

    M --> M1["Maintenance requests"]
    M --> M2["Inspection and diagnosis"]
    M --> M3["Approvals and repairs"]
    M --> M4["Spare parts and materials"]

    R --> R1["Report records"]
    R --> R2["Audit records"]
```

## 2.4 Database Isolation Rules

The following rules must be followed:

1. Each service accesses only its owned database.
2. No foreign key may reference a table owned by another service.
3. Cross-service references use identifiers such as `asset_id` or `user_id`.
4. Cross-service data validation is performed through documented REST APIs or agreed integration events.
5. A service must not bypass another service's business logic by querying its database directly.
6. Each service maintains its own Flyway migration history.
7. Database credentials must follow least-privilege principles.

---

# 3. Database Design Standards

All database tables must follow consistent naming, data type, and integrity conventions.

## 3.1 Naming Conventions

| Database Element | Convention | Example |
|---|---|---|
| Tables | Plural snake_case | `assets` |
| Columns | Snake_case | `asset_tag` |
| Primary Keys | `id` | `id BIGINT` |
| Foreign Keys | Referenced entity plus `_id` | `category_id` |
| Indexes | `idx_table_column` | `idx_assets_status` |
| Unique Constraints | `uk_table_column` | `uk_assets_asset_tag` |
| Check Constraints | `chk_table_rule` | `chk_asset_status` |
| Foreign Key Constraints | `fk_table_reference` | `fk_assets_category` |

## 3.2 Primary Keys

- Use `BIGINT` identifiers for primary keys.
- Use PostgreSQL identity columns or an equivalent sequence-based strategy.
- Every business table must have a primary key.
- IDs must remain stable throughout the lifetime of a record.

## 3.3 Common Audit Columns

Where appropriate, business tables should include:

| Column | Type | Purpose |
|---|---|---|
| `created_at` | TIMESTAMP WITH TIME ZONE | Record creation timestamp |
| `updated_at` | TIMESTAMP WITH TIME ZONE | Last update timestamp |
| `created_by` | VARCHAR(100) | User who created the record |
| `updated_by` | VARCHAR(100) | User who last updated the record |

Not every table needs every column. The implementation should apply these fields consistently to mutable business records.

## 3.4 Data Type Standards

| Data | PostgreSQL Type |
|---|---|
| Internal identifiers | BIGINT |
| External identifiers | VARCHAR |
| Names and codes | VARCHAR |
| Descriptions | TEXT |
| Monetary values | NUMERIC(19,2) |
| Percentages | NUMERIC(5,2) |
| Quantities | NUMERIC(15,3) |
| Dates | DATE |
| Timestamps | TIMESTAMP WITH TIME ZONE |
| Boolean values | BOOLEAN |
| Structured metadata | JSONB, only where justified |

## 3.5 Status Management

Status values must be controlled by application-level enums and, where appropriate, database constraints.

Examples:

- Asset: `ACTIVE`, `INACTIVE`, `UNDER_MAINTENANCE`, `DISPOSED`.
- Transfer: `PENDING`, `APPROVED`, `REJECTED`, `COMPLETED`.
- Maintenance: `REQUESTED`, `APPROVED`, `IN_PROGRESS`, `COMPLETED`, `CANCELLED`.
- Disposal: `PENDING`, `APPROVED`, `REJECTED`, `COMPLETED`.

**Important:** These are proposed initial values. Final status transitions and permitted values must be confirmed against the approved SRS and business workflows.

---

# 4. Asset Service Database Implementation

## 4.1 Purpose

The Asset Service owns the fixed-asset lifecycle records. It manages receiving, asset qualification, registration, categorization, assignment, transfers, condition history, and disposal.

The service is the authoritative owner of asset information.

**Database:** `asset_db`

## 4.2 Functional Scope

The database must support:

- Recording purchased and donated items.
- Recording receiving transactions.
- Classifying received items.
- Registering qualified fixed assets.
- Preventing duplicate asset tags.
- Maintaining asset documents and references.
- Assigning assets to departments and custodians.
- Managing asset transfers.
- Tracking condition changes.
- Recording disposal requests and completed disposals.

**SRS mapping:** The final FR identifiers must be checked against the approved SRS. Do not assign unverified FR numbers.

## 4.3 Tables and Relationships

| Table | Purpose | Main Relationships |
|---|---|---|
| `departments` | Stores organizational departments | Referenced by asset and assignment records |
| `user_accounts` | Stores application user metadata | Referenced by business records where applicable |
| `asset_categories` | Defines asset categories | One category can contain many assets |
| `receiving_records` | Stores receiving transaction information | One receiving record has multiple received items |
| `received_items` | Stores individual received items | References a receiving record |
| `assets` | Stores registered fixed assets | References category and internal asset information |
| `asset_documents` | Stores document metadata and file references | Many documents can belong to one asset |
| `asset_assignments` | Maintains assignment history | References asset and department |
| `asset_transfer_requests` | Stores transfer requests and decisions | References asset and transfer details |
| `asset_condition_history` | Records condition changes | Many condition records can belong to one asset |
| `asset_disposal_requests` | Stores disposal requests | References asset and requester |
| `disposal_records` | Stores completed disposal information | References the corresponding disposal request |

## 4.4 Table Specifications

### 4.4.1 `departments`

Stores organizational department information.

| Column | Type | Constraints |
|---|---|---|
| `id` | BIGINT | Primary key |
| `department_code` | VARCHAR(30) | NOT NULL, UNIQUE |
| `name` | VARCHAR(150) | NOT NULL |
| `description` | TEXT | NULL |
| `status` | VARCHAR(20) | NOT NULL |
| `created_at` | TIMESTAMPTZ | NOT NULL |
| `updated_at` | TIMESTAMPTZ | NULL |

### 4.4.2 `user_accounts`

Stores application-specific user metadata.

| Column | Type | Constraints |
|---|---|---|
| `id` | BIGINT | Primary key |
| `keycloak_user_id` | VARCHAR(100) | NOT NULL, UNIQUE |
| `username` | VARCHAR(100) | NOT NULL |
| `email` | VARCHAR(150) | NULL |
| `full_name` | VARCHAR(150) | NULL |
| `status` | VARCHAR(20) | NOT NULL |
| `created_at` | TIMESTAMPTZ | NOT NULL |
| `updated_at` | TIMESTAMPTZ | NULL |

Keycloak remains responsible for authentication credentials. This table must not store passwords.

### 4.4.3 `asset_categories`

Stores asset classification information.

| Column | Type | Constraints |
|---|---|---|
| `id` | BIGINT | Primary key |
| `category_code` | VARCHAR(30) | NOT NULL, UNIQUE |
| `name` | VARCHAR(100) | NOT NULL, UNIQUE |
| `description` | TEXT | NULL |
| `status` | VARCHAR(20) | NOT NULL |
| `created_at` | TIMESTAMPTZ | NOT NULL |
| `updated_at` | TIMESTAMPTZ | NULL |

### 4.4.4 `receiving_records`

Stores purchase or donation receiving transactions.

| Column | Type | Constraints |
|---|---|---|
| `id` | BIGINT | Primary key |
| `receiving_reference` | VARCHAR(50) | NOT NULL, UNIQUE |
| `receiving_type` | VARCHAR(30) | NOT NULL |
| `received_date` | DATE | NOT NULL |
| `source_name` | VARCHAR(150) | NULL |
| `description` | TEXT | NULL |
| `received_by` | VARCHAR(100) | NOT NULL |
| `status` | VARCHAR(30) | NOT NULL |
| `created_at` | TIMESTAMPTZ | NOT NULL |

### 4.4.5 `received_items`

Stores individual items within a receiving transaction.

| Column | Type | Constraints |
|---|---|---|
| `id` | BIGINT | Primary key |
| `receiving_record_id` | BIGINT | FK to receiving_records |
| `item_name` | VARCHAR(150) | NOT NULL |
| `description` | TEXT | NULL |
| `quantity` | NUMERIC(15,3) | NOT NULL |
| `unit_cost` | NUMERIC(19,2) | NULL |
| `qualification_status` | VARCHAR(30) | NOT NULL |
| `asset_id` | BIGINT | NULL, internal reference to assets |
| `created_at` | TIMESTAMPTZ | NOT NULL |

The `asset_id` relationship is within the same Asset Service database. Its nullable behavior supports items that have not yet been qualified and registered.

### 4.4.6 `assets`

Stores the main fixed-asset records.

| Column | Type | Constraints |
|---|---|---|
| `id` | BIGINT | Primary key |
| `asset_tag` | VARCHAR(50) | NOT NULL, UNIQUE |
| `name` | VARCHAR(150) | NOT NULL |
| `description` | TEXT | NULL |
| `category_id` | BIGINT | FK to asset_categories |
| `serial_number` | VARCHAR(100) | NULL |
| `model` | VARCHAR(100) | NULL |
| `manufacturer` | VARCHAR(100) | NULL |
| `acquisition_date` | DATE | NULL |
| `acquisition_cost` | NUMERIC(19,2) | NULL |
| `current_condition` | VARCHAR(30) | NOT NULL |
| `status` | VARCHAR(30) | NOT NULL |
| `created_at` | TIMESTAMPTZ | NOT NULL |
| `updated_at` | TIMESTAMPTZ | NULL |

A unique constraint on `asset_tag` must prevent duplicate asset registration.

### 4.4.7 `asset_documents`

Stores supporting document metadata and storage references.

| Column | Type | Constraints |
|---|---|---|
| `id` | BIGINT | Primary key |
| `asset_id` | BIGINT | FK to assets |
| `document_name` | VARCHAR(200) | NOT NULL |
| `document_type` | VARCHAR(50) | NOT NULL |
| `storage_reference` | TEXT | NOT NULL |
| `uploaded_by` | VARCHAR(100) | NOT NULL |
| `uploaded_at` | TIMESTAMPTZ | NOT NULL |

The database stores document metadata and references. Binary document content should be stored in an approved file/object storage solution, not placed directly in ordinary database columns.

### 4.4.8 `asset_assignments`

Maintains assignment history.

| Column | Type | Constraints |
|---|---|---|
| `id` | BIGINT | Primary key |
| `asset_id` | BIGINT | FK to assets |
| `department_id` | BIGINT | FK to departments |
| `custodian_user_id` | BIGINT | NULL, FK to user_accounts |
| `assigned_date` | DATE | NOT NULL |
| `returned_date` | DATE | NULL |
| `assignment_status` | VARCHAR(30) | NOT NULL |
| `created_at` | TIMESTAMPTZ | NOT NULL |

The assignment history must be retained when an asset is transferred or returned.

### 4.4.9 `asset_transfer_requests`

Stores transfer request information and approval decisions.

| Column | Type | Constraints |
|---|---|---|
| `id` | BIGINT | Primary key |
| `asset_id` | BIGINT | FK to assets |
| `from_department_id` | BIGINT | FK to departments |
| `to_department_id` | BIGINT | FK to departments |
| `requested_by` | VARCHAR(100) | NOT NULL |
| `reason` | TEXT | NOT NULL |
| `approved_by` | VARCHAR(100) | NULL |
| `decision_date` | TIMESTAMPTZ | NULL |
| `status` | VARCHAR(30) | NOT NULL |
| `created_at` | TIMESTAMPTZ | NOT NULL |

### 4.4.10 `asset_condition_history`

Maintains historical condition information.

| Column | Type | Constraints |
|---|---|---|
| `id` | BIGINT | Primary key |
| `asset_id` | BIGINT | FK to assets |
| `previous_condition` | VARCHAR(30) | NULL |
| `new_condition` | VARCHAR(30) | NOT NULL |
| `remarks` | TEXT | NULL |
| `recorded_by` | VARCHAR(100) | NOT NULL |
| `recorded_at` | TIMESTAMPTZ | NOT NULL |

### 4.4.11 `asset_disposal_requests`

Stores disposal requests and approval workflow information.

| Column | Type | Constraints |
|---|---|---|
| `id` | BIGINT | Primary key |
| `asset_id` | BIGINT | FK to assets |
| `requested_by` | VARCHAR(100) | NOT NULL |
| `reason` | TEXT | NOT NULL |
| `requested_date` | DATE | NOT NULL |
| `approved_by` | VARCHAR(100) | NULL |
| `decision_date` | TIMESTAMPTZ | NULL |
| `status` | VARCHAR(30) | NOT NULL |

### 4.4.12 `disposal_records`

Stores completed disposal information.

| Column | Type | Constraints |
|---|---|---|
| `id` | BIGINT | Primary key |
| `disposal_request_id` | BIGINT | FK to asset_disposal_requests |
| `asset_id` | BIGINT | FK to assets |
| `disposal_method` | VARCHAR(50) | NOT NULL |
| `disposal_date` | DATE | NOT NULL |
| `disposal_value` | NUMERIC(19,2) | NULL |
| `remarks` | TEXT | NULL |
| `recorded_by` | VARCHAR(100) | NOT NULL |

## 4.5 Asset Service ER Diagram

```mermaid
erDiagram
    DEPARTMENTS ||--o{ ASSET_ASSIGNMENTS : has
    USER_ACCOUNTS ||--o{ ASSET_ASSIGNMENTS : receives
    ASSET_CATEGORIES ||--o{ ASSETS : classifies
    RECEIVING_RECORDS ||--o{ RECEIVED_ITEMS : contains
    ASSETS ||--o{ ASSET_DOCUMENTS : has
    ASSETS ||--o{ ASSET_ASSIGNMENTS : assigned
    ASSETS ||--o{ ASSET_TRANSFER_REQUESTS : transferred
    ASSETS ||--o{ ASSET_CONDITION_HISTORY : tracks
    ASSETS ||--o{ ASSET_DISPOSAL_REQUESTS : requests
    ASSET_DISPOSAL_REQUESTS ||--o| DISPOSAL_RECORDS : completes
    DEPARTMENTS ||--o{ ASSET_TRANSFER_REQUESTS : source
    DEPARTMENTS ||--o{ ASSET_TRANSFER_REQUESTS : destination
```

---

# 5. Maintenance Service Database Implementation

## 5.1 Purpose

The Maintenance Service manages internal workshop operations and the maintenance lifecycle of registered assets.

It handles maintenance requests, inspections, fault diagnosis, approval of major maintenance, repair activities, spare parts, and material consumption.

The system does not include outsourced maintenance workflows.

**Database:** `maintenance_db`

## 5.2 Functional Scope

The database must support:

- Maintenance requests submitted by custodians or authorized users.
- Inspection and diagnosis records.
- Maintenance request assignment to workshop technicians.
- Approval workflow for major maintenance.
- Repair and work completion records.
- Spare parts registration.
- Recording parts and materials consumed during maintenance.
- Maintenance history associated with an asset.

## 5.3 Tables and Relationships

| Table | Purpose | Main Relationships |
|---|---|---|
| `maintenance_requests` | Stores maintenance requests | References an asset by external ID |
| `maintenance_inspections` | Stores inspection results | References maintenance request |
| `maintenance_diagnoses` | Stores fault diagnosis | References maintenance request |
| `maintenance_approvals` | Stores major maintenance decisions | References maintenance request |
| `maintenance_work_records` | Stores repair activities | References maintenance request |
| `spare_parts` | Stores spare part information | Referenced by material usage |
| `maintenance_material_usage` | Records parts and materials consumed | References request and spare part |

## 5.4 Table Specifications

### 5.4.1 `maintenance_requests`

| Column | Type | Constraints |
|---|---|---|
| `id` | BIGINT | Primary key |
| `request_reference` | VARCHAR(50) | NOT NULL, UNIQUE |
| `asset_id` | BIGINT | NOT NULL, external Asset Service reference |
| `requested_by` | VARCHAR(100) | NOT NULL |
| `request_date` | TIMESTAMPTZ | NOT NULL |
| `problem_description` | TEXT | NOT NULL |
| `priority` | VARCHAR(20) | NOT NULL |
| `status` | VARCHAR(30) | NOT NULL |
| `assigned_technician` | VARCHAR(100) | NULL |
| `completed_at` | TIMESTAMPTZ | NULL |
| `created_at` | TIMESTAMPTZ | NOT NULL |
| `updated_at` | TIMESTAMPTZ | NULL |

`asset_id` is an external reference. It must not have a foreign key to `asset_db`.

### 5.4.2 `maintenance_inspections`

| Column | Type | Constraints |
|---|---|---|
| `id` | BIGINT | Primary key |
| `maintenance_request_id` | BIGINT | FK to maintenance_requests |
| `inspection_date` | TIMESTAMPTZ | NOT NULL |
| `inspected_by` | VARCHAR(100) | NOT NULL |
| `findings` | TEXT | NOT NULL |
| `condition_assessment` | VARCHAR(50) | NULL |
| `recommendation` | TEXT | NULL |

### 5.4.3 `maintenance_diagnoses`

| Column | Type | Constraints |
|---|---|---|
| `id` | BIGINT | Primary key |
| `maintenance_request_id` | BIGINT | FK to maintenance_requests |
| `diagnosed_by` | VARCHAR(100) | NOT NULL |
| `fault_description` | TEXT | NOT NULL |
| `root_cause` | TEXT | NULL |
| `recommended_action` | TEXT | NULL |
| `diagnosed_at` | TIMESTAMPTZ | NOT NULL |

### 5.4.4 `maintenance_approvals`

| Column | Type | Constraints |
|---|---|---|
| `id` | BIGINT | Primary key |
| `maintenance_request_id` | BIGINT | FK to maintenance_requests |
| `requested_by` | VARCHAR(100) | NOT NULL |
| `approved_by` | VARCHAR(100) | NULL |
| `approval_status` | VARCHAR(30) | NOT NULL |
| `approval_remarks` | TEXT | NULL |
| `requested_at` | TIMESTAMPTZ | NOT NULL |
| `decided_at` | TIMESTAMPTZ | NULL |

### 5.4.5 `maintenance_work_records`

| Column | Type | Constraints |
|---|---|---|
| `id` | BIGINT | Primary key |
| `maintenance_request_id` | BIGINT | FK to maintenance_requests |
| `technician_id` | VARCHAR(100) | NOT NULL |
| `work_description` | TEXT | NOT NULL |
| `work_started_at` | TIMESTAMPTZ | NULL |
| `work_completed_at` | TIMESTAMPTZ | NULL |
| `work_result` | TEXT | NULL |
| `created_at` | TIMESTAMPTZ | NOT NULL |

A maintenance request may have multiple work records if the repair process requires separate activities or updates.

### 5.4.6 `spare_parts`

| Column | Type | Constraints |
|---|---|---|
| `id` | BIGINT | Primary key |
| `part_code` | VARCHAR(50) | NOT NULL, UNIQUE |
| `part_name` | VARCHAR(150) | NOT NULL |
| `description` | TEXT | NULL |
| `unit_of_measure` | VARCHAR(30) | NOT NULL |
| `available_quantity` | NUMERIC(15,3) | NOT NULL |
| `minimum_quantity` | NUMERIC(15,3) | NULL |
| `unit_cost` | NUMERIC(19,2) | NULL |
| `status` | VARCHAR(30) | NOT NULL |
| `created_at` | TIMESTAMPTZ | NOT NULL |

### 5.4.7 `maintenance_material_usage`

| Column | Type | Constraints |
|---|---|---|
| `id` | BIGINT | Primary key |
| `maintenance_request_id` | BIGINT | FK to maintenance_requests |
| `spare_part_id` | BIGINT | FK to spare_parts |
| `quantity_used` | NUMERIC(15,3) | NOT NULL |
| `unit_cost_at_usage` | NUMERIC(19,2) | NULL |
| `recorded_by` | VARCHAR(100) | NOT NULL |
| `used_at` | TIMESTAMPTZ | NOT NULL |

Material consumption must be recorded against the relevant maintenance request. Inventory quantity updates must occur transactionally within the Maintenance Service.

## 5.5 Maintenance Service ER Diagram

```mermaid
erDiagram
    MAINTENANCE_REQUESTS ||--o{ MAINTENANCE_INSPECTIONS : inspected
    MAINTENANCE_REQUESTS ||--o{ MAINTENANCE_DIAGNOSES : diagnosed
    MAINTENANCE_REQUESTS ||--o{ MAINTENANCE_APPROVALS : approved
    MAINTENANCE_REQUESTS ||--o{ MAINTENANCE_WORK_RECORDS : repaired
    MAINTENANCE_REQUESTS ||--o{ MAINTENANCE_MATERIAL_USAGE : consumes
    SPARE_PARTS ||--o{ MAINTENANCE_MATERIAL_USAGE : used
```

---

# 6. Reporting Service Database Implementation

## 6.1 Purpose

The Reporting Service provides reporting and accountability capabilities across the Asset-ERP system.

It manages report generation metadata and audit records. It must obtain information from the business services through documented APIs or a defined integration mechanism.

**Database:** `reporting_db`

## 6.2 Functional Scope

The database must support:

- Asset inventory report generation.
- Asset assignment reports.
- Maintenance reports.
- Disposal reports.
- Audit and accountability records.
- Report generation metadata and status tracking.

## 6.3 Tables

| Table | Purpose |
|---|---|
| `report_records` | Stores generated report metadata |
| `audit_logs` | Stores important user and system actions |

### 6.3.1 `report_records`

| Column | Type | Constraints |
|---|---|---|
| `id` | BIGINT | Primary key |
| `report_reference` | VARCHAR(50) | NOT NULL, UNIQUE |
| `report_type` | VARCHAR(50) | NOT NULL |
| `generated_by` | VARCHAR(100) | NOT NULL |
| `generated_at` | TIMESTAMPTZ | NOT NULL |
| `period_start` | DATE | NULL |
| `period_end` | DATE | NULL |
| `status` | VARCHAR(30) | NOT NULL |
| `storage_reference` | TEXT | NULL |

### 6.3.2 `audit_logs`

| Column | Type | Constraints |
|---|---|---|
| `id` | BIGINT | Primary key |
| `event_id` | VARCHAR(100) | NOT NULL, UNIQUE |
| `service_name` | VARCHAR(100) | NOT NULL |
| `entity_type` | VARCHAR(100) | NOT NULL |
| `entity_id` | VARCHAR(100) | NULL |
| `action` | VARCHAR(100) | NOT NULL |
| `performed_by` | VARCHAR(100) | NOT NULL |
| `event_timestamp` | TIMESTAMPTZ | NOT NULL |
| `ip_address` | VARCHAR(50) | NULL |
| `details` | JSONB | NULL |

Audit records should capture relevant business events without storing passwords, access tokens, or other sensitive authentication secrets.

## 6.4 Reporting Data Integration

The Reporting Service must not query `asset_db` or `maintenance_db` directly.

Possible integration approaches include:

1. Requesting report data from the relevant business service APIs.
2. Consuming explicitly designed business events.
3. Maintaining a reporting read model populated through controlled synchronization.

**Initial implementation recommendation:** Use documented service APIs for the first implementation. Introduce asynchronous event-driven reporting only when its requirements and infrastructure are explicitly defined.

## 6.5 Reporting ER Diagram

```mermaid
erDiagram
    REPORT_RECORDS {
        bigint id PK
        varchar report_reference
        varchar report_type
        varchar generated_by
        timestamptz generated_at
        varchar status
    }

    AUDIT_LOGS {
        bigint id PK
        varchar event_id
        varchar service_name
        varchar entity_type
        varchar entity_id
        varchar action
        varchar performed_by
        timestamptz event_timestamp
    }
```

---

# 7. Database Relationships and Cross-Service Integration

## 7.1 Internal Relationships

Foreign keys are permitted between tables owned by the same service database.

Examples:

- `assets.category_id` references `asset_categories.id`.
- `asset_assignments.asset_id` references `assets.id`.
- `maintenance_inspections.maintenance_request_id` references `maintenance_requests.id`.
- `maintenance_material_usage.spare_part_id` references `spare_parts.id`.

## 7.2 Cross-Service Relationships

Cross-service relationships must use identifiers without database-level foreign keys.

| Source Service | Source Table | External Reference | Target Service |
|---|---|---|---|
| Maintenance | `maintenance_requests` | `asset_id` | Asset Service |
| Reporting | `report_records` | Report metadata/source references | Asset and Maintenance Services |
| Reporting | `audit_logs` | `entity_id`, `service_name` | Relevant business service |

## 7.3 Example: Creating a Maintenance Request

```mermaid
sequenceDiagram
    actor Custodian
    participant MS as Maintenance Service
    participant AS as Asset Service
    participant DB as Maintenance Database

    Custodian->>MS: Submit maintenance request
    MS->>AS: Validate asset identifier
    AS-->>MS: Return asset details and eligibility
    MS->>DB: Save maintenance request
    DB-->>MS: Confirm persistence
    MS-->>Custodian: Return request reference
```

The Maintenance Service validates the asset through the Asset Service API before saving its maintenance request.

The maintenance database stores the asset identifier as an external reference.

## 7.4 Transaction Boundaries

- Each service owns its local transactions.
- A local transaction must not attempt to control another service's database.
- Cross-service workflows must handle failures and retries explicitly.
- Distributed transactions must not be assumed.
- If future workflows require coordinated state changes, introduce an appropriate consistency strategy such as a saga only when justified by the requirements.

---

# 8. Flyway Database Migration Implementation

## 8.1 Purpose

Flyway manages schema creation and evolution across all service databases.

All schema changes must be version-controlled and reproducible.

Hibernate must not be used as the production database schema migration mechanism.

## 8.2 Migration Rules

1. Every schema change must be represented by a Flyway migration.
2. Migration names must follow Flyway versioned naming conventions.
3. Applied versioned migrations must not be edited.
4. New schema changes require new migration versions.
5. Migrations must execute successfully on a clean database.
6. Each service must maintain its own migration history.
7. Migration execution must be verified in CI.

## 8.3 Asset Service Migration Structure

```text
asset-service/
└── src/
    └── main/
        └── resources/
            ├── application.yml
            └── db/
                └── migration/
                    ├── V1__create_departments.sql
                    ├── V2__create_user_accounts.sql
                    ├── V3__create_asset_categories.sql
                    ├── V4__create_receiving_records.sql
                    ├── V5__create_received_items.sql
                    ├── V6__create_assets.sql
                    ├── V7__create_asset_documents.sql
                    ├── V8__create_asset_assignments.sql
                    ├── V9__create_asset_transfer_requests.sql
                    ├── V10__create_asset_condition_history.sql
                    └── V11__create_disposal_tables.sql
```

## 8.4 Maintenance Service Migration Structure

```text
maintenance-service/
└── src/
    └── main/
        └── resources/
            └── db/
                └── migration/
                    ├── V1__create_maintenance_requests.sql
                    ├── V2__create_maintenance_inspections.sql
                    ├── V3__create_maintenance_diagnoses.sql
                    ├── V4__create_maintenance_approvals.sql
                    ├── V5__create_maintenance_work_records.sql
                    ├── V6__create_spare_parts.sql
                    └── V7__create_material_usage.sql
```

## 8.5 Reporting Service Migration Structure

```text
reporting-service/
└── src/
    └── main/
        └── resources/
            └── db/
                └── migration/
                    ├── V1__create_report_records.sql
                    └── V2__create_audit_logs.sql
```

## 8.6 Example Flyway Migration

File:

`V6__create_assets.sql`

```sql
CREATE TABLE assets (
    id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    asset_tag VARCHAR(50) NOT NULL,
    name VARCHAR(150) NOT NULL,
    description TEXT,
    category_id BIGINT NOT NULL,
    serial_number VARCHAR(100),
    model VARCHAR(100),
    manufacturer VARCHAR(100),
    acquisition_date DATE,
    acquisition_cost NUMERIC(19, 2),
    current_condition VARCHAR(30) NOT NULL,
    status VARCHAR(30) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ,

    CONSTRAINT uk_assets_asset_tag
        UNIQUE (asset_tag),

    CONSTRAINT fk_assets_category
        FOREIGN KEY (category_id)
        REFERENCES asset_categories(id),

    CONSTRAINT chk_assets_acquisition_cost
        CHECK (acquisition_cost IS NULL OR acquisition_cost >= 0)
);

CREATE INDEX idx_assets_category_id
    ON assets(category_id);

CREATE INDEX idx_assets_status
    ON assets(status);
```

## 8.7 Flyway Configuration

Each service must have its own database connection and migration configuration.

Example `application.yml`:

```yaml
spring:
  datasource:
    url: ${DB_URL}
    username: ${DB_USERNAME}
    password: ${DB_PASSWORD}
    driver-class-name: org.postgresql.Driver

  jpa:
    hibernate:
      ddl-auto: validate
    open-in-view: false
    properties:
      hibernate:
        format_sql: true

  flyway:
    enabled: true
    locations: classpath:db/migration
    validate-on-migrate: true
```

The application must not hardcode database credentials.

`ddl-auto: validate` allows Hibernate to verify that the entity mappings are consistent with the migrated schema without automatically changing the schema.

---

# 9. Spring Data JPA Implementation

## 9.1 Purpose

Spring Data JPA and Hibernate provide the persistence layer for the service-owned database tables.

Each business entity must map to a table owned by its service.

## 9.2 Persistence Layer Structure

A typical service should organize persistence code as follows:

```text
asset-service/
└── src/main/java/com/asset/erp/asset/
    ├── entity/
    │   ├── Asset.java
    │   ├── AssetCategory.java
    │   ├── Department.java
    │   └── AssetAssignment.java
    │
    ├── repository/
    │   ├── AssetRepository.java
    │   ├── AssetCategoryRepository.java
    │   ├── DepartmentRepository.java
    │   └── AssetAssignmentRepository.java
    │
    ├── dto/
    ├── mapper/
    ├── service/
    └── controller/
```

Apply the same organization to the Maintenance and Reporting Services.

## 9.3 Entity Implementation

Example `Asset.java`:

```java
@Entity
@Table(
    name = "assets",
    uniqueConstraints = {
        @UniqueConstraint(
            name = "uk_assets_asset_tag",
            columnNames = "asset_tag"
        )
    }
)
public class Asset {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "asset_tag", nullable = false, length = 50)
    private String assetTag;

    @Column(nullable = false, length = 150)
    private String name;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "category_id", nullable = false)
    private AssetCategory category;

    @Column(name = "current_condition", nullable = false)
    private String currentCondition;

    @Column(nullable = false)
    private String status;

    @Column(name = "created_at", nullable = false)
    private OffsetDateTime createdAt;

    @Column(name = "updated_at")
    private OffsetDateTime updatedAt;
}
```

The entity must match the actual Flyway-created database schema.

Use appropriate Java enums for controlled status values rather than accepting arbitrary strings from API clients.

## 9.4 Repository Implementation

Example `AssetRepository.java`:

```java
@Repository
public interface AssetRepository extends JpaRepository<Asset, Long> {

    Optional<Asset> findByAssetTag(String assetTag);

    boolean existsByAssetTag(String assetTag);

    Page<Asset> findByStatus(
        String status,
        Pageable pageable
    );
}
```

Repositories must provide database access without placing business logic in repository interfaces.

## 9.5 Entity Relationship Rules

- Use `@ManyToOne` and `@OneToMany` only for relationships within the same service database.
- Avoid direct JPA relationships across microservice boundaries.
- Use external identifiers for cross-service references.
- Use lazy loading for appropriate associations.
- Avoid unbounded collection loading.
- Use DTOs rather than exposing persistence entities through REST APIs.
- Use pagination for potentially large result sets.

## 9.6 Transaction Management

Use Spring's `@Transactional` for service-level operations that require atomic database changes.

Example:

```java
@Transactional
public Asset createAsset(CreateAssetRequest request) {

    if (assetRepository.existsByAssetTag(request.assetTag())) {
        throw new DuplicateAssetTagException(
            request.assetTag()
        );
    }

    Asset asset = assetMapper.toEntity(request);

    return assetRepository.save(asset);
}
```

Transaction boundaries must remain within the owning service's database.

---

# 10. Database Connection and Docker Configuration

## 10.1 Purpose

Docker Compose provides a reproducible local development environment for PostgreSQL and the backend services.

The PostgreSQL server may host the three logical service databases during local development.

## 10.2 Database Environment Variables

The following environment variables should be used:

```env
POSTGRES_DB=asset_db
POSTGRES_USER=asset_admin
POSTGRES_PASSWORD=${POSTGRES_PASSWORD}

ASSET_DB_URL=jdbc:postgresql://postgres:5432/asset_db
MAINTENANCE_DB_URL=jdbc:postgresql://postgres:5432/maintenance_db
REPORTING_DB_URL=jdbc:postgresql://postgres:5432/reporting_db
```

Do not commit real passwords or production credentials to Git.

For local development, use a protected `.env` file excluded from version control.

## 10.3 Docker Compose Example

The following is an initial local-development configuration. It creates one PostgreSQL server and initializes the three logical databases.

```yaml
services:
  postgres:
    image: postgres:16
    container_name: asset-erp-postgres
    restart: unless-stopped

    environment:
      POSTGRES_USER: asset_admin
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
      POSTGRES_DB: asset_db

    ports:
      - "5432:5432"

    volumes:
      - postgres_data:/var/lib/postgresql/data
      - ./database/init:/docker-entrypoint-initdb.d:ro

    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U asset_admin -d asset_db"]
      interval: 10s
      timeout: 5s
      retries: 5

volumes:
  postgres_data:
```

Example initialization file:

`database/init/01-create-databases.sql`

```sql
CREATE DATABASE maintenance_db;
CREATE DATABASE reporting_db;
```

PostgreSQL initialization scripts execute when the data directory is first initialized. They do not automatically run again on an existing persistent volume.

## 10.4 Database User Permissions

For a more secure configuration:

- Use a separate database user for each service.
- Grant each service access only to its own database.
- Do not use the PostgreSQL superuser from application services.
- Restrict schema modification privileges to the migration process where practical.
- Store credentials in environment variables or a secrets manager.

The example above is a local-development starting point, not a complete production security configuration.

---

# 11. Database Indexing and Performance

## 11.1 Purpose

Indexes improve query performance for frequently accessed data.

Indexes should be created based on actual access patterns rather than added indiscriminately.

## 11.2 Recommended Initial Indexes

| Table | Column(s) | Reason |
|---|---|---|
| `assets` | `asset_tag` | Unique lookup |
| `assets` | `category_id` | Category filtering |
| `assets` | `status` | Status filtering |
| `asset_assignments` | `asset_id` | Assignment history |
| `asset_assignments` | `department_id` | Department asset lookup |
| `asset_transfer_requests` | `status` | Pending transfer queries |
| `asset_condition_history` | `asset_id` | Asset history |
| `maintenance_requests` | `asset_id` | Maintenance history |
| `maintenance_requests` | `status` | Workflow filtering |
| `maintenance_requests` | `assigned_technician` | Technician workload |
| `maintenance_material_usage` | `maintenance_request_id` | Material usage lookup |
| `report_records` | `generated_by` | User report history |
| `audit_logs` | `entity_id`, `entity_type` | Audit history lookup |
| `audit_logs` | `event_timestamp` | Time-based audit queries |

## 11.3 Performance Rules

1. Use pagination for large collections.
2. Avoid loading unnecessary entity relationships.
3. Use database indexes for frequently filtered columns.
4. Use query projections or DTO queries for reporting.
5. Avoid N+1 query problems.
6. Monitor slow database queries during integration testing.
7. Review execution plans for expensive queries.

---

# 12. Data Integrity and Business Constraints

The database must enforce data integrity in addition to application-level validation.

## 12.1 Asset Integrity

- Asset tags must be unique.
- Asset names must not be null.
- Asset categories must exist before an asset is registered.
- Acquisition cost must not be negative when provided.
- Asset status and condition values must be controlled.
- Historical assignments must not be silently overwritten.

## 12.2 Assignment Integrity

- An assignment must reference an existing asset.
- An assignment must reference a valid department.
- A returned assignment must have a valid return date.
- An asset must not have multiple simultaneous active assignments unless the approved business rules explicitly permit it.

**Implementation note:** PostgreSQL partial unique indexes can enforce one active assignment per asset. The exact active-state definition must match the application workflow.

## 12.3 Maintenance Integrity

- A maintenance request must have a valid external asset identifier.
- A request must have a description of the reported problem.
- Material quantities must be positive.
- Used spare-part quantities must not exceed available stock.
- Major maintenance must follow the approved authorization workflow.
- A completed request must have the required completion information.

## 12.4 Disposal Integrity

- Disposal requests must reference existing assets.
- Disposal must follow the approval workflow.
- A completed disposal record must reference a valid disposal request.
- An asset must not be disposed of while prohibited active workflows remain unresolved.

The precise disposal eligibility rules must be confirmed against the SRS.

---

# 13. Database Security

## 13.1 Database Access

- Each service must use its own database credentials.
- Database users must follow least-privilege access.
- Database connections must use secure credentials.
- Secrets must not be committed to source control.
- Production database connections must use appropriate network restrictions and TLS configuration.

## 13.2 Keycloak Integration

Keycloak is responsible for authentication.

The application database may store:

- Keycloak subject/user identifier.
- Application-specific user metadata.
- User-related references required by business records.

It must not store Keycloak passwords or authentication secrets.

## 13.3 Role-Based Access

The system's business roles are:

| Role | Database-Related Responsibility |
|---|---|
| System Administrator | User and system configuration management |
| Store Officer | Receiving and received-item information |
| Asset Officer | Asset registration, assignment, transfer, condition, and disposal workflows |
| Department / Asset Custodian | Assigned asset information and maintenance requests |
| Workshop Technician | Inspection, diagnosis, repair, and material usage |
| Authorized Manager | Approval of transfers, major maintenance, and disposal |
| Auditor / Management | Read-only access to authorized reports and audit information |

Authorization must be enforced at the application/service layer. Database constraints do not replace role-based access control.

## 13.4 Audit Requirements

Important operations must produce auditable records, including:

- Asset registration and modification.
- Asset assignment and transfer.
- Asset condition changes.
- Maintenance request creation and completion.
- Maintenance approval and rejection.
- Spare-part usage.
- Disposal approval and completion.
- Sensitive administrative changes.

Audit records must identify the actor, action, affected entity, timestamp, and relevant contextual information.

---

# 14. Database Backup and Recovery

The system must define backup and recovery procedures appropriate to its deployment environment.

## 14.1 Backup Requirements

- Back up each service database.
- Protect backup files against unauthorized access.
- Store backups separately from the database host.
- Establish a backup retention policy.
- Verify backup integrity periodically.

## 14.2 Recovery Requirements

- Document how to restore each service database.
- Test restoration in a non-production environment.
- Verify restored schemas and records.
- Confirm Flyway migration state after restoration.
- Document recovery responsibilities.

**Assumption:** Exact backup frequency, retention duration, recovery point objective (RPO), and recovery time objective (RTO) have not yet been established in the project requirements.

---

# 15. Database Testing Strategy

Database testing must verify schema correctness, persistence behavior, relationships, constraints, and service integration.

## 15.1 Migration Testing

Verify that:

- Flyway executes all migrations successfully.
- A clean database can be initialized.
- Migrations are applied in the correct order.
- Existing migrations validate successfully.
- Hibernate entity validation succeeds after migration.

## 15.2 Repository Testing

Verify that:

- Entities can be persisted.
- Records can be retrieved by identifiers.
- Custom repository queries return expected results.
- Pagination and filtering work correctly.
- Relationships load as expected.
- Unique constraints reject duplicate values.

## 15.3 Database Integration Testing

Use PostgreSQL-backed integration tests, preferably with Testcontainers.

Test:

- Actual PostgreSQL schema compatibility.
- Flyway migration execution.
- JPA mapping compatibility.
- Foreign-key constraints.
- Transaction rollback.
- Database query behavior.
- Database connection failure handling.

An in-memory database alone is insufficient to establish compatibility with PostgreSQL-specific schema behavior.

## 15.4 Security Testing

Verify that:

- Unauthorized users cannot access protected endpoints.
- Roles cannot perform operations outside their permissions.
- Database credentials are not exposed in logs or API responses.
- Application services cannot access other services' databases.
- Sensitive audit information is not exposed to unauthorized users.

## 15.5 Testing Tools

| Tool | Responsibility |
|---|---|
| JUnit 5 | Unit and integration test framework |
| Mockito | Mocking external dependencies |
| Spring Boot Test | Application integration testing |
| Testcontainers | Real PostgreSQL test environment |
| Flyway | Migration validation |
| Maven | Backend build and test execution |

---

# 16. CI Integration

Database migrations and integration tests must be included in the GitHub Actions CI workflow.

## 16.1 CI Responsibilities

The CI pipeline should:

1. Check out the source code.
2. Set up Java 24.
3. Build the backend using Maven.
4. Start PostgreSQL for database integration tests.
5. Execute Flyway migrations.
6. Execute unit tests.
7. Execute repository and integration tests.
8. Validate the final build result.

## 16.2 Example CI Workflow

```yaml
name: Asset-ERP Backend CI

on:
  push:
    branches:
      - main
  pull_request:
    branches:
      - main

jobs:
  backend-test:
    runs-on: ubuntu-latest

    steps:
      - name: Checkout source
        uses: actions/checkout@v4

      - name: Set up Java
        uses: actions/setup-java@v4
        with:
          distribution: temurin
          java-version: '24'
          cache: maven

      - name: Build and test backend
        run: ./mvnw clean verify
```

This is a starting example. The actual workflow must reflect the repository's Maven module structure and Testcontainers requirements.

CI performs automated verification. It does not automatically deploy the system.

---

# 17. Implementation Order

Database implementation must follow a dependency-aware sequence.

| Order | Implementation Task | Expected Result |
|---|---|---|
| 1 | Define service ownership and database boundaries | Approved database ownership model |
| 2 | Design database ER diagrams | Documented entity relationships |
| 3 | Finalize table definitions and constraints | Database schema specification |
| 4 | Configure PostgreSQL and Docker Compose | Working local database environment |
| 5 | Configure Flyway for each service | Version-controlled migration system |
| 6 | Implement Asset Service migrations | Asset database schema |
| 7 | Implement Maintenance Service migrations | Maintenance database schema |
| 8 | Implement Reporting Service migrations | Reporting database schema |
| 9 | Implement JPA entities | Entity-to-table mappings |
| 10 | Implement repositories | Database persistence and query layer |
| 11 | Implement constraints and indexes | Data integrity and query optimization |
| 12 | Implement cross-service validation | Service-owned data integration |
| 13 | Implement PostgreSQL integration tests | Verified database behavior |
| 14 | Integrate database tests into CI | Automated database verification |

## 17.1 Recommended Implementation Priority

The recommended order is:

**First:** Asset Service database, because it owns the primary asset records.

**Second:** Maintenance Service database, because maintenance requests reference registered assets.

**Third:** Reporting Service database, because reporting depends on information provided by the business services.

---

# 18. Implementation Tickets

The following is a proposed ticket breakdown for the database implementation epic. Confirm existing issue identifiers and dependencies in Linear before creating duplicates.

| Story ID | Title | Scope | Priority |
|---|---|---|---|
| DB-US-001 | Design service-owned database architecture and relational ERD | Ownership model, ER diagrams, constraints, and relationships | Must |
| DB-US-002 | Implement Asset Service schema and Flyway migrations | Asset Service PostgreSQL schema | Must |
| DB-US-003 | Implement Maintenance Service schema and Flyway migrations | Maintenance Service PostgreSQL schema | Must |
| DB-US-004 | Implement Reporting and Audit database schema | Reporting and audit persistence | Should |
| DB-US-005 | Implement JPA entities and repositories | Persistence layer implementation | Must |
| DB-US-006 | Implement database constraints and indexes | Integrity and query performance | Must |
| DB-US-007 | Implement PostgreSQL integration and migration tests | Database verification and automated tests | Must |
| DB-US-008 | Configure database containers and CI integration | Docker Compose and GitHub Actions database testing | Should |

## 18.1 Suggested Technical Subtasks

### DB-US-001: Database Architecture

- Define service-to-database ownership matrix.
- Create Asset Service ER diagram.
- Create Maintenance Service ER diagram.
- Create Reporting Service ER diagram.
- Document internal foreign keys.
- Document cross-service identifier references.
- Review database boundaries.

### DB-US-002: Asset Service Database

- Create PostgreSQL database configuration.
- Implement department and user metadata migrations.
- Implement receiving and received-item migrations.
- Implement asset categories and asset migrations.
- Implement document metadata migrations.
- Implement assignment and transfer migrations.
- Implement condition history migrations.
- Implement disposal migrations.
- Verify foreign keys, constraints, and indexes.

### DB-US-003: Maintenance Service Database

- Create Maintenance Service database configuration.
- Implement maintenance request migration.
- Implement inspection and diagnosis migrations.
- Implement approval migration.
- Implement work record migration.
- Implement spare-part migration.
- Implement material usage migration.
- Verify internal relationships and constraints.

### DB-US-004: Reporting and Audit

- Create Reporting Service database configuration.
- Implement report records migration.
- Implement audit logs migration.
- Define audit event structure.
- Define data ingestion and reporting integration.
- Test audit persistence.

### DB-US-005: JPA Persistence

- Implement entities for each service-owned table.
- Implement repository interfaces.
- Implement entity relationships.
- Implement DTO and mapper structures.
- Implement pagination and filtering queries.
- Verify entity mappings against Flyway migrations.

### DB-US-006: Integrity and Performance

- Add unique constraints.
- Add foreign-key constraints.
- Add check constraints.
- Add indexes.
- Validate active assignment rules.
- Validate maintenance material usage rules.
- Review query performance.

### DB-US-007: Database Testing

- Test clean database migrations.
- Test JPA entity mappings.
- Test repository queries.
- Test database constraints.
- Test transaction rollback.
- Test PostgreSQL integration.
- Test service database isolation.

### DB-US-008: Docker and CI

- Configure PostgreSQL Docker service.
- Configure initialization scripts.
- Configure service database environment variables.
- Configure local database health checks.
- Integrate migration tests into GitHub Actions.
- Verify CI failure behavior when migrations or tests fail.

---

# 19. Assumptions and Open Questions

The following items require confirmation before the database design is considered final.

## 19.1 Assumptions

1. Each business service owns its own logical PostgreSQL database.
2. All databases may initially run on one PostgreSQL server for local development.
3. Keycloak manages user authentication and credentials.
4. Application databases store user references and application metadata.
5. File contents are stored outside PostgreSQL, while document metadata and references are stored in the database.
6. Maintenance operations are performed internally by workshop personnel.
7. Reporting data is obtained through service APIs initially.
8. Each service maintains its own Flyway migrations.
9. The system uses local transactions rather than distributed database transactions.

## 19.2 Open Questions

| Question | Why It Matters |
|---|---|
| What is the approved asset status lifecycle? | Determines valid status values and transitions |
| What is the approved asset condition classification? | Determines condition enums and validation |
| Can an asset have more than one active assignment? | Determines database constraints |
| What information is mandatory for asset registration? | Determines required columns |
| What is the approved maintenance priority model? | Determines priority values |
| Which maintenance activities require manager approval? | Determines approval constraints and workflow |
| How should spare-part stock be managed? | Determines inventory behavior and transaction rules |
| What are the approved disposal methods? | Determines disposal validation |
| What is the audit retention policy? | Determines retention and archival design |
| What are the backup and recovery requirements? | Determines operational database configuration |
| Will reporting eventually use event-driven synchronization? | Determines reporting data architecture |

These questions must be resolved through the SRS and project decisions before final production implementation.

---

# 20. Definition of Done / Acceptance Criteria

## 20.1 Database Architecture

- [ ] Service database ownership is documented.
- [ ] Asset Service, Maintenance Service, and Reporting Service database boundaries are defined.
- [ ] No cross-service foreign keys exist.
- [ ] Cross-service references and communication are documented.
- [ ] ER diagrams are available for all service databases.

## 20.2 Schema Implementation

- [ ] All approved database tables are implemented.
- [ ] Primary keys are defined.
- [ ] Foreign keys are defined for internal relationships.
- [ ] Required fields use NOT NULL constraints.
- [ ] Unique constraints prevent duplicate business identifiers.
- [ ] Check constraints enforce applicable data rules.
- [ ] Indexes support frequently executed queries.
- [ ] Status values follow approved business rules.

## 20.3 Flyway

- [ ] Flyway is configured in each service.
- [ ] Each service has its own migration directory.
- [ ] Migrations execute successfully on clean databases.
- [ ] Migration history is maintained.
- [ ] Existing migrations are not modified after application.
- [ ] Hibernate schema validation passes.

## 20.4 JPA and Persistence

- [ ] All required JPA entities are implemented.
- [ ] Entity mappings match the database schema.
- [ ] Repository interfaces are implemented.
- [ ] Required database queries are implemented.
- [ ] Entity relationships follow service ownership boundaries.
- [ ] DTOs are used for API communication.
- [ ] Transactions are managed within each service.

## 20.5 Database Integration

- [ ] PostgreSQL 16 is configured.
- [ ] Docker Compose starts the local database environment.
- [ ] Each service connects to its own database.
- [ ] Database credentials are externalized.
- [ ] Service database access follows least privilege.
- [ ] Cross-service validation uses documented integration interfaces.

## 20.6 Testing and CI

- [ ] Migration tests pass.
- [ ] Repository tests pass.
- [ ] Entity mapping tests pass.
- [ ] Constraint and integrity tests pass.
- [ ] PostgreSQL integration tests pass.
- [ ] Database isolation tests pass.
- [ ] CI executes backend and database verification.
- [ ] Failed migrations or tests correctly fail the CI pipeline.

## 20.7 Documentation

- [ ] Database architecture is documented.
- [ ] All database tables are documented.
- [ ] ER diagrams are maintained.
- [ ] Migration structure is documented.
- [ ] Database configuration is documented.
- [ ] Open questions and assumptions are reviewed.
- [ ] Implementation tickets are linked to the database epic.

**Final acceptance condition:** The database implementation is complete when all approved service-owned schemas can be created from Flyway migrations, all JPA mappings and repositories work against PostgreSQL 16, service database boundaries are enforced, and automated database integration tests pass.

---

# 21. Final Implementation Principle

The database is the foundation of the Asset-ERP backend. Its implementation must preserve data integrity, service ownership, lifecycle history, and accountability.

The implementation must follow this sequence:

**Database Architecture → ER Diagrams → Schema Definition → Flyway Migrations → JPA Entities → Repositories → Database Integration → Testing → CI Verification.**

The database design must remain consistent with the approved SRS and the backend service architecture. Any requirement not yet confirmed must be resolved before it becomes a permanent database constraint or business rule.