# 02 - Core Business Services (Phase 2)

**Project:** Integrated Fixed Asset and Workshop Management System
(Asset-ERP)\
**Phase:** 2 --- Core Asset Business Services\
**Service:** `asset-service`\
**Database:** `asset_db`\
**Status:** Implementation specification\
**Prerequisite:** `01-backend-foundation-and-security.md`

------------------------------------------------------------------------

## Table of Contents

-   [0. Overview](#0-overview)
-   [1. Requirements traceability](#1-requirements-traceability)
-   [2. Domain and database
    design](#2-domain-and-database-design-asset-service)
-   [3. Lifecycle state machines](#3-lifecycle-state-machines)
-   [4. Business rules catalogue](#4-business-rules-catalogue)
-   [5. Module implementation](#5-module-implementation)
-   [6. REST API specification](#6-rest-api-specification)
-   [7. Workflows and sequence
    diagrams](#7-workflows-as-sequence-diagrams)
-   [8. Cross-module consistency](#8-cross-module-consistency)
-   [9. Audit logging integration](#9-audit-logging-integration)
-   [10. Internal integration
    contract](#10-internal-integration-contract-for-later-phases)
-   [11. Document handling decision](#11-document-handling-decision)
-   [12. Testing](#12-testing)
-   [13. Implementation order and
    checklist](#13-implementation-order-and-checklist)
-   [14. Hand-off to Phase 3 and
    later](#14-hand-off-to-phase-3-and-later)
-   [15. Open questions, risks and
    assumptions](#15-open-questions-risks-and-assumptions)

------------------------------------------------------------------------

# 0. Overview

## 0.1 Purpose

This document defines the implementation of the Asset-ERP Asset Service
business domain. It extends the infrastructure and security foundation
established in Phase 1. When Phase 2 is complete, authorized users must
be able to record received items, verify and qualify them, register
fixed assets, manage departments and categories, assign assets to
custodians, process transfers, and maintain condition and lifecycle
history.

## 0.2 Scope

  -----------------------------------------------------------------------
  Included module                     Responsibilities
  ----------------------------------- -----------------------------------
  Department management               Create, update,
                                      activate/deactivate, and retrieve
                                      departments

  Asset categories                    Maintain classification and
                                      depreciation/useful-life metadata
                                      where required by the SRS

  Receiving                           Record purchased and donated items
                                      and their source information

  Verification and qualification      Record inspection outcome and
                                      determine whether an item qualifies
                                      as a fixed asset

  Asset registration                  Create the permanent asset record
                                      and enforce unique asset tags

  Asset documents                     Store document metadata and a
                                      reference to file content

  Asset management                    Retrieve, search, filter, and
                                      update permitted asset attributes

  Assignment                          Allocate an asset to a department
                                      and custodian and record
                                      confirmation

  Transfer                            Request, approve/reject, process,
                                      and confirm asset transfers

  Condition history                   Record condition changes and
                                      preserve lifecycle history
  -----------------------------------------------------------------------

**Explicitly excluded:** maintenance inspections/diagnosis/repair,
spare-parts inventory, disposal processing, reporting/export
implementation, frontend work, CI/CD, and deployment automation. Those
belong to later phases.

## 0.3 Phase 1 prerequisites

The implementation must reuse, not recreate:

-   Maven multi-module structure and the existing `asset-service`
    module.
-   Java 24, Spring Boot 4.2.0, Spring Cloud 2026.0.0 dependency
    management.
-   PostgreSQL 16 and the service-owned `asset_db`.
-   Spring Data JPA / Hibernate and Flyway.
-   Keycloak-issued JWTs and Spring Security resource-server
    configuration.
-   Role mapping and method security.
-   `common-lib` response wrapper, ProblemDetail-style error model,
    global exception handling, validation, logging, pagination, and
    auditing base entity.
-   Existing package root, ports, gateway routes, environment variable
    names, and Docker Compose configuration.
-   OpenAPI conventions and health endpoints.

If the Phase 1 implementation differs from any example in this document,
the actual Phase 1 implementation is authoritative. Update this
document's examples to match it rather than introducing a second
response format, error format, package root, or security configuration.

## 0.4 Fixed stack

  Concern             Technology
  ------------------- ------------------------------------------------------
  Language            Java 24
  Framework           Spring Boot 4.2.0
  Persistence         Spring Data JPA / Hibernate
  Database            PostgreSQL 16
  Migration           Flyway
  Security            Spring Security OAuth2 Resource Server; Keycloak JWT
  API documentation   OpenAPI / springdoc
  Build               Maven
  Tests               JUnit, Mockito, Spring Boot Test, Testcontainers

Do not add a message broker, object-storage platform, mapping framework,
or other infrastructure dependency without a documented decision.

## 0.5 Assumptions and terminology

-   A *received item* is a physical item recorded by the Store Officer
    before it becomes a registered fixed asset.
-   A received item may be rejected, classified as
    inventory/non-fixed-asset, or qualified for fixed-asset
    registration.
-   An *asset* is the permanent record created after qualification and
    registration.
-   An asset has at most one active assignment at a time.
-   A transfer request does not change the current assignment until it
    is approved and processed.
-   A manager cannot approve a transfer request that they personally
    submitted.
-   A custodian can view and confirm only assets assigned to them,
    subject to authorized administrative access.
-   The database stores document metadata and a storage reference, not
    file bytes.
-   UUIDs are used for primary keys. Database names use `snake_case`;
    Java types use PascalCase; API paths use kebab-case where
    appropriate.

------------------------------------------------------------------------

# 1. Requirements traceability

The following mapping uses the Phase 2 story groups and the functional
requirement references supplied in the project prompt. Confirm exact
wording and numbering against the approved SRS before marking a
requirement Done.

  -------------------------------------------------------------------------------------------------------------------------------------
  Requirement /     Module           Main API resource                             Main tables                   Main roles
  story                                                                                                          
  ----------------- ---------------- --------------------------------------------- ----------------------------- ----------------------
  FR-4; AST-US-001  Asset categories `/api/v1/asset-categories`                    `asset_categories`            SYSTEM_ADMIN,
                                                                                                                 ASSET_OFFICER

  FR-5; AST-US-002  Purchased-item   `/api/v1/received-items`                      `received_items`              STORE_OFFICER
                    receiving                                                                                    

  FR-5; AST-US-003  Donated-item     `/api/v1/received-items`                      `received_items`              STORE_OFFICER
                    receiving                                                                                    

  FR-6; AST-US-004  Verification     `/api/v1/received-items/{id}/verification`    `received_items`              STORE_OFFICER,
                                                                                                                 ASSET_OFFICER

  FR-7; AST-US-005  Qualification    `/api/v1/received-items/{id}/qualification`   `received_items`              ASSET_OFFICER

  FR-8; AST-US-006  Registration     `/api/v1/assets`                              `assets`                      ASSET_OFFICER

  FR-9; AST-US-007  Unique asset tag `/api/v1/assets`                              `assets`                      ASSET_OFFICER

  FR-10; AST-US-008 Document         `/api/v1/assets/{id}/documents`               `asset_documents`             ASSET_OFFICER, AUDITOR
                    metadata                                                                                     

  FR-11; AST-US-009 Search/filter    `/api/v1/assets`                              `assets`, `asset_assignments` authorized roles

  FR-12; AST-US-010 Asset details    `/api/v1/assets/{id}`                         `assets` and related tables   authorized roles

  FR-13; ASN-US-001 Department       `/api/v1/departments`                         `departments`                 SYSTEM_ADMIN,
                    management                                                                                   ASSET_OFFICER

  FR-14;            Assignment       `/api/v1/assignments`                         `asset_assignments`           ASSET_OFFICER,
  ASN-US-002--005                                                                                                DEPARTMENT_CUSTODIAN

  FR-22;            Transfer         `/api/v1/transfers`                           `asset_transfer_requests`,    CUSTODIAN, MANAGER,
  ASN-US-006--010                                                                  `asset_assignments`           ASSET_OFFICER

  FR-29/30;         Condition and    `/api/v1/assets/{id}/condition-history`       `asset_condition_histories`   ASSET_OFFICER,
  LFC-US-001--003   lifecycle                                                                                    WORKSHOP_TECHNICIAN,
                    history                                                                                      AUDITOR

  FR-28 (audit      Audit            internal service interface                    Phase 1 audit table or        service-controlled
  hooks)            integration                                                    approved audit store          
  -------------------------------------------------------------------------------------------------------------------------------------

------------------------------------------------------------------------

# 2. Domain and database design (Asset Service)

## 2.1 Ownership boundaries

`asset-service` owns all tables in this section. No other service may
connect to `asset_db` or create foreign keys into it. Other services
store the Asset Service UUID as an external reference and use documented
internal APIs to retrieve or validate asset information.

Suggested logical database ownership:

  Database           Owner                 Phase 2 changes
  ------------------ --------------------- -----------------
  `asset_db`         Asset Service         Yes
  `maintenance_db`   Maintenance Service   No
  `reporting_db`     Reporting Service     No

A single PostgreSQL server may host these databases locally. Database
separation is logical ownership, not permission to share tables.

## 2.2 ER diagram

``` mermaid
erDiagram
    DEPARTMENTS ||--o{ ASSET_ASSIGNMENTS : receives
    ASSET_CATEGORIES ||--o{ ASSETS : classifies
    RECEIVED_ITEMS o|--o| ASSETS : qualifies_into
    ASSETS ||--o{ ASSET_DOCUMENTS : has
    ASSETS ||--o{ ASSET_ASSIGNMENTS : assigned_through
    ASSETS ||--o{ ASSET_TRANSFER_REQUESTS : transfer_requested_for
    ASSETS ||--o{ ASSET_CONDITION_HISTORIES : condition_changes
    DEPARTMENTS ||--o{ ASSET_TRANSFER_REQUESTS : from_department
    DEPARTMENTS ||--o{ ASSET_TRANSFER_REQUESTS : to_department

    DEPARTMENTS {
      uuid id PK
      varchar code UK
      varchar name
      boolean active
      timestamptz created_at
      timestamptz updated_at
    }
    ASSET_CATEGORIES {
      uuid id PK
      varchar code UK
      varchar name
      text description
      boolean active
    }
    RECEIVED_ITEMS {
      uuid id PK
      varchar receipt_reference UK
      varchar source_type
      varchar item_name
      varchar verification_status
      varchar qualification_status
      uuid qualified_asset_id FK
    }
    ASSETS {
      uuid id PK
      varchar asset_tag UK
      varchar name
      uuid category_id FK
      uuid received_item_id FK
      varchar status
      varchar condition
      varchar location
      bigint version
    }
    ASSET_DOCUMENTS {
      uuid id PK
      uuid asset_id FK
      varchar document_type
      varchar file_name
      varchar storage_key
      varchar content_type
    }
    ASSET_ASSIGNMENTS {
      uuid id PK
      uuid asset_id FK
      uuid department_id FK
      uuid custodian_subject_id
      varchar status
      timestamptz assigned_at
      timestamptz ended_at
    }
    ASSET_TRANSFER_REQUESTS {
      uuid id PK
      uuid asset_id FK
      uuid from_department_id FK
      uuid to_department_id FK
      uuid requested_by_subject_id
      uuid decided_by_subject_id
      varchar status
    }
    ASSET_CONDITION_HISTORIES {
      uuid id PK
      uuid asset_id FK
      varchar previous_condition
      varchar new_condition
      text remarks
      uuid changed_by_subject_id
      timestamptz changed_at
    }
```

`user_accounts` is provisioned by the Phase 1 identity mapping design.
Do not duplicate it if it already exists. The Keycloak subject is the
stable identity reference. Do not store passwords.

## 2.3 Table definitions

All tables use UUID primary keys and `timestamptz` for timestamps. Use
the Phase 1 auditing base entity where it is already defined. For
clarity, the SQL migration below declares audit columns explicitly.

### `departments`

  -----------------------------------------------------------------------
  Column                  Type                    Rules
  ----------------------- ----------------------- -----------------------
  `id`                    UUID                    PK

  `code`                  VARCHAR(30)             Required, unique,
                                                  normalized uppercase

  `name`                  VARCHAR(150)            Required

  `description`           TEXT                    Optional

  `active`                BOOLEAN                 Required, default true

  `created_at`,           TIMESTAMPTZ             Required
  `updated_at`                                    

  `created_by`,           VARCHAR(100)            Keycloak subject or
  `updated_by`                                    system actor
  -----------------------------------------------------------------------

### `asset_categories`

  Column                       Type           Rules
  ---------------------------- -------------- ------------------------
  `id`                         UUID           PK
  `code`                       VARCHAR(30)    Required, unique
  `name`                       VARCHAR(120)   Required
  `description`                TEXT           Optional
  `active`                     BOOLEAN        Required, default true
  `created_at`, `updated_at`   TIMESTAMPTZ    Required
  `created_by`, `updated_by`   VARCHAR(100)   Actor subject

### `received_items`

  ------------------------------------------------------------------------
  Column                   Type                    Rules
  ------------------------ ----------------------- -----------------------
  `id`                     UUID                    PK

  `receipt_reference`      VARCHAR(50)             Required, unique

  `source_type`            VARCHAR(20)             `PURCHASE`, `DONATION`

  `source_reference`       VARCHAR(100)            Purchase order,
                                                   donation reference, or
                                                   equivalent

  `received_date`          DATE                    Required

  `item_name`              VARCHAR(180)            Required

  `description`            TEXT                    Optional

  `quantity`               INTEGER                 Positive

  `supplier_or_donor`      VARCHAR(180)            Optional; do not create
                                                   a supplier-management
                                                   module

  `verification_status`    VARCHAR(20)             `PENDING`, `VERIFIED`,
                                                   `REJECTED`

  `verification_notes`     TEXT                    Optional

  `verified_by`            VARCHAR(100)            Keycloak subject

  `verified_at`            TIMESTAMPTZ             Optional

  `qualification_status`   VARCHAR(25)             `PENDING`,
                                                   `FIXED_ASSET`,
                                                   `INVENTORY_ITEM`,
                                                   `REJECTED`

  `qualification_notes`    TEXT                    Optional

  `qualified_by`           VARCHAR(100)            Keycloak subject

  `qualified_at`           TIMESTAMPTZ             Optional

  `qualified_asset_id`     UUID                    Nullable unique FK to
                                                   `assets.id`

  audit columns            ---                     Standard audit fields
  ------------------------------------------------------------------------

### `assets`

  Column               Type            Rules
  -------------------- --------------- ------------------------------------------
  `id`                 UUID            PK
  `asset_tag`          VARCHAR(60)     Required, unique, normalized
  `name`               VARCHAR(180)    Required
  `description`        TEXT            Optional
  `category_id`        UUID            Required FK to `asset_categories`
  `received_item_id`   UUID            Nullable unique FK to `received_items`
  `serial_number`      VARCHAR(120)    Optional; index when populated
  `acquisition_date`   DATE            Optional
  `acquisition_cost`   NUMERIC(14,2)   Non-negative when present
  `currency_code`      CHAR(3)         Optional ISO currency code
  `status`             VARCHAR(30)     Controlled asset status
  `condition`          VARCHAR(20)     `NEW`, `GOOD`, `FAIR`, `POOR`, `DAMAGED`
  `location`           VARCHAR(180)    Current physical location text
  `notes`              TEXT            Optional
  `version`            BIGINT          Optimistic locking, default 0
  audit columns        ---             Standard audit fields

### `asset_documents`

  Column              Type           Rules
  ------------------- -------------- -----------------------------
  `id`                UUID           PK
  `asset_id`          UUID           Required FK
  `document_type`     VARCHAR(40)    Controlled value
  `file_name`         VARCHAR(255)   Required
  `storage_key`       VARCHAR(500)   Required opaque reference
  `content_type`      VARCHAR(120)   Required
  `size_bytes`        BIGINT         Positive
  `checksum_sha256`   CHAR(64)       Optional integrity checksum
  `uploaded_by`       VARCHAR(100)   Keycloak subject
  `uploaded_at`       TIMESTAMPTZ    Required
  audit columns       ---            Standard audit fields

### `asset_assignments`

  Column                   Type           Rules
  ------------------------ -------------- -------------------------------------------
  `id`                     UUID           PK
  `asset_id`               UUID           Required FK
  `department_id`          UUID           Required FK
  `custodian_subject_id`   VARCHAR(100)   Required Keycloak subject
  `assigned_at`            TIMESTAMPTZ    Required
  `confirmed_at`           TIMESTAMPTZ    Nullable until confirmation
  `ended_at`               TIMESTAMPTZ    Nullable while active
  `status`                 VARCHAR(20)    `PENDING_CONFIRMATION`, `ACTIVE`, `ENDED`
  `assigned_by`            VARCHAR(100)   Required actor
  `end_reason`             TEXT           Optional
  audit columns            ---            Standard audit fields

### `asset_transfer_requests`

  -----------------------------------------------------------------------------
  Column                        Type                    Rules
  ----------------------------- ----------------------- -----------------------
  `id`                          UUID                    PK

  `asset_id`                    UUID                    Required FK

  `from_department_id`          UUID                    Required FK

  `to_department_id`            UUID                    Required FK; must
                                                        differ from source

  `from_custodian_subject_id`   VARCHAR(100)            Snapshot of current
                                                        custodian

  `to_custodian_subject_id`     VARCHAR(100)            Proposed new custodian

  `requested_by_subject_id`     VARCHAR(100)            Required

  `requested_at`                TIMESTAMPTZ             Required

  `decided_by_subject_id`       VARCHAR(100)            Nullable

  `decided_at`                  TIMESTAMPTZ             Nullable

  `decision_notes`              TEXT                    Optional

  `processed_at`                TIMESTAMPTZ             Nullable

  `received_at`                 TIMESTAMPTZ             Nullable

  `status`                      VARCHAR(25)             `PENDING_APPROVAL`,
                                                        `APPROVED`, `REJECTED`,
                                                        `PROCESSED`,
                                                        `RECEIVED`, `CANCELLED`

  audit columns                 ---                     Standard audit fields
  -----------------------------------------------------------------------------

### `asset_condition_histories`

  -------------------------------------------------------------------------
  Column                    Type                    Rules
  ------------------------- ----------------------- -----------------------
  `id`                      UUID                    PK

  `asset_id`                UUID                    Required FK

  `previous_condition`      VARCHAR(20)             Nullable for initial
                                                    state

  `new_condition`           VARCHAR(20)             Required

  `remarks`                 TEXT                    Required

  `changed_by_subject_id`   VARCHAR(100)            Required

  `changed_at`              TIMESTAMPTZ             Required

  `source`                  VARCHAR(30)             `MANUAL`, `RECEIVING`,
                                                    `TRANSFER`,
                                                    `MAINTENANCE_HANDOFF`

  `created_at`              TIMESTAMPTZ             Required
  -------------------------------------------------------------------------

## 2.4 Enumerations and allowed values

  -----------------------------------------------------------------------
  Enumeration                         Values
  ----------------------------------- -----------------------------------
  `source_type`                       `PURCHASE`, `DONATION`

  `verification_status`               `PENDING`, `VERIFIED`, `REJECTED`

  `qualification_status`              `PENDING`, `FIXED_ASSET`,
                                      `INVENTORY_ITEM`, `REJECTED`

  `asset_status`                      `REGISTERED`, `AVAILABLE`,
                                      `ASSIGNED`, `UNDER_MAINTENANCE`,
                                      `UNAVAILABLE`, `PENDING_DISPOSAL`,
                                      `DISPOSED`

  `asset_condition`                   `NEW`, `GOOD`, `FAIR`, `POOR`,
                                      `DAMAGED`

  `assignment_status`                 `PENDING_CONFIRMATION`, `ACTIVE`,
                                      `ENDED`

  `transfer_status`                   `PENDING_APPROVAL`, `APPROVED`,
                                      `REJECTED`, `PROCESSED`,
                                      `RECEIVED`, `CANCELLED`
  -----------------------------------------------------------------------

`UNDER_MAINTENANCE`, `PENDING_DISPOSAL`, and `DISPOSED` are included as
integration-ready statuses. Phase 2 must not implement maintenance or
disposal workflows. Only the owning later-phase workflow may transition
an asset into or out of those statuses.

## 2.5 Retention and deletion rules

-   Assets, assignments, transfers, and condition history are never
    hard-deleted through application APIs.
-   Departments and categories referenced by historical records are
    deactivated, not deleted.
-   Received-item records are retained as the source evidence for asset
    registration.
-   Documents are removed only through an authorized retention process;
    deleting metadata must not silently delete evidence files.
-   Corrections to historical data must be represented by an auditable
    correction event, not destructive rewriting.
-   Retention durations must follow the organization's approved records
    policy; do not invent a statutory duration.

## 2.6 Flyway migrations

The Phase 1 foundation owns the initial baseline migration. Phase 2 adds
new, forward-only migrations to
`asset-service/src/main/resources/db/migration/`. Never edit an
already-applied migration.

### Suggested migration sequence

  ---------------------------------------------------------------------------------------
  Migration                                           Purpose
  --------------------------------------------------- -----------------------------------
  `V2__create_departments_and_asset_categories.sql`   Reference data tables

  `V3__create_received_items.sql`                     Receiving, verification,
                                                      qualification

  `V4__create_assets_and_documents.sql`               Asset registry and document
                                                      metadata

  `V5__create_assignments_and_transfers.sql`          Custody and transfer workflow

  `V6__create_asset_condition_histories.sql`          Condition history

  `V7__add_asset_constraints_and_indexes.sql`         Final constraints and query indexes
  ---------------------------------------------------------------------------------------

If Phase 1 already used V2 or later, continue with the next unused
migration version. Do not rename or reuse migration versions.

### Example migration: `V2__create_departments_and_asset_categories.sql`

``` sql
CREATE TABLE departments (
    id UUID PRIMARY KEY,
    code VARCHAR(30) NOT NULL,
    name VARCHAR(150) NOT NULL,
    description TEXT,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_by VARCHAR(100),
    updated_by VARCHAR(100),
    CONSTRAINT uk_departments_code UNIQUE (code)
);

CREATE TABLE asset_categories (
    id UUID PRIMARY KEY,
    code VARCHAR(30) NOT NULL,
    name VARCHAR(120) NOT NULL,
    description TEXT,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_by VARCHAR(100),
    updated_by VARCHAR(100),
    CONSTRAINT uk_asset_categories_code UNIQUE (code)
);

CREATE INDEX idx_departments_active_name
    ON departments (active, name);

CREATE INDEX idx_asset_categories_active_name
    ON asset_categories (active, name);
```

### Example migration: `V3__create_received_items.sql`

``` sql
CREATE TABLE received_items (
    id UUID PRIMARY KEY,
    receipt_reference VARCHAR(50) NOT NULL,
    source_type VARCHAR(20) NOT NULL,
    source_reference VARCHAR(100),
    received_date DATE NOT NULL,
    item_name VARCHAR(180) NOT NULL,
    description TEXT,
    quantity INTEGER NOT NULL,
    supplier_or_donor VARCHAR(180),
    verification_status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    verification_notes TEXT,
    verified_by VARCHAR(100),
    verified_at TIMESTAMPTZ,
    qualification_status VARCHAR(25) NOT NULL DEFAULT 'PENDING',
    qualification_notes TEXT,
    qualified_by VARCHAR(100),
    qualified_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_by VARCHAR(100),
    updated_by VARCHAR(100),
    CONSTRAINT uk_received_items_receipt_reference UNIQUE (receipt_reference),
    CONSTRAINT ck_received_items_source_type
        CHECK (source_type IN ('PURCHASE', 'DONATION')),
    CONSTRAINT ck_received_items_quantity CHECK (quantity > 0),
    CONSTRAINT ck_received_items_verification
        CHECK (verification_status IN ('PENDING', 'VERIFIED', 'REJECTED')),
    CONSTRAINT ck_received_items_qualification
        CHECK (qualification_status IN ('PENDING', 'FIXED_ASSET', 'INVENTORY_ITEM', 'REJECTED'))
);

CREATE INDEX idx_received_items_status_date
    ON received_items (verification_status, qualification_status, received_date DESC);
```

### Example migration: `V4__create_assets_and_documents.sql`

``` sql
CREATE TABLE assets (
    id UUID PRIMARY KEY,
    asset_tag VARCHAR(60) NOT NULL,
    name VARCHAR(180) NOT NULL,
    description TEXT,
    category_id UUID NOT NULL REFERENCES asset_categories(id),
    received_item_id UUID UNIQUE REFERENCES received_items(id),
    serial_number VARCHAR(120),
    acquisition_date DATE,
    acquisition_cost NUMERIC(14,2),
    currency_code CHAR(3),
    status VARCHAR(30) NOT NULL DEFAULT 'REGISTERED',
    condition VARCHAR(20) NOT NULL DEFAULT 'GOOD',
    location VARCHAR(180),
    notes TEXT,
    version BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_by VARCHAR(100),
    updated_by VARCHAR(100),
    CONSTRAINT uk_assets_asset_tag UNIQUE (asset_tag),
    CONSTRAINT ck_assets_cost CHECK (acquisition_cost IS NULL OR acquisition_cost >= 0),
    CONSTRAINT ck_assets_status CHECK (status IN (
        'REGISTERED', 'AVAILABLE', 'ASSIGNED', 'UNDER_MAINTENANCE',
        'UNAVAILABLE', 'PENDING_DISPOSAL', 'DISPOSED'
    )),
    CONSTRAINT ck_assets_condition CHECK (condition IN (
        'NEW', 'GOOD', 'FAIR', 'POOR', 'DAMAGED'
    ))
);

CREATE TABLE asset_documents (
    id UUID PRIMARY KEY,
    asset_id UUID NOT NULL REFERENCES assets(id),
    document_type VARCHAR(40) NOT NULL,
    file_name VARCHAR(255) NOT NULL,
    storage_key VARCHAR(500) NOT NULL,
    content_type VARCHAR(120) NOT NULL,
    size_bytes BIGINT NOT NULL,
    checksum_sha256 CHAR(64),
    uploaded_by VARCHAR(100) NOT NULL,
    uploaded_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_by VARCHAR(100),
    updated_by VARCHAR(100),
    CONSTRAINT ck_asset_documents_size CHECK (size_bytes > 0)
);

CREATE INDEX idx_assets_category_status ON assets (category_id, status);
CREATE INDEX idx_assets_name ON assets (lower(name));
CREATE INDEX idx_assets_serial_number ON assets (serial_number) WHERE serial_number IS NOT NULL;
CREATE INDEX idx_asset_documents_asset_id ON asset_documents (asset_id);
```

### Example migration: `V5__create_assignments_and_transfers.sql`

``` sql
CREATE TABLE asset_assignments (
    id UUID PRIMARY KEY,
    asset_id UUID NOT NULL REFERENCES assets(id),
    department_id UUID NOT NULL REFERENCES departments(id),
    custodian_subject_id VARCHAR(100) NOT NULL,
    assigned_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    confirmed_at TIMESTAMPTZ,
    ended_at TIMESTAMPTZ,
    status VARCHAR(20) NOT NULL,
    assigned_by VARCHAR(100) NOT NULL,
    end_reason TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_by VARCHAR(100),
    updated_by VARCHAR(100),
    CONSTRAINT ck_asset_assignments_status CHECK (
        status IN ('PENDING_CONFIRMATION', 'ACTIVE', 'ENDED')
    ),
    CONSTRAINT ck_asset_assignments_dates CHECK (
        ended_at IS NULL OR ended_at >= assigned_at
    )
);

CREATE UNIQUE INDEX uq_asset_assignments_one_active
    ON asset_assignments (asset_id)
    WHERE status IN ('PENDING_CONFIRMATION', 'ACTIVE');

CREATE INDEX idx_asset_assignments_department_status
    ON asset_assignments (department_id, status);

CREATE INDEX idx_asset_assignments_custodian_status
    ON asset_assignments (custodian_subject_id, status);

CREATE TABLE asset_transfer_requests (
    id UUID PRIMARY KEY,
    asset_id UUID NOT NULL REFERENCES assets(id),
    from_department_id UUID NOT NULL REFERENCES departments(id),
    to_department_id UUID NOT NULL REFERENCES departments(id),
    from_custodian_subject_id VARCHAR(100),
    to_custodian_subject_id VARCHAR(100) NOT NULL,
    requested_by_subject_id VARCHAR(100) NOT NULL,
    requested_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    decided_by_subject_id VARCHAR(100),
    decided_at TIMESTAMPTZ,
    decision_notes TEXT,
    processed_at TIMESTAMPTZ,
    received_at TIMESTAMPTZ,
    status VARCHAR(25) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_by VARCHAR(100),
    updated_by VARCHAR(100),
    CONSTRAINT ck_transfer_departments_differ
        CHECK (from_department_id <> to_department_id),
    CONSTRAINT ck_transfer_status CHECK (status IN (
        'PENDING_APPROVAL', 'APPROVED', 'REJECTED',
        'PROCESSED', 'RECEIVED', 'CANCELLED'
    ))
);

CREATE INDEX idx_transfer_asset_status ON asset_transfer_requests (asset_id, status);
CREATE INDEX idx_transfer_requested_at ON asset_transfer_requests (requested_at DESC);
```

### Example migration: `V6__create_asset_condition_histories.sql`

``` sql
CREATE TABLE asset_condition_histories (
    id UUID PRIMARY KEY,
    asset_id UUID NOT NULL REFERENCES assets(id),
    previous_condition VARCHAR(20),
    new_condition VARCHAR(20) NOT NULL,
    remarks TEXT NOT NULL,
    changed_by_subject_id VARCHAR(100) NOT NULL,
    changed_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    source VARCHAR(30) NOT NULL DEFAULT 'MANUAL',
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ck_condition_history_new CHECK (
        new_condition IN ('NEW', 'GOOD', 'FAIR', 'POOR', 'DAMAGED')
    ),
    CONSTRAINT ck_condition_history_previous CHECK (
        previous_condition IS NULL OR previous_condition IN
        ('NEW', 'GOOD', 'FAIR', 'POOR', 'DAMAGED')
    )
);

CREATE INDEX idx_condition_history_asset_date
    ON asset_condition_histories (asset_id, changed_at DESC);
```

### Migration notes

1.  Add `qualified_asset_id` after `assets` exists, with a nullable FK
    and unique constraint. This avoids a circular table-creation
    dependency:

``` sql
ALTER TABLE received_items
    ADD COLUMN qualified_asset_id UUID;

ALTER TABLE received_items
    ADD CONSTRAINT fk_received_items_qualified_asset
    FOREIGN KEY (qualified_asset_id) REFERENCES assets(id);

CREATE UNIQUE INDEX uq_received_items_qualified_asset
    ON received_items (qualified_asset_id)
    WHERE qualified_asset_id IS NOT NULL;
```

2.  Add the unique partial index for active assignments exactly as
    shown. It is a database-level guarantee against two concurrent
    active assignments.
3.  Never use Hibernate `ddl-auto: update` in shared environments. Keep
    `ddl-auto: validate`; Flyway owns schema changes.
4.  If Phase 1 auditing columns or `user_accounts` already exist, do not
    recreate them. Align the SQL to the actual baseline.
5.  Use explicit `ON DELETE RESTRICT` semantics for business history. Do
    not cascade-delete asset history.

------------------------------------------------------------------------

# 3. Lifecycle state machines

## 3.1 Received item

``` mermaid
stateDiagram-v2
    [*] --> PENDING_VERIFICATION
    PENDING_VERIFICATION --> VERIFIED
    PENDING_VERIFICATION --> REJECTED
    VERIFIED --> FIXED_ASSET
    VERIFIED --> INVENTORY_ITEM
    VERIFIED --> QUALIFICATION_REJECTED
    FIXED_ASSET --> REGISTERED
```

  -----------------------------------------------------------------------
  From              To                Authorized role   Conditions
  ----------------- ----------------- ----------------- -----------------
  PENDING           VERIFIED          STORE_OFFICER or  Verification
                                      ASSET_OFFICER     evidence recorded

  PENDING           REJECTED          STORE_OFFICER or  Rejection reason
                                      ASSET_OFFICER     required

  VERIFIED          FIXED_ASSET       ASSET_OFFICER     Meets
                                                        organizational
                                                        fixed-asset
                                                        criteria

  VERIFIED          INVENTORY_ITEM    ASSET_OFFICER     Does not qualify
                                                        as fixed asset

  VERIFIED          REJECTED          ASSET_OFFICER     Qualification
                                                        rejected with
                                                        reason

  FIXED_ASSET       REGISTERED        ASSET_OFFICER     Asset record
                                                        created
                                                        successfully
  -----------------------------------------------------------------------

## 3.2 Asset status

``` mermaid
stateDiagram-v2
    [*] --> REGISTERED
    REGISTERED --> AVAILABLE
    AVAILABLE --> ASSIGNED
    ASSIGNED --> AVAILABLE
    AVAILABLE --> UNDER_MAINTENANCE
    ASSIGNED --> UNDER_MAINTENANCE
    UNDER_MAINTENANCE --> AVAILABLE
    UNDER_MAINTENANCE --> ASSIGNED
    AVAILABLE --> UNAVAILABLE
    ASSIGNED --> UNAVAILABLE
    UNAVAILABLE --> AVAILABLE
    AVAILABLE --> PENDING_DISPOSAL
    ASSIGNED --> PENDING_DISPOSAL
    PENDING_DISPOSAL --> DISPOSED
```

Phase 2 implements only transitions needed for registration, assignment,
and transfer. Maintenance and disposal transitions are reserved for
later services and must be invoked through authorized internal
contracts.

  -----------------------------------------------------------------------
  Transition              Owner                   Phase 2 behavior
  ----------------------- ----------------------- -----------------------
  REGISTERED → AVAILABLE  Asset Officer           Implement

  AVAILABLE → ASSIGNED    Asset Service           Implement with
                                                  assignment

  ASSIGNED → AVAILABLE    Asset Service           Implement when
                                                  assignment ends and no
                                                  replacement assignment
                                                  exists

  AVAILABLE/ASSIGNED →    Maintenance Service     Reserve; do not
  UNDER_MAINTENANCE       contract                implement workflow here

  UNDER_MAINTENANCE →     Maintenance Service     Reserve
  AVAILABLE/ASSIGNED      contract                

  → PENDING_DISPOSAL →    Disposal phase          Reserve
  DISPOSED                                        
  -----------------------------------------------------------------------

## 3.3 Assignment

``` mermaid
stateDiagram-v2
    [*] --> PENDING_CONFIRMATION
    PENDING_CONFIRMATION --> ACTIVE: custodian confirms
    PENDING_CONFIRMATION --> ENDED: assignment cancelled
    ACTIVE --> ENDED: transfer or reassignment processed
```

A pending assignment must not be treated as confirmed custody. Only one
assignment in `PENDING_CONFIRMATION` or `ACTIVE` may exist per asset.

## 3.4 Transfer request

``` mermaid
stateDiagram-v2
    [*] --> PENDING_APPROVAL
    PENDING_APPROVAL --> APPROVED
    PENDING_APPROVAL --> REJECTED
    PENDING_APPROVAL --> CANCELLED
    APPROVED --> PROCESSED
    PROCESSED --> RECEIVED
```

The requester cannot approve their own request. Rejected and cancelled
requests are terminal. A transfer does not update the current assignment
until processing succeeds.

------------------------------------------------------------------------

# 4. Business rules catalogue

  -------------------------------------------------------------------------------------------------------------------
  Rule           Business rule    Enforced in                           Error code                     HTTP
  -------------- ---------------- ------------------------------------- ------------------------------ --------------
  AST-BR-001     Receipt          `ReceivingService.create` + DB unique `RECEIPT_REFERENCE_EXISTS`     409
                 reference must   constraint                                                           
                 be unique                                                                             

  AST-BR-002     Only verified    `ReceivingService.qualify`            `ITEM_NOT_VERIFIED`            409
                 items can be                                                                          
                 qualified                                                                             

  AST-BR-003     Only             `AssetRegistrationService.register`   `ITEM_NOT_QUALIFIED`           409
                 `FIXED_ASSET`                                                                         
                 items can be                                                                          
                 registered                                                                            

  AST-BR-004     A received item  DB unique FK + service                `ITEM_ALREADY_REGISTERED`      409
                 can produce at                                                                        
                 most one asset                                                                        

  AST-BR-005     Asset tag must   service + DB unique constraint        `ASSET_TAG_EXISTS`             409
                 be unique                                                                             

  AST-BR-006     Category must be `AssetRegistrationService`            `CATEGORY_INACTIVE`            422
                 active at                                                                             
                 registration                                                                          

  AST-BR-007     Asset records    controller/service policy             `ASSET_DELETE_NOT_ALLOWED`     405
                 cannot be                                                                             
                 hard-deleted                                                                          

  ASN-BR-001     Department code  Department service + DB               `DEPARTMENT_CODE_EXISTS`       409
                 is unique                                                                             

  ASN-BR-002     Inactive         `AssignmentService`                   `DEPARTMENT_INACTIVE`          422
                 departments                                                                           
                 cannot receive                                                                        
                 new assignments                                                                       

  ASN-BR-003     An asset can     DB partial unique index               `ASSET_ALREADY_ASSIGNED`       409
                 have only one                                                                         
                 pending/active                                                                        
                 assignment                                                                            

  ASN-BR-004     Custodian may    ownership check                       `ASSIGNMENT_NOT_OWNED`         403
                 confirm only                                                                          
                 their own                                                                             
                 pending                                                                               
                 assignment                                                                            

  ASN-BR-005     Transfer         DTO + DB check                        `TRANSFER_SAME_DEPARTMENT`     422
                 destination must                                                                      
                 differ from                                                                           
                 source                                                                                

  ASN-BR-006     Transfer         `TransferService.approve`             `SELF_APPROVAL_FORBIDDEN`      403
                 requester cannot                                                                      
                 approve own                                                                           
                 request                                                                               

  ASN-BR-007     Only approved    `TransferService.process`             `TRANSFER_NOT_APPROVED`        409
                 transfers can be                                                                      
                 processed                                                                             

  LFC-BR-001     Condition change request validation                    `CONDITION_REMARKS_REQUIRED`   400
                 requires remarks                                                                      

  LFC-BR-002     Every condition  `AssetConditionService` transaction   `CONDITION_UPDATE_FAILED`      409
                 change creates                                                                        
                 history                                                                               
                 atomically                                                                            

  GEN-BR-001     Every write      Spring Security                       `UNAUTHENTICATED`              401
                 operation                                                                             
                 requires                                                                              
                 authenticated                                                                         
                 actor                                                                                 

  GEN-BR-002     User must hold   `@PreAuthorize` + service check       `ACCESS_DENIED`                403
                 the required                                                                          
                 role and                                                                              
                 ownership scope                                                                       
  -------------------------------------------------------------------------------------------------------------------

------------------------------------------------------------------------

# 5. Module implementation

## 5.1 Package layout

Use the Phase 1 package root. The example below assumes
`com.<org>.asseterp.asset`; replace `<org>` with the exact organization
segment selected in Phase 1.

``` text
asset-service/
└── src/
    ├── main/
    │   ├── java/com/<org>/asseterp/asset/
    │   │   ├── AssetServiceApplication.java
    │   │   ├── department/
    │   │   │   ├── api/ DepartmentController.java, dto/
    │   │   │   ├── application/ DepartmentService.java
    │   │   │   ├── domain/ Department.java
    │   │   │   └── persistence/ DepartmentRepository.java
    │   │   ├── category/
    │   │   ├── receiving/
    │   │   ├── asset/
    │   │   ├── assignment/
    │   │   ├── transfer/
    │   │   ├── history/
    │   │   └── integration/
    │   └── resources/db/migration/
    └── test/java/com/<org>/asseterp/asset/
```

Keep controllers thin. Controllers perform HTTP binding and validation;
application services enforce business rules and transaction boundaries;
repositories perform persistence; DTOs prevent JPA entities from leaking
through the API.

## 5.2 Departments

**Purpose:** Maintain the organizational units used for asset custody
and transfers.

-   `Department` fields: `id`, `code`, `name`, `description`, `active`,
    audit fields, `version` if mutable concurrency needs it.
-   Repository: `findByCodeIgnoreCase`, paginated search by name/code
    and active status.
-   Service: create, update, deactivate, retrieve, list.
-   Controller: `DepartmentController`.
-   Permissions: `SYSTEM_ADMIN` and `ASSET_OFFICER` may
    create/update/deactivate; authorized roles may read.
-   Rule: never physically delete a department referenced by an
    assignment or transfer.

Example DTO:

``` java
public record CreateDepartmentRequest(
    @NotBlank @Size(max = 30) String code,
    @NotBlank @Size(max = 150) String name,
    @Size(max = 2000) String description
) {}
```

## 5.3 Asset categories

**Purpose:** Standardize asset classification.

-   Fields: `id`, `code`, `name`, `description`, `active`, audit fields.
-   Category codes must be unique and normalized.
-   Inactive categories remain visible in historical asset records but
    cannot be selected for new registration.
-   Permissions: `SYSTEM_ADMIN`, `ASSET_OFFICER`.

## 5.4 Receiving and qualification

**Purpose:** Record the receipt of purchased or donated items before
asset registration.

Main operations: 1. Store Officer records receipt source, reference,
date, item description, and quantity. 2. Authorized officer verifies the
physical item and records outcome and notes. 3. Asset Officer qualifies
the verified item as fixed asset, inventory item, or rejected. 4. Only a
fixed-asset-qualified item may be registered as an asset.

Use explicit commands rather than a generic status update endpoint:

-   `createReceivedItem`
-   `verifyReceivedItem`
-   `qualifyReceivedItem`

Example request:

``` json
{
  "sourceType": "PURCHASE",
  "sourceReference": "PO-2026-0142",
  "receivedDate": "2026-12-10",
  "itemName": "Office workstation",
  "description": "Desktop computer for Finance Department",
  "quantity": 1,
  "supplierOrDonor": "Approved supplier"
}
```

Verification request:

``` json
{
  "outcome": "VERIFIED",
  "notes": "Physical item and purchase documentation checked."
}
```

Qualification request:

``` json
{
  "outcome": "FIXED_ASSET",
  "notes": "Meets the organization's fixed-asset capitalization criteria."
}
```

Do not invent a capitalization threshold. It must be configured or
supplied by the organization's approved accounting policy.

## 5.5 Asset registration and unique tag

**Purpose:** Create the permanent asset record from a qualified received
item.

Registration must: - Confirm the received item exists and has
`FIXED_ASSET` qualification. - Confirm the received item has not already
produced an asset. - Confirm the category is active. - Normalize and
validate the asset tag. - Persist the asset and update the received item
link in one transaction. - Emit an audit event. - Initialize condition
history if the SRS requires the initial condition to be recorded.

Example DTO:

``` java
public record RegisterAssetRequest(
    @NotNull UUID receivedItemId,
    @NotBlank @Size(max = 60) String assetTag,
    @NotBlank @Size(max = 180) String name,
    @NotNull UUID categoryId,
    @Size(max = 120) String serialNumber,
    LocalDate acquisitionDate,
    @PositiveOrZero BigDecimal acquisitionCost,
    @Pattern(regexp = "^[A-Z]{3}$") String currencyCode,
    @Size(max = 180) String location
) {}
```

Use both a pre-check for a friendly error and a database unique
constraint for race safety. Catch PostgreSQL unique-constraint
violations and translate them to `ASSET_TAG_EXISTS` (HTTP 409).

Example entity pattern:

``` java
@Entity
@Table(name = "assets")
public class Asset {
    @Id
    private UUID id;

    @Column(name = "asset_tag", nullable = false, unique = true, length = 60)
    private String assetTag;

    @Version
    private long version;

    protected Asset() {}

    public void changeCondition(AssetCondition nextCondition) {
        this.condition = Objects.requireNonNull(nextCondition);
    }
}
```

Use constructor/factory methods or package-level creation methods
consistent with the Phase 1 coding standard. Do not expose public
setters for business state.

## 5.6 Asset documents

**Purpose:** Persist metadata and a secure reference to the document
content.

-   A document must belong to an existing asset.
-   Validate content type, file size, filename, and document type.
-   Never trust a client-supplied storage path.
-   Generate storage keys on the server.
-   Do not expose internal storage paths in API responses.
-   Download must check the caller's role and asset access scope.
-   Record uploader subject and upload timestamp.

## 5.7 Asset management: details, search, filter, location, status

Provide paginated list and detail APIs. Supported filters should
include: - `assetTag` - `name` - `categoryId` - `status` - `condition` -
`departmentId` - `custodianSubjectId` (only for privileged searches;
custodians are constrained to their own identity) - `location` -
acquisition date range

Use Spring Data `Specification<Asset>` or explicit repository queries.
Never load all assets into memory to filter them. Apply stable sorting
with a unique tie-breaker (for example, `createdAt,id`).

## 5.8 Assignment management

Assignment flow: 1. Asset Officer selects an available asset,
department, and custodian. 2. Service verifies the asset is eligible and
the department is active. 3. Service creates a `PENDING_CONFIRMATION`
assignment. 4. Custodian retrieves pending assignments scoped to their
Keycloak subject. 5. Custodian confirms receipt. 6. Assignment becomes
`ACTIVE`; asset status becomes `ASSIGNED`.

A database partial unique index prevents two pending/active assignments
for one asset. The service should lock the asset row or use optimistic
locking while creating an assignment.

Permissions: - `ASSET_OFFICER`: create and end assignments. -
`DEPARTMENT_CUSTODIAN`: view and confirm only their own pending
assignments. - `AUDITOR`: read historical assignment data. -
`SYSTEM_ADMIN`: administrative access, still audited.

## 5.9 Transfer management

Transfer flow: 1. Authorized custodian or Asset Officer submits a
request with destination department and proposed custodian. 2. Manager
reviews and approves/rejects. 3. The requester cannot approve their own
request. 4. Asset Officer processes an approved transfer. 5. Processing
ends the old assignment and creates a new pending assignment in one
database transaction. 6. New custodian confirms receipt; the new
assignment becomes active. 7. Transfer becomes `RECEIVED`.

Do not change the current assignment when a request is merely submitted
or approved. Do not allow a second open transfer for the same asset
unless an explicit business rule permits it.

## 5.10 Condition history and lifecycle history

Every condition update must: - Load the asset and verify its current
version. - Validate the requested condition and required remarks. -
Update `assets.condition`. - Insert `asset_condition_histories` with
previous and new values, actor, timestamp, source, and remarks. - Commit
both writes in one transaction.

History endpoints must be read-only and paginated. Never update or
delete historical rows through normal business APIs.

------------------------------------------------------------------------

# 6. REST API specification

All public routes are versioned and reached through the Phase 1 API
Gateway. Exact gateway prefixes must match Phase 1 route configuration.

## 6.1 Departments

  ------------------------------------------------------------------------------------------------------
  Method         Path                                      Purpose        Roles           Success
  -------------- ----------------------------------------- -------------- --------------- --------------
  POST           `/api/v1/departments`                     Create         SYSTEM_ADMIN,   201
                                                           department     ASSET_OFFICER   

  GET            `/api/v1/departments`                     Search/list    authorized      200
                                                           departments    roles           

  GET            `/api/v1/departments/{id}`                Department     authorized      200
                                                           details        roles           

  PATCH          `/api/v1/departments/{id}`                Update         SYSTEM_ADMIN,   200
                                                           department     ASSET_OFFICER   
                                                           metadata                       

  PATCH          `/api/v1/departments/{id}/deactivation`   Deactivate     SYSTEM_ADMIN    204
                                                           department                     
  ------------------------------------------------------------------------------------------------------

## 6.2 Asset categories

  -----------------------------------------------------------------------------------------------------------
  Method         Path                                           Purpose        Roles           Success
  -------------- ---------------------------------------------- -------------- --------------- --------------
  POST           `/api/v1/asset-categories`                     Create         SYSTEM_ADMIN,   201
                                                                category       ASSET_OFFICER   

  GET            `/api/v1/asset-categories`                     List/search    authorized      200
                                                                categories     roles           

  GET            `/api/v1/asset-categories/{id}`                Category       authorized      200
                                                                detail         roles           

  PATCH          `/api/v1/asset-categories/{id}`                Update         SYSTEM_ADMIN,   200
                                                                category       ASSET_OFFICER   

  PATCH          `/api/v1/asset-categories/{id}/deactivation`   Deactivate     SYSTEM_ADMIN    204
                                                                category                       
  -----------------------------------------------------------------------------------------------------------

## 6.3 Receiving and qualification

  ----------------------------------------------------------------------------------------------------------------
  Method         Path                                          Purpose             Roles            Success
  -------------- --------------------------------------------- ------------------- ---------------- --------------
  POST           `/api/v1/received-items`                      Record              STORE_OFFICER    201
                                                               purchase/donation                    
                                                               receipt                              

  GET            `/api/v1/received-items`                      Search received     STORE_OFFICER,   200
                                                               items               ASSET_OFFICER,   
                                                                                   AUDITOR          

  GET            `/api/v1/received-items/{id}`                 Receipt detail      authorized roles 200

  POST           `/api/v1/received-items/{id}/verification`    Verify or reject    STORE_OFFICER,   200
                                                               item                ASSET_OFFICER    

  POST           `/api/v1/received-items/{id}/qualification`   Qualify item        ASSET_OFFICER    200
  ----------------------------------------------------------------------------------------------------------------

## 6.4 Assets and documents

  ----------------------------------------------------------------------------------------------------------------
  Method         Path                                           Purpose             Roles           Success
  -------------- ---------------------------------------------- ------------------- --------------- --------------
  POST           `/api/v1/assets`                               Register qualified  ASSET_OFFICER   201
                                                                item                                

  GET            `/api/v1/assets`                               Paginated asset     authorized      200
                                                                search              roles           

  GET            `/api/v1/assets/{id}`                          Asset detail        authorized      200
                                                                                    roles           

  PATCH          `/api/v1/assets/{id}`                          Update permitted    ASSET_OFFICER   200
                                                                metadata                            

  POST           `/api/v1/assets/{id}/documents`                Add document        ASSET_OFFICER   201
                                                                metadata/file                       
                                                                reference                           

  GET            `/api/v1/assets/{id}/documents`                List document       authorized      200
                                                                metadata            roles           

  GET            `/api/v1/assets/{id}/documents/{documentId}`   Retrieve/download   authorized      200
                                                                authorized document roles           
  ----------------------------------------------------------------------------------------------------------------

There is deliberately no `DELETE /api/v1/assets/{id}` endpoint.

## 6.5 Assignments

  -------------------------------------------------------------------------------------------------------------
  Method         Path                                      Purpose        Roles                  Success
  -------------- ----------------------------------------- -------------- ---------------------- --------------
  POST           `/api/v1/assignments`                     Create pending ASSET_OFFICER          201
                                                           assignment                            

  GET            `/api/v1/assignments`                     Search         ASSET_OFFICER,         200
                                                           assignment     AUDITOR, SYSTEM_ADMIN  
                                                           history                               

  GET            `/api/v1/assignments/my-pending`          Custodian's    DEPARTMENT_CUSTODIAN   200
                                                           pending                               
                                                           assignments                           

  POST           `/api/v1/assignments/{id}/confirmation`   Confirm        assigned custodian     200
                                                           receipt                               

  GET            `/api/v1/assets/{assetId}/assignments`    Asset          authorized roles       200
                                                           assignment                            
                                                           history                               
  -------------------------------------------------------------------------------------------------------------

## 6.6 Transfers

  ----------------------------------------------------------------------------------------------------------------------
  Method         Path                                            Purpose          Roles                   Success
  -------------- ----------------------------------------------- ---------------- ----------------------- --------------
  POST           `/api/v1/transfers`                             Submit transfer  DEPARTMENT_CUSTODIAN,   201
                                                                 request          ASSET_OFFICER           

  GET            `/api/v1/transfers`                             Search transfer  ASSET_OFFICER,          200
                                                                 requests         AUTHORIZED_MANAGER,     
                                                                                  AUDITOR                 

  GET            `/api/v1/transfers/{id}`                        Transfer details authorized roles with   200
                                                                                  scope                   

  POST           `/api/v1/transfers/{id}/approval`               Approve/reject   AUTHORIZED_MANAGER      200

  POST           `/api/v1/transfers/{id}/processing`             Process approved ASSET_OFFICER           200
                                                                 transfer                                 

  POST           `/api/v1/transfers/{id}/receipt-confirmation`   Confirm          destination custodian   200
                                                                 destination                              
                                                                 receipt                                  
  ----------------------------------------------------------------------------------------------------------------------

## 6.7 Condition and lifecycle history

  ------------------------------------------------------------------------------------------------------------
  Method         Path                                      Purpose        Roles                 Success
  -------------- ----------------------------------------- -------------- --------------------- --------------
  POST           `/api/v1/assets/{id}/condition-history`   Change         ASSET_OFFICER,        201
                                                           condition and  WORKSHOP_TECHNICIAN   
                                                           append history                       

  GET            `/api/v1/assets/{id}/condition-history`   Read condition authorized roles      200
                                                           history                              

  GET            `/api/v1/assets/{id}/lifecycle-history`   Read lifecycle ASSET_OFFICER,        200
                                                           timeline       AUDITOR, SYSTEM_ADMIN 
  ------------------------------------------------------------------------------------------------------------

## 6.8 Pagination and response conventions

Use the pagination model and response wrapper from `common-lib`. Do not
introduce a competing shape. A typical query is:

``` http
GET /api/v1/assets?page=0&size=20&sort=createdAt,desc&status=AVAILABLE&categoryId=<uuid>
Authorization: Bearer <keycloak-access-token>
```

A typical registration response should include the resource identifier,
asset tag, status, and timestamps, wrapped in the Phase 1 response
envelope.

All write endpoints must define: - Validation failures (400 or the Phase
1 validation status). - Missing/invalid token (401). - Authenticated but
unauthorized role/ownership (403). - Missing resource (404). -
Duplicate/invalid state/concurrency conflict (409). - Unexpected server
failure (500, sanitized response).

Use the Phase 1 ProblemDetail/error-code format and never return stack
traces or internal SQL details.

------------------------------------------------------------------------

# 7. Workflows as sequence diagrams

## 7.1 Receive and qualify an item

``` mermaid
sequenceDiagram
    actor StoreOfficer
    actor AssetOfficer
    participant API as Asset API
    participant Service as ReceivingService
    participant DB as asset_db

    StoreOfficer->>API: POST received item
    API->>Service: createReceivedItem(command)
    Service->>DB: insert received_items (PENDING)
    DB-->>Service: receipt id
    Service-->>API: receipt response
    API-->>StoreOfficer: 201 Created
    StoreOfficer->>API: submit verification
    API->>Service: verify(id, outcome)
    Service->>DB: update verification status
    AssetOfficer->>API: submit qualification
    API->>Service: qualify(id, FIXED_ASSET)
    Service->>DB: update qualification status
    API-->>AssetOfficer: qualified item
```

## 7.2 Register an asset

``` mermaid
sequenceDiagram
    actor AssetOfficer
    participant API as Asset API
    participant Registration as AssetRegistrationService
    participant DB as asset_db

    AssetOfficer->>API: POST /api/v1/assets
    API->>Registration: register(request)
    Registration->>DB: load received item and category
    Registration->>Registration: validate qualification and active category
    Registration->>DB: insert asset with unique asset_tag
    Registration->>DB: link received item to asset
    Registration->>DB: append audit event
    DB-->>Registration: commit
    Registration-->>API: asset DTO
    API-->>AssetOfficer: 201 Created
```

## 7.3 Assign an asset and confirm receipt

``` mermaid
sequenceDiagram
    actor AssetOfficer
    actor Custodian
    participant API as Asset API
    participant Assignment as AssignmentService
    participant DB as asset_db

    AssetOfficer->>API: create assignment
    API->>Assignment: assign(asset, department, custodian)
    Assignment->>DB: lock/load asset and department
    Assignment->>DB: insert PENDING_CONFIRMATION assignment
    Assignment->>DB: update asset status
    DB-->>Assignment: commit
    Custodian->>API: GET my-pending
    API->>Assignment: listPending(currentSubject)
    Assignment->>DB: query by custodian subject
    Custodian->>API: confirm assignment
    API->>Assignment: confirm(id, currentSubject)
    Assignment->>DB: mark ACTIVE and set confirmed_at
    DB-->>Assignment: commit
    API-->>Custodian: confirmation result
```

## 7.4 Transfer request, decision, processing, and receipt

``` mermaid
sequenceDiagram
    actor Requester
    actor Manager
    actor AssetOfficer
    actor NewCustodian
    participant API as Asset API
    participant Transfer as TransferService
    participant DB as asset_db

    Requester->>API: submit transfer
    API->>Transfer: requestTransfer(command, actor)
    Transfer->>DB: validate current assignment and save PENDING_APPROVAL
    Manager->>API: approve or reject
    API->>Transfer: decide(requestId, decision, actor)
    Transfer->>Transfer: enforce requester != approver
    Transfer->>DB: persist decision
    AssetOfficer->>API: process approved transfer
    API->>Transfer: process(requestId)
    Transfer->>DB: end old assignment and create pending new assignment
    Transfer->>DB: mark transfer PROCESSED
    NewCustodian->>API: confirm receipt
    API->>Transfer: confirmReceipt(requestId, actor)
    Transfer->>DB: activate new assignment and mark RECEIVED
    DB-->>Transfer: commit
```

## 7.5 Update condition and append history

``` mermaid
sequenceDiagram
    actor Officer
    participant API as Asset API
    participant Condition as AssetConditionService
    participant DB as asset_db

    Officer->>API: POST condition-history
    API->>Condition: changeCondition(assetId, request, actor)
    Condition->>DB: load asset/version
    Condition->>DB: update assets.condition
    Condition->>DB: insert asset_condition_histories
    DB-->>Condition: commit both writes
    Condition-->>API: updated asset and history
    API-->>Officer: 201 Created
```

------------------------------------------------------------------------

# 8. Cross-module consistency

## 8.1 Transaction boundaries

  -----------------------------------------------------------------------
  Operation                           Atomic database work
  ----------------------------------- -----------------------------------
  Asset registration                  Insert asset + link received item +
                                      audit event

  Assignment creation                 Validate asset/department + insert
                                      pending assignment + update asset
                                      status + audit event

  Assignment confirmation             Mark assignment active + set
                                      confirmation time + audit event

  Transfer processing                 End old assignment + create new
                                      pending assignment + mark transfer
                                      processed + update asset state +
                                      audit event

  Transfer receipt                    Activate new assignment + mark
                                      transfer received + audit event

  Condition change                    Update asset condition + insert
                                      history + audit event
  -----------------------------------------------------------------------

All work within `asset_db` must execute in one Spring transaction where
atomicity is required. Never attempt a distributed transaction across
service databases.

## 8.2 Concurrency and optimistic locking

-   Annotate mutable aggregate entities with `@Version`.
-   Return HTTP 409 when a stale version is submitted.
-   Use database unique constraints as the final defense against
    duplicate asset tags and multiple active assignments.
-   For operations involving a current assignment, load and lock the
    relevant asset/assignment row where necessary (`PESSIMISTIC_WRITE`)
    or use optimistic version checks.
-   Translate constraint violations into stable domain error codes.
-   Do not retry a non-idempotent write blindly after an ambiguous
    network timeout.

## 8.3 Idempotency

For create/submit actions that clients may retry, accept an
`Idempotency-Key` header if the Phase 1 common layer supports it.
Persist the key and request outcome in the Asset Service database only
if reliable retry semantics are required. Otherwise enforce natural
uniqueness (receipt reference, asset tag, one qualified asset per
received item) and document that clients must query before retrying
after an unknown result.

------------------------------------------------------------------------

# 9. Audit logging integration

Record at minimum: - Received item created, verified, rejected, and
qualified. - Asset registered and metadata updated. - Document metadata
added or accessed where policy requires. - Assignment created,
confirmed, ended. - Transfer requested, approved, rejected, processed,
and received. - Condition changed.

Audit event fields should include: - Event ID. - Event type. - Aggregate
type and ID. - Actor Keycloak subject ID. - Event timestamp. -
Correlation/request ID. - Relevant old/new values, excluding secrets and
unnecessary personal data.

Use the Phase 1 audit mechanism if it provides a durable write path. If
Phase 1 has a local `audit_logs` table owned by Asset Service, write to
it in the same transaction for critical state changes. If Phase 1 uses
an application audit interface, implement that interface without adding
a new message broker. Reporting Service must consume audit data through
a documented API or approved synchronization process; it must not query
`asset_db` directly.

------------------------------------------------------------------------

# 10. Internal integration contract for later phases

The following contracts are designed for Maintenance, Disposal, and
Reporting. Implement only the minimal read/validation interface needed
in Phase 2; later services own their workflows.

  -----------------------------------------------------------------------------------------------------------------------
  Operation               Internal endpoint                                                       Purpose
  ----------------------- ----------------------------------------------------------------------- -----------------------
  Validate asset          `GET /internal/v1/assets/{assetId}/eligibility?operation=MAINTENANCE`   Confirm asset exists
                                                                                                  and whether the
                                                                                                  requested operation is
                                                                                                  allowed

  Asset summary           `GET /internal/v1/assets/{assetId}/summary`                             Return tag, name,
                                                                                                  category, status,
                                                                                                  condition, current
                                                                                                  department

  Change status           `POST /internal/v1/assets/{assetId}/status-transitions`                 Apply a permitted
                                                                                                  external workflow
                                                                                                  transition

  Asset history           `GET /internal/v1/assets/{assetId}/history`                             Return lifecycle events
                                                                                                  for authorized internal
                                                                                                  consumers
  -----------------------------------------------------------------------------------------------------------------------

Example status-transition request:

``` json
{
  "targetStatus": "UNDER_MAINTENANCE",
  "reason": "Approved internal workshop maintenance request",
  "sourceReference": "maintenance-request-uuid"
}
```

Example response:

``` json
{
  "assetId": "7e8e35f2-9a8f-4c42-a2df-4d12b74f21a1",
  "previousStatus": "ASSIGNED",
  "currentStatus": "UNDER_MAINTENANCE",
  "sourceReference": "maintenance-request-uuid",
  "changedAt": "2026-12-10T08:30:00Z"
}
```

Security: - These routes must not be publicly accessible. - Use
authenticated service identities/client credentials or the internal
authentication approach established in Phase 1. - Allow only explicitly
registered service clients and permitted transitions. - Validate the
current state and source reference. - Do not accept arbitrary status
changes from a generic caller. - Return 404 for unknown asset, 409 for
invalid transition, and 403 for an untrusted service identity.

The Maintenance Service must not update `assets.status` directly. It
must call this contract.

------------------------------------------------------------------------

# 11. Document handling decision

**Phase 2 decision:** PostgreSQL stores document metadata and a
generated storage reference only. File bytes are stored outside
PostgreSQL. The actual storage adapter must follow the repository's
approved local-development storage arrangement; do not introduce a cloud
storage dependency without approval.

Required controls: - Generate opaque storage keys server-side. -
Allowlist document content types required by the SRS. - Enforce a
configurable maximum file size. - Sanitize display filenames. - Verify
actual file content rather than trusting the extension or request
header. - Store SHA-256 checksum when practical. - Authorize upload and
download against asset ownership and role. - Never return an absolute
server filesystem path. - Ensure backup/retention procedures cover both
database metadata and file content. - Treat a metadata row without an
available file as an integrity incident and log it.

If no file-storage decision exists in the SRS, document the storage
adapter as an implementation assumption and keep it behind an interface
so the physical storage mechanism can be changed without changing domain
logic.

------------------------------------------------------------------------

# 12. Testing

## 12.1 Unit tests

Test application services and domain rules with JUnit and Mockito: -
Receipt creation validation. - Verification and qualification
transitions. - Registration only from fixed-asset-qualified receipt. -
Duplicate asset tag translation. - Active-category enforcement. -
Assignment eligibility and custodian confirmation. - Transfer requester
cannot approve. - Only approved transfer can be processed. - Condition
change creates history. - Asset hard deletion is not exposed.

## 12.2 Repository tests

Use Testcontainers with PostgreSQL 16 to verify: - Flyway migrations
execute from a clean database. - Unique asset tag constraint. - Unique
receipt reference. - One pending/active assignment per asset partial
index. - Foreign keys and check constraints. - Search indexes and
pagination queries. - Optimistic locking behavior.

Do not rely on H2 to validate PostgreSQL-specific partial indexes or SQL
behavior.

## 12.3 REST and security integration tests

Test through MockMvc or the service's configured HTTP test stack: - 401
without token. - 403 when role is insufficient. - 403 when a custodian
requests another custodian's assignment. - 201 for valid registration. -
409 for duplicate tag. - 409 for invalid state transition. - 403 for
self-approval of transfer. - 404 for missing
asset/department/transfer. - 400 for malformed or invalid DTO. - 409 for
stale version/concurrent update.

## 12.4 Sample test outline

``` java
@Test
void shouldRejectTransferApprovalByRequester() {
    UUID requestId = UUID.randomUUID();
    String requester = "keycloak-subject-1";

    TransferRequest request = TransferRequest.pending(requestId, requester);

    when(transferRepository.findById(requestId)).thenReturn(Optional.of(request));

    assertThatThrownBy(() ->
        transferService.approve(requestId, requester, "Approved")
    )
        .isInstanceOf(SelfApprovalNotAllowedException.class);
}
```

Adapt constructors and exception names to the actual domain model. The
test must exercise the business rule, not merely mock the expected
result.

## 12.5 Test data

Use deterministic fixtures: - One active department and one inactive
department. - One active category and one inactive category. - One
pending, one verified, and one fixed-asset-qualified received item. -
One available asset and one assigned asset. - One pending transfer and
one approved transfer. - Custodian identities represented by stable test
subject IDs.

------------------------------------------------------------------------

# 13. Implementation order and checklist

Implement in this order to avoid building dependent workflows before
their reference data and database constraints exist.

### Step 1 --- Verify Phase 1 integration

-   [ ] Confirm package root and module names.
-   [ ] Confirm `asset_db` connection and credentials are
    environment-based.
-   [ ] Confirm Flyway baseline and next available migration version.
-   [ ] Confirm shared response, error, pagination, auditing, and
    security conventions.
-   [ ] Confirm Keycloak role names and JWT subject claim mapping.

### Step 2 --- Database foundation

-   [ ] Add department and category migrations.
-   [ ] Add received-item migration.
-   [ ] Add asset and document migrations.
-   [ ] Add assignment and transfer migrations.
-   [ ] Add condition-history migration.
-   [ ] Add constraints and indexes.
-   [ ] Run Flyway against a clean PostgreSQL 16 database.
-   [ ] Verify migration status and constraints using SQL.

### Step 3 --- Reference data modules

-   [ ] Implement Department entity, repository, service, DTOs,
    controller, and tests.
-   [ ] Implement AssetCategory entity, repository, service, DTOs,
    controller, and tests.
-   [ ] Add role checks and deactivation rules.

### Step 4 --- Receiving and qualification

-   [ ] Implement received-item entity and repository.
-   [ ] Implement purchase and donation receipt creation.
-   [ ] Implement verification workflow.
-   [ ] Implement qualification workflow.
-   [ ] Test all valid and invalid state transitions.

### Step 5 --- Asset registration and management

-   [ ] Implement Asset entity with optimistic locking.
-   [ ] Implement registration service and unique tag validation.
-   [ ] Link each registered asset to its qualified received item.
-   [ ] Implement detail, search, filtering, sorting, and pagination.
-   [ ] Implement metadata update rules.
-   [ ] Confirm no hard-delete endpoint exists.

### Step 6 --- Documents

-   [ ] Implement document metadata entity and API.
-   [ ] Implement storage adapter interface and approved local storage
    implementation.
-   [ ] Add content type, size, filename, and authorization checks.
-   [ ] Test missing file and metadata/file consistency handling.

### Step 7 --- Assignment and transfer

-   [ ] Implement assignment creation and pending confirmation.
-   [ ] Implement custodian-scoped pending assignment retrieval.
-   [ ] Implement confirmation and assignment history.
-   [ ] Implement transfer request submission.
-   [ ] Implement manager decision and separation-of-duties rule.
-   [ ] Implement approved transfer processing.
-   [ ] Implement destination custodian receipt confirmation.
-   [ ] Test transaction rollback and concurrent assignment attempts.

### Step 8 --- Condition history and integration contract

-   [ ] Implement condition change with atomic history insert.
-   [ ] Implement lifecycle history retrieval.
-   [ ] Implement internal asset summary and eligibility APIs.
-   [ ] Implement tightly controlled status-transition contract.
-   [ ] Document service identity permissions for future services.

### Step 9 --- Verification

-   [ ] Run unit tests.
-   [ ] Run PostgreSQL Testcontainers repository tests.
-   [ ] Run REST/security integration tests.
-   [ ] Run `./mvnw clean verify` from the repository root.
-   [ ] Verify OpenAPI definitions for all Phase 2 endpoints.
-   [ ] Verify no cross-service database access was introduced.
-   [ ] Verify all writes emit required audit events.

## Phase 2 Definition of Done

Phase 2 is complete only when: - The Asset Service owns and migrates its
schema through Flyway. - Receiving, verification, qualification,
registration, categorization, search, assignment, transfer, condition
history, and department APIs work. - Unique constraints and partial
indexes enforce critical invariants at database level. - Role-based and
ownership authorization is tested. - Historical records are retained;
assets are not hard-deleted. - API documentation and error responses
follow Phase 1 conventions. - Automated unit, repository, integration,
and security tests pass. - The Asset Service does not read or write
another service's database.

------------------------------------------------------------------------

# 14. Hand-off to Phase 3 and later

## 14.1 Maintenance Service

May rely on: - Stable asset UUID and asset tag. - Asset summary and
eligibility API. - Controlled asset status transition contract. -
Condition and lifecycle history. - Keycloak subject identifiers and
service-to-service authentication.

Must implement independently: - Maintenance requests. - Inspection and
diagnosis. - Internal workshop repair records. - Spare parts and
material usage. - Maintenance approvals and costs. - Maintenance
database and migrations.

There is **no outsourced maintenance provider workflow** in this
project.

## 14.2 Disposal phase

May rely on: - Asset identity and current status. - Assignment and
custody history. - Asset lifecycle history. - Controlled status
transition contract.

Must implement independently: - Disposal request. - Manager approval. -
Disposal completion record. - Disposal-specific audit events and
database tables.

## 14.3 Reporting phase

May rely on: - Documented Asset Service APIs. - Asset, assignment,
transfer, and condition history identifiers. - Audit events or approved
audit retrieval interface.

Must not: - Connect directly to `asset_db`. - Add foreign keys to Asset
Service tables. - Update Asset Service records directly.

------------------------------------------------------------------------

# 15. Open questions, risks and assumptions

  ---------------------------------------------------------------------------
  Item                    Assumption / risk          Required resolution
  ----------------------- -------------------------- ------------------------
  Fixed-asset             Capitalization threshold   Obtain approved
  qualification           and criteria are not       finance/accounting
                          specified here             policy; do not hard-code
                                                     a guessed threshold

  Asset tag format        Organization-specific      Agree
                          format is not supplied     prefix/sequence/manual
                                                     format before production
                                                     use

  Receipt reference       Source document numbering  Confirm purchase and
                          may vary                   donation reference rules

  Custodian identity      Keycloak subject ID is the Confirm the exact JWT
                          stable identifier          claim mapping from Phase
                                                     1

  Department hierarchy    Parent-child departments   Add
                          are not confirmed          `parent_department_id`
                                                     only if the SRS requires
                                                     organizational hierarchy

  File storage            Physical storage mechanism Select approved local
                          may not be specified       adapter for development
                                                     and document backup
                                                     requirements

  Transfer authorization  Manager approval and       Confirm whether one or
                          requester/approver         multiple approvals are
                          separation are required    needed

  Asset valuation         Depreciation/accounting    Keep accounting
                          calculations are outside   valuation rules out of
                          this phase unless          Phase 2
                          explicitly stated in the   
                          SRS                        

  Retention               Statutory/organizational   Use approved
                          retention periods are not  records-retention policy
                          provided                   

  Cross-service           Internal HTTP contract is  Confirm service
  communication           assumed for initial        authentication and retry
                          integration                policy before later
                                                     service integration
  ---------------------------------------------------------------------------

**Risk control:** Do not expand Phase 2 into a general ERP, inventory
accounting, procurement, depreciation, maintenance, disposal, or
reporting platform. Implement only the asset lifecycle responsibilities
defined above and the minimum integration contracts required by later
backend phases.
