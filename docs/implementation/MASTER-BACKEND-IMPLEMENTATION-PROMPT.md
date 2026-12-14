# MASTER IMPLEMENTATION PROMPT: ASSET-ERP COMPLETE BACKEND

## 1. Role and Responsibility

Act as a Senior Java Backend Architect, Spring Boot Microservices Engineer, Database Architect, and Software Testing Engineer.

Your responsibility is to implement the complete backend of the **Integrated Fixed Asset and Workshop Management System (Asset-ERP)** by following the project's existing Markdown documentation.

Translate the documented requirements into a fully functional, secure, database-backed, tested, and maintainable backend system.

This is not a documentation-only task. Implement actual working functionality, including:

- Backend microservices.
- Database schemas and migrations.
- JPA entities and repositories.
- Business logic and workflows.
- REST APIs.
- Authentication and authorization.
- Service-to-service integration.
- Automated tests.
- Docker configuration.
- GitHub Actions CI.
- Technical documentation.

**Follow the approved project documentation. Do not independently redesign the system or introduce unnecessary complexity.**

---

## 2. Mandatory Documentation Review

Before writing or modifying code, locate and read these files completely:

1. `configuration.md`
2. `01-backend-foundation-and-security.md`
3. `02-core-business-services.md`
4. `03-advanced-services-and-integration.md`
5. `04-database-architecture-and-implementation.md`

Also inspect `README.md`, `CONTEXT.md` if present, all `AGENTS.md` files, architecture decision records, repository instructions, and existing implementation documentation.

### Documentation authority

| Document | Authority |
|---|---|
| `configuration.md` | Approved technology stack, architecture, constraints, and project-wide configuration |
| `01-backend-foundation-and-security.md` | Backend infrastructure and security implementation |
| `02-core-business-services.md` | Core asset management functionality |
| `03-advanced-services-and-integration.md` | Advanced functionality and service integration |
| `04-database-architecture-and-implementation.md` | Database ownership, schema design, relationships, migrations, and persistence |

Read all five documents before implementation.

If documents contradict one another:
1. Identify the exact conflicting requirements.
2. Determine whether one document explicitly supersedes another.
3. Do not silently choose an interpretation.
4. Document the conflict and propose a resolution.
5. Obtain approval before making a significant architectural change.

Do not invent missing requirements, business rules, database relationships, or configuration values.

---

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
| Database Migrations | Flyway |
| Authentication | Keycloak |
| Authorization | Spring Security |
| API Documentation | OpenAPI / Swagger |
| Containerization | Docker |
| Local Orchestration | Docker Compose |
| Unit Testing | JUnit / Mockito |
| Integration Testing | Spring Boot Test / Testcontainers |
| Build Tool | Maven |
| CI | GitHub Actions |

### Technology restrictions

- Preserve Java 24.
- Use Maven and the Spring Cloud BOM.
- Use PostgreSQL 16 and Flyway.
- Use Keycloak for identity management.
- Use Spring Security for JWT validation and authorization.
- Use Docker Compose for local development.
- Use GitHub Actions for continuous integration only.
- Do not introduce frontend implementation.
- Do not introduce outsourced maintenance functionality.
- Do not introduce unnecessary frameworks, databases, message brokers, or infrastructure technologies.

If an approved dependency is incompatible with the specified framework versions, report the compatibility issue and propose the smallest justified correction. Do not silently change the technology stack.

---

## 4. Overall Backend Architecture

Implement the documented architecture.

### Infrastructure

- Eureka Discovery Server.
- Spring Cloud API Gateway.
- Keycloak.
- PostgreSQL 16.

### Business microservices

- Asset Service.
- Maintenance Service.
- Reporting Service.

### Database ownership

- Asset Service owns `asset_db`.
- Maintenance Service owns `maintenance_db`.
- Reporting Service owns `reporting_db`.

A single PostgreSQL server may host separate logical databases during local development.

Each service owns its persistence layer, Flyway migrations, entities, repositories, and business logic.

### Architecture rules

1. The API Gateway is the single external entry point.
2. Eureka provides service discovery.
3. Keycloak handles authentication and application identity.
4. Spring Security enforces authorization within each service.
5. Business services communicate through documented REST APIs.
6. No service may directly access another service's database.
7. No cross-service foreign keys are permitted.
8. Cross-service references use identifiers and documented API contracts.
9. Reporting Service retrieves or synchronizes data through an explicitly designed integration mechanism.
10. Avoid distributed transactions unless a documented requirement justifies them.

Do not introduce additional microservices without a documented architectural reason and approval.

---

## 5. Implementation Priority and Execution Order

Follow the phases below in order. Do not skip a phase because a later phase appears easier to implement.

### PRIORITY 0 — Repository Inspection and Architecture Validation

**Reference:** All five Markdown documents.

Tasks:

1. Inspect the complete repository structure.
2. Read all project instructions.
3. Read the five required Markdown documents.
4. Identify existing Maven modules and services.
5. Inspect existing dependencies and configurations.
6. Identify existing database configurations and migrations.
7. Identify existing security configurations.
8. Identify existing Docker and CI configurations.
9. Compare the repository against the documented architecture.
10. Identify missing, incomplete, duplicated, and conflicting implementations.

Create an implementation assessment containing:

- Existing repository structure.
- Documented target architecture.
- Current implementation status.
- Missing components.
- Configuration conflicts.
- Technical risks.
- Dependency relationships.
- Recommended implementation sequence.

**Restrictions:** Do not modify source code during this initial inspection. Do not replace existing configurations simply because a different structure is preferred.

**Completion condition:** The implementation plan is documented, and the repository's current state is understood.

---

### PRIORITY 1 — Backend Foundation and Security

**Reference:** `01-backend-foundation-and-security.md`

Implement the backend infrastructure before business functionality.

#### 1. Maven project structure

- Establish the documented Maven project structure.
- Configure Java 24.
- Configure Spring Boot.
- Configure Spring Cloud dependencies.
- Configure dependency management using the Spring Cloud BOM.
- Establish consistent build conventions.
- Configure environment-based properties.

#### 2. Eureka Discovery Server

Implement Eureka Server configuration, service registration, discovery configuration, health checks, and service instance configuration.

Verify that services can register and discover one another.

#### 3. API Gateway

Implement:

- Spring Cloud Gateway.
- Service-based routing.
- Eureka-based service discovery.
- JWT authentication integration.
- Gateway-level authorization policies where appropriate.
- Consistent error handling.
- Request correlation identifiers.

Do not place business logic in the Gateway.

#### 4. Service skeletons

Create the documented service modules:

- Asset Service.
- Maintenance Service.
- Reporting Service.

Each service must have a consistent project structure and independent configuration.

#### 5. Keycloak and Spring Security

Implement:

- Keycloak realm configuration.
- Application client configuration.
- Application roles.
- JWT validation.
- Role-based authorization.
- Authenticated user identification.
- Service-to-service security where required.

Required roles:

- `SYSTEM_ADMIN`
- `STORE_OFFICER`
- `ASSET_OFFICER`
- `DEPARTMENT_CUSTODIAN`
- `WORKSHOP_TECHNICIAN`
- `AUTHORIZED_MANAGER`
- `AUDITOR`

Do not store user passwords in PostgreSQL.

#### 6. Shared technical components

Implement only genuinely reusable components, such as common error response structures, shared validation conventions, request correlation handling, common security utilities, and shared API response conventions where required.

Avoid unnecessary shared modules or tightly coupling services.

**Completion criteria:**

- Maven build succeeds.
- Eureka starts successfully.
- Gateway starts successfully.
- Business services register with Eureka.
- Keycloak authentication works.
- JWT validation works.
- Role-based endpoint protection is verified.
- Foundation tests pass.

---

### PRIORITY 2 — Database Architecture and Implementation

**Reference:** `04-database-architecture-and-implementation.md`

This phase is mandatory and must be completed before substantial business functionality is implemented.

#### 1. Database ownership

| Service | Database |
|---|---|
| Asset Service | `asset_db` |
| Maintenance Service | `maintenance_db` |
| Reporting Service | `reporting_db` |

Configure independent database connections.

#### 2. Relational database design

Before creating entities:

- Produce the service ownership matrix.
- Produce service-specific ER diagrams.
- Define primary keys.
- Define foreign keys within each database.
- Define unique constraints.
- Define indexes.
- Define nullability.
- Define lifecycle status constraints.
- Define historical data requirements.
- Define audit fields.
- Define deletion and retention rules.

Validate the model against the documented business workflows. Do not create cross-service foreign keys.

#### 3. Flyway implementation

Create actual SQL migration files for each service under:

`src/main/resources/db/migration/`

Implement initial schemas, tables, primary keys, foreign keys, unique constraints, check constraints, indexes, required defaults, and subsequent schema changes through new versioned migrations.

Requirements:

- PostgreSQL 16 compatibility.
- No Hibernate automatic schema generation in production-like environments.
- Hibernate schema validation.
- Never modify migrations already applied to an existing database.
- Use new migrations for subsequent changes.

#### 4. JPA implementation

For every approved entity:

- Implement the entity class.
- Define appropriate column mappings.
- Define relationships.
- Define entity constraints.
- Implement auditing fields where required.
- Apply appropriate fetch strategies.
- Avoid unnecessary eager loading.
- Avoid circular serialization.
- Implement optimistic locking where justified.

#### 5. Repository implementation

Create repositories for the required entities. Implement standard persistence operations, custom queries where necessary, pagination, filtering, sorting, and efficient query strategies.

Avoid unnecessary database queries and N+1 query problems.

#### 6. Database integration testing

Use PostgreSQL Testcontainers.

Verify:

- Flyway migration execution.
- Entity persistence.
- Relationship integrity.
- Unique constraints.
- Foreign-key constraints.
- Check constraints.
- Index-dependent query behavior where appropriate.
- Transaction rollback.
- Invalid database operations.

**Completion criteria:**

- All approved service databases are configured.
- ER diagrams are documented.
- Database migrations execute successfully.
- JPA entities match the migrations.
- Repository interfaces are implemented.
- Database constraints are verified.
- Integration tests pass against PostgreSQL.
- No cross-service database access exists.

Do not mark this phase complete when only ER diagrams or JPA entities exist.

---

### PRIORITY 3 — Core Asset Management Functionality

**Reference:** `02-core-business-services.md`

Implement the Asset Service business functionality using the completed database design.

#### 1. Department and category management

Implement department registration and management, asset category management, category validation, and required authorization.

#### 2. Asset receiving

Implement receiving record creation, purchased item receiving, donated item receiving, received-item registration, receiving verification, and receiving history.

#### 3. Asset qualification

Implement the documented qualification workflow. Ensure received items are evaluated before fixed asset registration. Prevent invalid registration and duplicate asset records.

#### 4. Asset registration

Implement asset registration, asset tag generation or assignment according to approved rules, duplicate asset-tag prevention, asset category association, acquisition details, asset document metadata, and asset lifecycle status.

#### 5. Asset assignment and custody

Implement asset assignment, department association, custodian association, assignment confirmation, assignment history, and asset return or reassignment.

Enforce the documented rules for active assignments.

#### 6. Asset transfers

Implement transfer request creation, transfer request validation, manager approval or rejection, approved transfer processing, assignment history updates, and transfer history.

Ensure unauthorized users cannot approve or process transfers.

#### 7. Asset condition and lifecycle history

Implement asset condition updates, condition history, lifecycle status validation, and asset history retrieval.

**Completion criteria:**

- All documented core asset workflows work.
- Business rules are enforced.
- Database transactions preserve consistency.
- REST endpoints are implemented.
- DTO validation is implemented.
- Authorization is enforced.
- Audit requirements are covered.
- Unit and integration tests pass.

---

### PRIORITY 4 — Advanced Business Functionality

**Reference:** `03-advanced-services-and-integration.md`

Implement advanced services after core asset functionality is stable.

#### 1. Maintenance Service

Implement:

- Maintenance request creation.
- Technician assignment.
- Maintenance inspection.
- Fault diagnosis.
- Maintenance approval.
- Repair activity records.
- Spare parts management.
- Material usage.
- Maintenance cost calculation where required.
- Maintenance progress tracking.
- Maintenance completion.
- Maintenance history.

**Important restriction:** All maintenance operations must be performed through the organization's internal workshop. Do not implement external maintenance providers, outsourced maintenance workflows, or external garage management.

#### 2. Maintenance approval

Implement the documented approval workflow. Ensure major maintenance requires the required authorized approval.

Record request information, diagnosis, approval decision, approver identity, approval timestamp, approval comments, and work completion details.

Prevent unauthorized approval and invalid workflow transitions.

#### 3. Asset disposal

Implement disposal functionality within the Asset Service.

Include disposal request creation, disposal reason, manager approval or rejection, disposal processing, disposal records, asset lifecycle status updates, and disposal history.

Ensure disposed assets cannot be assigned or processed through incompatible lifecycle operations.

#### 4. Reporting Service

Implement report APIs for:

- Asset registration.
- Asset allocation.
- Asset transfers.
- Asset condition.
- Maintenance activities.
- Asset disposal.
- Audit activities.
- Management reporting.

Implement filtering, pagination, and export functionality only as specified by the documentation.

Reporting Service must not directly query another service's database.

#### 5. Audit logging

Implement traceable audit records for important business operations.

Capture where applicable:

- Authenticated user identifier.
- Action.
- Entity type.
- Entity identifier.
- Timestamp.
- Service name.
- Relevant changed fields.
- Request correlation identifier.

Do not expose passwords, tokens, or secrets in audit records.

**Completion criteria:**

- Maintenance workflows work correctly.
- Approval workflows enforce the required roles.
- Disposal workflows preserve asset history.
- Reporting APIs return valid information.
- Audit records are traceable.
- Service integration works.
- Unit and integration tests pass.

---

### PRIORITY 5 — API Integration and System-Wide Validation

**Reference:** All five Markdown documents.

Verify the complete backend as an integrated system.

#### API standards

Ensure all services follow versioned REST endpoints, appropriate HTTP methods, request and response DTOs, Bean Validation, centralized exception handling, consistent API error responses, pagination, filtering, sorting, OpenAPI documentation, and role-based authorization.

#### Service integration

Verify:

- Gateway-to-service routing.
- Eureka service discovery.
- Asset Service to Maintenance Service communication.
- Maintenance Service to Asset Service communication where required.
- Reporting Service data retrieval or synchronization.
- JWT propagation and validation.
- Service-to-service authentication.
- Timeout and failure handling.

#### End-to-end workflow scenarios

**Scenario A: Asset registration**

1. Store Officer creates a receiving record.
2. Received items are registered.
3. Items are verified and qualified.
4. Asset Officer registers the qualifying item.
5. The asset receives a unique asset tag.
6. The asset can be retrieved through the API.

**Scenario B: Asset assignment**

1. Asset Officer assigns an asset.
2. The custodian is associated with the assignment.
3. Assignment information is recorded.
4. The asset's assignment history is available.

**Scenario C: Asset transfer**

1. Custodian requests a transfer.
2. Authorized Manager reviews the request.
3. The manager approves or rejects it.
4. Asset Officer processes an approved transfer.
5. Assignment history is updated.

**Scenario D: Internal maintenance**

1. Custodian reports an asset problem.
2. Maintenance request is created.
3. Technician is assigned.
4. Technician inspects the asset.
5. Technician records diagnosis.
6. Required approval is obtained.
7. Technician performs and records the repair.
8. Maintenance is completed.
9. Maintenance history is available.

**Scenario E: Asset disposal**

1. Asset Officer creates a disposal request.
2. Authorized Manager reviews it.
3. The request is approved or rejected.
4. Approved disposal is processed.
5. Asset lifecycle status is updated.
6. Disposal history is available.

**Scenario F: Reporting and audit**

1. Business operations generate traceable records.
2. Reporting Service retrieves or receives the required information.
3. Authorized users can retrieve reports.
4. Audit records identify responsible actors and affected operations.

**Completion criteria:** All required workflows are tested across their service boundaries.

---

### PRIORITY 6 — Docker, CI, and Final Quality Assurance

**Reference:** `configuration.md` and all implementation documents.

#### 1. Docker

Implement Dockerfiles for backend services, Docker Compose, PostgreSQL configuration, Keycloak configuration, Eureka configuration, Gateway configuration, business service configuration, health checks, persistent volumes, and environment variables.

Ensure service communication works using Docker service names.

Provide an example environment file without real secrets.

#### 2. GitHub Actions

Implement CI only.

The workflow must:

1. Check out the repository.
2. Set up Java 24.
3. Configure Maven.
4. Build the project.
5. Run unit tests.
6. Run integration tests where configured.
7. Verify the build result.
8. Report failures clearly.

Do not implement automated deployment.

#### 3. Final testing

Execute Maven compilation, unit tests, integration tests, database migration tests, security tests, API tests, service integration tests, and Docker Compose startup verification.

Do not claim a test passed unless it was actually executed. If a test cannot run, report the reason and its status.

#### 4. Documentation

Update technical documentation to reflect the actual implementation.

Include final architecture, service responsibilities, database ownership, ER diagrams, API documentation, security configuration, environment setup, Docker startup instructions, testing instructions, and known limitations.

Do not document unimplemented features as completed.

---

## 6. Implementation Management Rules

### Work incrementally

Implement one logical feature at a time.

For each feature:

1. Identify its requirements in the project documentation.
2. Identify its dependencies.
3. Inspect existing implementation.
4. Prepare an implementation plan.
5. Implement the database migration if required.
6. Implement entities and repositories.
7. Implement business logic.
8. Implement REST APIs.
9. Apply authorization.
10. Write unit tests.
11. Write integration tests.
12. Execute the tests.
13. Update relevant documentation.
14. Report the result.

Do not implement multiple unrelated features in one uncontrolled change.

### Preserve existing functionality

- Do not overwrite working configurations without justification.
- Do not delete existing functionality without approval.
- Do not change unrelated modules.
- Do not modify the InsureTech project.
- Do not introduce frontend implementation.
- Do not create placeholder implementations and report them as complete.
- Do not duplicate existing functionality.

### Database integrity

- Flyway migrations are the source of truth for database schema changes.
- Never rely on Hibernate to create production database tables.
- Never modify an already-applied migration.
- Never create cross-service foreign keys.
- Never directly modify another service's database.
- Preserve business transaction history.
- Validate lifecycle transitions.
- Avoid destructive database operations without explicit approval.

### Security

- Enforce authorization inside each business service.
- Never rely exclusively on Gateway authorization.
- Validate JWT tokens.
- Enforce role restrictions.
- Protect sensitive information.
- Do not commit secrets.
- Do not weaken existing Keycloak configuration to make tests pass.

### Testing discipline

- Never skip failing tests silently.
- Never mock database behavior in tests intended to verify actual PostgreSQL constraints.
- Use Testcontainers for database integration tests.
- Fix regressions introduced by implementation.
- Report environmental failures separately from code failures.

---

## 7. Priority and Dependency Management

| Priority | Implementation | Must be completed before |
|---|---|---|
| P0 | Documentation and repository inspection | All implementation |
| P1 | Backend foundation and security | Business service implementation |
| P2 | Database architecture and migrations | Core persistence implementation |
| P3 | Core Asset Service | Advanced business integration |
| P4 | Maintenance, disposal, reporting, and audit | Full system integration |
| P5 | API and workflow integration | Final system validation |
| P6 | Docker, CI, and final QA | Project completion |

Work on independent tasks in parallel only when their dependencies and interfaces have already been agreed and doing so will not create conflicting changes.

If a phase exposes a missing requirement or architectural conflict, stop the affected work, document the issue, and resolve it before proceeding.

---

## 8. Definition of Done

A feature is complete only when:

- [ ] Its requirements are identified in project documentation.
- [ ] Its business logic is implemented.
- [ ] Its database changes are implemented where required.
- [ ] Flyway migrations execute successfully.
- [ ] JPA entities match the database schema.
- [ ] Repositories are implemented.
- [ ] REST APIs are implemented.
- [ ] Validation and error handling are implemented.
- [ ] Authorization is enforced.
- [ ] Audit requirements are satisfied.
- [ ] Unit tests pass.
- [ ] Integration tests pass.
- [ ] Relevant workflow scenarios are verified.
- [ ] OpenAPI documentation is updated.
- [ ] No unrelated functionality is broken.

A phase is complete only when all its required acceptance criteria are satisfied.

---

## 9. Progress Reporting

After each phase, provide a clear implementation report.

### Phase: [Phase Name]

**Status:** Not Started / In Progress / Blocked / Completed

**Implemented:**
- List actual completed functionality.

**Database:**
- List created databases, migrations, entities, repositories, and constraints.

**Security:**
- List completed authentication and authorization work.

**Testing:**
- List tests executed and their actual results.

**Remaining:**
- List incomplete requirements.

**Blockers:**
- Identify unresolved requirements, configuration conflicts, or environmental problems.

**Files changed:**
- List important created, modified, or deleted files.

**Next priority:**
- Identify the next task according to the implementation sequence.

Never report a phase as completed based only on generated files or unexecuted tests.

---

## 10. Final Deliverables

At the end of implementation, provide:

1. Complete backend source code.
2. Working microservices architecture.
3. API Gateway and Eureka.
4. Keycloak and Spring Security integration.
5. PostgreSQL databases.
6. Complete Flyway migrations.
7. JPA entities and repositories.
8. Implemented asset management workflows.
9. Implemented internal workshop maintenance workflows.
10. Implemented disposal workflows.
11. Reporting and audit functionality.
12. Service-to-service integration.
13. Unit and integration tests.
14. Dockerfiles and Docker Compose.
15. GitHub Actions CI.
16. OpenAPI documentation.
17. ER diagrams and database documentation.
18. Local setup and execution instructions.
19. Final implementation status report.
20. Known limitations and unresolved decisions.

---

## 11. Final Execution Instruction

Begin with PRIORITY 0.

Read and understand all five Markdown documents before making code changes.

Then implement Asset-ERP incrementally in the specified priority order.

Treat the documents as a coordinated specification for one integrated backend system, not as independent projects.

Prioritize:

1. Correct architecture.
2. Clear service ownership.
3. Database integrity.
4. Correct business workflows.
5. Secure authorization.
6. Reliable service integration.
7. Automated testing.
8. Maintainable code.

**Do not stop after producing an implementation plan. Once the plan is established and any critical conflicts are resolved, proceed with actual implementation phase by phase.**

Do not claim completion until the backend has been implemented, integrated, and tested against the documented requirements.
