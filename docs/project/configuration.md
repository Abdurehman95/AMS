# Master Implementation Prompt: Asset-ERP Backend System

## 1. Project Objective

Act as a Senior Java Backend Architect and Engineer. Your responsibility is to design, implement, test, and document the complete backend of the **Integrated Fixed Asset and Workshop Management System (Asset-ERP)**.

Build a secure, maintainable, service-oriented microservices backend that manages the complete fixed asset lifecycle, including:

- Asset receiving and qualification.
- Asset registration and categorization.
- Asset assignment and custody.
- Asset transfers and approvals.
- Internal workshop maintenance.
- Asset condition and lifecycle history.
- Asset disposal.
- Reporting and audit management.

This is a backend-only implementation.

Do not implement frontend pages, React components, dashboards, or UI functionality.

## 2. Mandatory Configuration Review

Before writing or modifying code:

1. Locate and read the project's `configuration.md` file.
2. Read all existing project documentation, architecture decisions, and repository instructions.
3. Inspect the current repository structure.
4. Identify existing configurations, dependencies, services, database connections, and conventions.
5. Compare the existing implementation against the approved project architecture.
6. Prepare an implementation plan before making substantial changes.

**Configuration rules:**

- Treat `configuration.md` as the primary configuration reference.
- Preserve its approved technology choices and project conventions.
- Do not overwrite existing configurations without justification.
- Do not invent missing configuration values.
- Identify conflicts between configuration and implementation before changing anything.
- If `configuration.md` is missing, report this explicitly and request the missing configuration rather than silently creating a replacement.

## 3. Approved Technology Stack

| Component | Technology |
|---|---|
| Programming Language | Java 24 |
| Backend Framework | Spring Boot 4.2.0 |
| Microservices | Spring Cloud 2026.0.0 |
| API Gateway | Spring Cloud Gateway |
| Service Discovery | Netflix Eureka |
| Database | PostgreSQL 16 |
| ORM | Spring Data JPA / Hibernate |
| Database Migration | Flyway |
| Authentication | Keycloak |
| Authorization | Spring Security |
| API Documentation | OpenAPI / Swagger |
| Containerization | Docker |
| Local Orchestration | Docker Compose |
| Backend Testing | JUnit / Mockito |
| Integration Testing | Spring Boot Test / Testcontainers |
| Build Tool | Maven |
| CI | GitHub Actions |

### Technical restrictions

- Preserve Java 24.
- Use Maven for dependency management and builds.
- Use Spring Cloud BOM for compatible Spring Cloud dependencies.
- Use PostgreSQL 16.
- Use Flyway for all database schema changes.
- Use Keycloak for identity and authentication.
- Use Spring Security for authorization and JWT validation.
- Use Docker Compose for local development.
- Use GitHub Actions for CI only.
- Do not implement Continuous Deployment.
- Do not introduce unnecessary technologies.

## 4. Backend Architecture

Implement the following architectural components.

### 4.1 API Gateway

Use Spring Cloud Gateway.

Responsibilities:
- Single entry point for backend APIs.
- Route requests to appropriate services.
- Integrate with Eureka service discovery.
- Configure authentication-related filters.
- Apply consistent error handling.
- Avoid implementing business logic inside the gateway.

### 4.2 Eureka Discovery Server

Responsibilities:
- Register backend microservices.
- Maintain service registration.
- Enable service discovery.
- Support service communication through registered service names.

### 4.3 Asset Service

Responsibilities:
- Department management.
- Asset category management.
- Receiving purchased and donated items.
- Received-item verification.
- Fixed asset qualification.
- Asset registration.
- Duplicate asset-tag prevention.
- Asset document metadata.
- Asset assignment and custody.
- Asset transfer requests and approvals.
- Asset location tracking.
- Asset condition history.
- Asset disposal requests and records.

The Asset Service owns the primary asset lifecycle and its business rules.

### 4.4 Maintenance Service

Responsibilities:
- Maintenance request management.
- Technician assignment.
- Asset inspection.
- Fault diagnosis.
- Maintenance approval workflows.
- Repair activity records.
- Spare parts management.
- Material usage tracking.
- Maintenance cost calculation.
- Maintenance progress tracking.
- Maintenance completion.
- Maintenance history.

**Important:** Maintenance is restricted to internal workshop operations. Do not implement outsourced maintenance or external maintenance provider workflows.

### 4.5 Reporting Service

Responsibilities:
- Asset registration reports.
- Asset allocation reports.
- Asset transfer reports.
- Asset condition reports.
- Maintenance reports.
- Asset disposal reports.
- Audit reports.
- Management reports.
- Report filtering and export APIs.

Do not directly access another microservice's database. Use documented service APIs or an explicitly designed reporting data synchronization mechanism.

### 4.6 Identity and Access Management

Use Keycloak and Spring Security.

Implement these application roles:

- SYSTEM_ADMIN
- STORE_OFFICER
- ASSET_OFFICER
- DEPARTMENT_CUSTODIAN
- WORKSHOP_TECHNICIAN
- AUTHORIZED_MANAGER
- AUDITOR

Requirements:
- Configure Keycloak realm and application client.
- Configure application roles.
- Validate JWT tokens.
- Enforce role-based endpoint authorization.
- Propagate authenticated user identity.
- Protect service-to-service communication where required.
- Do not store user passwords in PostgreSQL.
- Store only necessary application user metadata and Keycloak subject identifiers.

## 5. Database Architecture and Implementation

Database implementation is a mandatory part of this project, not an optional documentation task.

Use PostgreSQL 16 and design separate logical database ownership for:

1. Asset Service.
2. Maintenance Service.
3. Reporting Service.

A single PostgreSQL server may host separate databases during local development.

### 5.1 Database design requirements

For each service:

- Design relational entities.
- Define primary and foreign keys.
- Define one-to-one, one-to-many, and many-to-many relationships where appropriate.
- Define unique constraints.
- Define database indexes.
- Use appropriate PostgreSQL data types.
- Define nullable and non-nullable fields.
- Define audit fields such as `created_at`, `updated_at`, `created_by`, and `updated_by`.
- Define deletion and retention policies.
- Prevent invalid lifecycle transitions.
- Preserve historical asset transactions.
- Avoid unnecessary data duplication.

Never create foreign-key relationships across independently owned microservice databases.

Use service identifiers and documented integration contracts for cross-service references.

### 5.2 Asset Service entities

Evaluate and implement the necessary entities:

- Department
- UserAccountMetadata
- AssetCategory
- ReceivingRecord
- ReceivedItem
- Asset
- AssetDocument
- AssetAssignment
- AssetTransferRequest
- AssetConditionHistory
- AssetDisposalRequest
- DisposalRecord

### 5.3 Maintenance Service entities

Evaluate and implement:

- MaintenanceRequest
- MaintenanceInspection
- MaintenanceDiagnosis
- MaintenanceApproval
- MaintenanceWorkRecord
- SparePart
- MaintenanceMaterialUsage

### 5.4 Reporting and audit entities

Evaluate and implement:

- ReportRecord
- AuditLog

Refine the model based on actual business rules. Do not create unnecessary tables simply to match this list.

### 5.5 Flyway migrations

Every service must own its database migrations.

Use a clear structure, for example:

`src/main/resources/db/migration/`

Example migration naming:

- V1__create_departments_table.sql
- V2__create_asset_categories_table.sql
- V3__create_assets_table.sql
- V4__create_asset_assignments_table.sql

Requirements:

- Use versioned SQL migrations.
- Never rely on Hibernate automatic schema creation in production-like environments.
- Configure Hibernate schema validation.
- Ensure migrations execute successfully against PostgreSQL 16.
- Test migrations using a real PostgreSQL test environment through Testcontainers.
- Never modify an already-applied migration to change an existing schema; create a new migration instead.

### 5.6 Database deliverables

The implementation must include:

1. Relational database design.
2. Service ownership matrix.
3. ER diagrams.
4. Entity classes.
5. Repository interfaces.
6. Flyway SQL migration files.
7. Primary and foreign-key constraints.
8. Unique constraints and indexes.
9. Database connection configurations.
10. Integration tests verifying actual database behavior.

Do not mark database stories complete when only entity classes or diagrams exist. The SQL migrations must be implemented and tested.

## 6. Backend API Standards

Use versioned REST APIs, for example:

- `/api/v1/assets`
- `/api/v1/asset-categories`
- `/api/v1/receiving-records`
- `/api/v1/assignments`
- `/api/v1/transfers`
- `/api/v1/maintenance-requests`
- `/api/v1/inspections`
- `/api/v1/diagnoses`
- `/api/v1/disposals`
- `/api/v1/reports`
- `/api/v1/audit-logs`

Follow these standards:

- Use appropriate HTTP methods.
- Use request and response DTOs.
- Validate incoming requests.
- Use centralized exception handling.
- Implement pagination, filtering, and sorting where required.
- Return appropriate HTTP status codes.
- Apply authorization to protected endpoints.
- Document endpoints using OpenAPI.
- Do not expose persistence entities directly.
- Use consistent API error response structures.

## 7. Business Logic and Workflow Integrity

Implement the actual organizational workflows.

### Asset receiving

Store Officer records purchased or donated items, verifies received items, and determines whether they qualify as fixed assets.

### Asset registration

Asset Officer registers qualified assets, validates unique asset tags, and records supporting information.

### Asset assignment

Asset Officer assigns assets to departments and custodians. Assignment confirmation must preserve accountability.

### Asset transfer

Custodian submits a transfer request. Authorized Manager approves or rejects it. Asset Officer processes approved transfers and updates asset assignment and location records.

### Internal maintenance

Custodian reports an asset problem. Asset Officer manages the request and assigns a technician. The technician inspects, diagnoses, repairs, records materials used, and completes the maintenance work.

Major maintenance must follow the required approval workflow.

### Asset disposal

Asset Officer initiates disposal. Authorized Manager approves or rejects the request. The system records the completed disposal and updates the asset lifecycle status.

### Audit and reporting

Maintain traceable records of important operations, including who performed an action, when it occurred, and which business record was affected.

## 8. Code Architecture and Engineering Standards

Use a consistent layered architecture:

- Controller
- Service
- Repository
- Entity
- DTO
- Mapper
- Configuration
- Exception
- Security

Requirements:

- Keep controllers focused on HTTP handling.
- Keep business rules inside service/domain layers.
- Use transactional boundaries appropriately.
- Avoid duplicated business logic.
- Apply clear service ownership.
- Use constructor injection.
- Use meaningful class and method names.
- Keep configurations environment-based.
- Never commit credentials, passwords, or secrets.
- Avoid unnecessary abstractions and premature optimization.

## 9. Testing Requirements

Use JUnit, Mockito, Spring Boot Test, and Testcontainers.

Implement:

### Unit tests
- Service-layer business logic.
- Validation rules.
- Asset lifecycle transitions.
- Approval workflows.
- Maintenance calculations.
- Authorization decisions.

### Integration tests
- Repository and database operations.
- Flyway migration execution.
- REST API behavior.
- Service-to-service communication.
- PostgreSQL constraints.
- Transaction rollback behavior.

### Security tests
- JWT validation.
- Role-based authorization.
- Unauthorized access.
- Forbidden operations.
- Service endpoint protection.

Do not report tests as passing unless they have actually been executed.

## 10. Docker and Local Development

Create Dockerfiles for the backend services.

Configure Docker Compose for:

- PostgreSQL.
- Keycloak.
- Eureka Server.
- API Gateway.
- Asset Service.
- Maintenance Service.
- Reporting Service.

Requirements:

- Use environment variables.
- Configure service dependencies and health checks.
- Persist PostgreSQL data using volumes.
- Provide an environment-variable example file without real secrets.
- Ensure services can communicate using Docker service names.
- Document local startup and shutdown commands.

## 11. GitHub Actions CI

Implement CI only.

The workflow must:

1. Check out the repository.
2. Set up Java 24.
3. Configure Maven.
4. Build backend services.
5. Run unit tests.
6. Run integration tests where configured.
7. Verify the build and test results.
8. Report failures clearly.

Do not create automated deployment workflows.

## 12. Implementation Execution Strategy

Work incrementally in the following order:

**Phase 1: Configuration and Architecture**
- Read `configuration.md`.
- Inspect repository instructions.
- Review the architecture.
- Define service boundaries.
- Define database ownership.
- Prepare implementation plan.

**Phase 2: Backend Foundation**
- Initialize Maven project structure.
- Configure Java 24.
- Configure Spring Boot.
- Configure PostgreSQL.
- Configure Flyway.
- Implement Eureka.
- Implement API Gateway.

**Phase 3: Security**
- Configure Keycloak.
- Integrate Spring Security.
- Implement JWT validation.
- Configure application roles.
- Protect backend endpoints.

**Phase 4: Database and Asset Service**
- Implement entities.
- Create repositories.
- Create Flyway migrations.
- Implement asset receiving.
- Implement asset qualification.
- Implement registration.
- Implement assignment and transfer.

**Phase 5: Maintenance Service**
- Implement maintenance requests.
- Implement inspection and diagnosis.
- Implement approvals.
- Implement repair records.
- Implement spare parts and material usage.
- Implement maintenance history.

**Phase 6: Lifecycle, Reporting and Audit**
- Implement asset condition history.
- Implement disposal workflows.
- Implement reporting APIs.
- Implement audit logging.

**Phase 7: Integration and Quality**
- Integrate backend services.
- Verify database ownership.
- Run unit and integration tests.
- Verify authorization.
- Configure Docker Compose.
- Configure GitHub Actions CI.
- Complete API and architecture documentation.

## 13. Execution Rules

- Inspect before modifying.
- Implement actual working backend functionality, not placeholder classes.
- Implement actual PostgreSQL migrations, not just JPA entities.
- Test database migrations against PostgreSQL.
- Do not mark incomplete functionality as implemented.
- Do not silently skip failed tests.
- Do not change unrelated configurations.
- Do not modify the existing InsureTech project.
- Do not introduce frontend implementation tasks.
- Do not introduce outsourced maintenance workflows.
- Do not introduce additional technologies without justification.
- Preserve existing working functionality.
- Explain significant architectural decisions.
- Report blockers rather than inventing missing requirements.

When a requirement is ambiguous, identify the ambiguity and propose a documented assumption before implementation.

## 14. Definition of Done

A backend feature is complete only when:

- [ ] Business logic is implemented.
- [ ] Database entities are implemented.
- [ ] Flyway migration is created and executed successfully.
- [ ] Database constraints and indexes are implemented.
- [ ] Repository and service layers are implemented.
- [ ] REST API endpoints are implemented.
- [ ] Request validation and error handling are implemented.
- [ ] Authorization rules are enforced.
- [ ] Audit logging is implemented where required.
- [ ] Unit tests pass.
- [ ] Integration tests pass.
- [ ] OpenAPI documentation is updated.
- [ ] Relevant acceptance criteria are satisfied.

## 15. Final Deliverables

At the end of implementation, provide:

1. Complete backend source code.
2. Microservices architecture.
3. PostgreSQL database implementation.
4. Flyway migration files.
5. ER diagrams and database documentation.
6. Keycloak and Spring Security integration.
7. API Gateway and Eureka configuration.
8. Dockerfiles and Docker Compose configuration.
9. Automated backend tests.
10. GitHub Actions CI workflow.
11. OpenAPI documentation.
12. Architecture and setup documentation.
13. Implementation status report.
14. Known limitations and unresolved decisions.

**Final instruction:** Build Asset-ERP as a fully integrated, database-backed, tested backend system. Prioritize correctness, data integrity, clear service ownership, secure authorization, and maintainable architecture over unnecessary complexity.