# Asset-ERP

**Integrated Fixed Asset and Workshop Management System**

A comprehensive microservices-based backend platform for managing fixed assets throughout their entire lifecycle, from acquisition to disposal, with integrated internal workshop maintenance capabilities.

---

## Table of Contents

- [Overview](#overview)
- [System Architecture](#system-architecture)
- [Technology Stack](#technology-stack)
- [System Workflow](#system-workflow)
- [Features](#features)
- [Repository Structure](#repository-structure)
- [Quick Start](#quick-start)
- [Development Setup](#development-setup)
- [API Documentation](#api-documentation)
- [Testing](#testing)
- [Deployment](#deployment)
- [Security](#security)
- [Contributing](#contributing)
- [License](#license)

---

## Overview

Asset-ERP is an enterprise-grade Fixed Asset and Workshop Management System designed to streamline asset lifecycle management and internal maintenance operations. The system provides:

- **Complete Asset Lifecycle Management**: From receiving and registration to assignment, transfer, condition tracking, and disposal
- **Internal Workshop Maintenance**: End-to-end maintenance workflow including requests, inspections, diagnoses, approvals, work records, and material usage
- **Comprehensive Reporting**: Asset inventory, assignments, transfers, maintenance history, disposal records, and management summaries
- **Role-Based Access Control**: Fine-grained permissions for different organizational roles
- **Audit Trail**: Complete audit logging for compliance and traceability

### Scope

This repository implements the **backend platform and internal workshop maintenance workflows only**. The following are out of scope:
- Outsourced/external garage workflows
- Frontend UI implementation
- Mobile applications

---

## System Architecture

### Microservices Architecture

Asset-ERP follows a microservices architecture with service-oriented design principles:

```
┌─────────────────────────────────────────────────────────────────┐
│                         API Gateway (8080)                        │
│                    (Spring Cloud Gateway)                        │
│         JWT Validation | Routing | Load Balancing               │
└────────────────────┬────────────────────────────────────────────┘
                     │
         ┌───────────┼───────────┬──────────────┐
         │           │           │              │
         ▼           ▼           ▼              ▼
┌──────────────┐ ┌──────────────┐ ┌──────────────┐ ┌──────────────┐
│ Asset Service│ │Maintenance   │ │Reporting     │ │   Discovery  │
│   (8081)     │ │   Service    │ │   Service    │ │   Server     │
│              │ │   (8082)     │ │   (8083)     │ │   (8761)     │
│ Asset CRUD   │ │ Maintenance  │ │ Reports      │ │   (Eureka)   │
│ Assignments  │ │ Workflow     │ │ Audit Logs   │ │ Service Reg  │
│ Transfers    │ │ Inspections  │ │              │ │              │
│ Condition    │ │ Diagnoses    │ │              │ │              │
│ Disposals    │ │ Approvals    │ │              │ │              │
└──────┬───────┘ └──────┬───────┘ └──────┬───────┘ └──────────────┘
       │                │                │
       └────────────────┴────────────────┘
                       │
                       ▼
              ┌────────────────┐
              │  PostgreSQL 16 │
              │                │
              │  asset_db      │
              │  maintenance_db│
              │  reporting_db  │
              │  keycloak_db   │
              └────────────────┘
                       
┌─────────────────────────────────────────────────────────────────┐
│                      Keycloak (8180)                               │
│              (OAuth 2.0 / OpenID Connect)                          │
│         JWT Token Issuance | Role Management                       │
└─────────────────────────────────────────────────────────────────┘
```

### Service Boundaries

Each microservice maintains ownership of its own data:

| Service | Database | Primary Responsibilities |
|---------|----------|-------------------------|
| **Asset Service** | `asset_db` | Asset lifecycle, categories, departments, assignments, transfers, condition history, disposals |
| **Maintenance Service** | `maintenance_db` | Maintenance requests, inspections, diagnoses, approvals, work records, spare parts, material usage |
| **Reporting Service** | `reporting_db` | Report generation, audit logs, report history |
| **Discovery Server** | N/A | Service registration and discovery (Eureka) |
| **API Gateway** | N/A | Request routing, JWT validation, load balancing |

### Communication Patterns

- **Gateway Pattern**: All external requests route through API Gateway
- **Service Discovery**: Services register with Eureka and discover each other dynamically
- **HTTP/REST**: Inter-service communication via REST APIs
- **Event-Driven**: Audit events published asynchronously to Reporting Service
- **Database per Service**: Each service owns its database schema

---

## Technology Stack

### Core Technologies

| Component | Technology | Version |
|-----------|-----------|---------|
| **Programming Language** | Java | 24 |
| **Backend Framework** | Spring Boot | 4.2.0 |
| **Microservices Framework** | Spring Cloud | 2026.0.0 |
| **API Gateway** | Spring Cloud Gateway | 2026.0.0 |
| **Service Discovery** | Netflix Eureka | 2026.0.0 |
| **Database** | PostgreSQL | 16 |
| **ORM** | Spring Data JPA / Hibernate | 7.4.15 |
| **Database Migration** | Flyway | Latest |
| **Authentication** | Keycloak | 26.0.7 |
| **Authorization** | Spring Security | 7.2.0 |
| **API Documentation** | OpenAPI / SpringDoc | 3.2.1 |
| **Build Tool** | Maven | 3.9.9 |
| **Containerization** | Docker / Docker Compose | Latest |
| **Testing** | JUnit 5, Mockito, Testcontainers | Latest |

### Infrastructure

- **Container Orchestration**: Docker Compose
- **Database Administration**: pgAdmin 4
- **CI/CD**: GitHub Actions
- **Version Control**: Git

---

## System Workflow

### 1. Asset Lifecycle Workflow

```
┌─────────────┐    ┌─────────────┐    ┌─────────────┐    ┌─────────────┐
│  Receiving  │───▶│ Registration│───▶│ Assignment  │───▶│  Transfers  │
│  & Verification│   │   & Tagging │    │   & Custody │    │   & Moves   │
└─────────────┘    └─────────────┘    └─────────────┘    └─────────────┘
                                                                   │
                                                                   ▼
┌─────────────┐    ┌─────────────┐    ┌─────────────┐    ┌─────────────┐
│   Disposal  │◀───│  Condition  │◀───│ Maintenance │◀───│  Condition  │
│  & Write-off│    │   Changes   │    │   History   │    │   Tracking  │
└─────────────┘    └─────────────┘    └─────────────┘    └─────────────┘
```

#### Detailed Asset Workflow

1. **Receiving & Verification**
   - Receive items from suppliers
   - Verify against purchase orders
   - Inspect condition and specifications
   - Create receiving records

2. **Registration & Tagging**
   - Register asset in system
   - Generate unique asset tag (AST-XXXX)
   - Assign to category and department
   - Upload supporting documents

3. **Assignment & Custody**
   - Assign to department custodian
   - Track physical location
   - Record handover details
   - Monitor custody changes

4. **Condition Tracking**
   - Periodic condition assessments
   - Record condition changes (NEW, GOOD, FAIR, POOR, DAMAGED)
   - Trigger maintenance requests for degraded assets
   - Maintain condition history

5. **Maintenance Integration**
   - Create maintenance requests based on condition
   - Track maintenance impact on asset value
   - Update condition after repairs
   - Record maintenance costs

6. **Transfers & Moves**
   - Transfer between departments
   - Location changes
   - Custody updates
   - Transfer approval workflow

7. **Disposal & Write-off**
   - Initiate disposal request
   - Approval workflow
   - Record disposal method (sale, scrap, donation)
   - Update asset status to DISPOSED
   - Remove from active inventory

### 2. Maintenance Workflow

```
┌─────────────┐    ┌─────────────┐    ┌─────────────┐    ┌─────────────┐
│   Request   │───▶│  Assignment │───▶│ Inspection │───▶│  Diagnosis  │
│  Creation   │    │   of Tech   │    │ & Check     │    │  & Findings │
└─────────────┘    └─────────────┘    └─────────────┘    └─────────────┘
                                                   │
                                                   ▼
┌─────────────┐    ┌─────────────┐    ┌─────────────┐    ┌─────────────┐
│   Complete  │◀───│   Work      │◀───│  Approval   │◀───│   Quote     │
│   & Close   │    │  Execution  │    │   Workflow  │    │  & Cost Est │
└─────────────┘    └─────────────┘    └─────────────┘    └─────────────┘
```

#### Detailed Maintenance Workflow

1. **Request Creation**
   - Department custodian or asset officer creates request
   - Specify asset, priority, and issue description
   - Request enters PENDING status

2. **Technician Assignment**
   - Asset officer assigns workshop technician
   - Status changes to ASSIGNED
   - Technician receives notification

3. **Inspection**
   - Technician inspects asset
   - Records findings and observations
   - Uploads inspection photos
   - Status changes to INSPECTED

4. **Diagnosis**
   - Technician diagnoses the problem
   - Identifies required parts and labor
   - Estimates work scope
   - Status changes to DIAGNOSED

5. **Approval Submission**
   - Technician submits for approval
   - Includes diagnosis, parts list, cost estimate
   - Status changes to PENDING_APPROVAL

6. **Approval Workflow**
   - Authorized manager reviews request
   - Approves or rejects with remarks
   - Status changes to APPROVED or REJECTED

7. **Work Execution**
   - Technician performs repairs
   - Records work details and hours
   - Uses spare parts from inventory
   - Records material consumption
   - Status changes to IN_PROGRESS

8. **Completion**
   - Technician marks work complete
   - Updates asset condition
   - Status changes to COMPLETED
   - Asset returns to service

### 3. Reporting & Audit Workflow

```
┌─────────────┐    ┌─────────────┐    ┌─────────────┐    ┌─────────────┐
│   Report    │───▶│   Report    │───▶│   Audit     │───▶│   Report    │
│  Generation │    │  History    │    │   Logging   │    │  Delivery  │
└─────────────┘    └─────────────┘    └─────────────┘    └─────────────┘
```

#### Detailed Reporting Workflow

1. **Report Generation**
   - Authorized users request reports
   - Service queries relevant data from asset and maintenance services
   - Applies filters and pagination
   - Generates formatted output

2. **Report Types**
   - Asset Inventory Report
   - Asset Assignment Report
   - Asset Transfer Report
   - Asset Condition Report
   - Maintenance Report
   - Maintenance History by Asset
   - Disposal Report
   - Asset Lifecycle Report
   - Management Summary

3. **Audit Logging**
   - All CRUD operations logged
   - Includes actor, timestamp, action, entity
   - Stored in reporting database
   - Immutable audit trail

4. **Report History**
   - Track who generated which reports
   - Monitor report access patterns
   - Support compliance auditing

---

## Features

### Asset Management

- ✅ Asset registration with unique tagging
- ✅ Category and department management
- ✅ Receiving record management
- ✅ Asset assignment and custody tracking
- ✅ Inter-department transfers
- ✅ Condition assessment and history
- ✅ Document attachment support
- ✅ Disposal workflow with approvals
- ✅ Asset search and filtering
- ✅ Paginated asset listing

### Maintenance Management

- ✅ Maintenance request creation
- ✅ Technician assignment
- ✅ Inspection recording with photos
- ✅ Diagnosis and findings
- ✅ Approval workflow
- ✅ Work record tracking
- ✅ Spare parts inventory
- ✅ Material usage tracking
- ✅ Maintenance history by asset
- ✅ Priority-based triage
- ✅ Status-based workflow

### Reporting & Analytics

- ✅ Asset inventory reports
- ✅ Assignment and transfer reports
- ✅ Condition analysis reports
- ✅ Maintenance reports
- ✅ Disposal reports
- ✅ Asset lifecycle reports
- ✅ Management summary dashboard
- ✅ Report generation history
- ✅ Comprehensive audit logs

### Security & Access Control

- ✅ OAuth 2.0 / OpenID Connect authentication
- ✅ JWT-based stateless authentication
- ✅ Role-based access control (RBAC)
- ✅ Fine-grained permissions
- ✅ Service account authentication
- ✅ Correlation ID tracking
- ✅ Secure API endpoints

### Infrastructure

- ✅ Service discovery with Eureka
- ✅ API Gateway with routing
- ✅ Database per service pattern
- ✅ Flyway database migrations
- ✅ Docker containerization
- ✅ Health check endpoints
- ✅ Graceful shutdown
- ✅ Horizontal scaling ready

---

## Repository Structure

```
AMS/
├── backend/                          # Maven multi-module project
│   ├── common-lib/                   # Shared utilities and common code
│   │   ├── src/main/java/
│   │   │   ├── api/                  # Common API responses
│   │   │   ├── error/                # Exception handling
│   │   │   ├── logging/              # Correlation ID logging
│   │   │   ├── pagination/           # Pagination utilities
│   │   │   ├── persistence/          # JPA base entities
│   │   │   └── security/             # Security utilities
│   │   └── src/test/java/            # Unit tests
│   ├── discovery-server/             # Eureka Discovery Server
│   │   ├── src/main/java/
│   │   └── src/main/resources/
│   ├── api-gateway/                  # Spring Cloud Gateway
│   │   ├── src/main/java/
│   │   │   ├── filters/              # Gateway filters
│   │   │   └── security/             # Gateway security config
│   │   └── src/main/resources/
│   └── services/
│       ├── asset-service/            # Asset Lifecycle Service
│       │   ├── src/main/java/
│       │   │   ├── asset/            # Asset domain
│       │   │   ├── assignment/      # Assignment domain
│       │   │   ├── category/         # Category domain
│       │   │   ├── condition/        # Condition domain
│       │   │   ├── disposal/         # Disposal domain
│       │   │   ├── receiving/        # Receiving domain
│       │   │   └── transfer/         # Transfer domain
│       │   ├── src/main/resources/
│       │   │   ├── db/migration/     # Flyway migrations
│       │   │   └── application.yml
│       │   └── src/test/java/        # Unit & integration tests
│       ├── maintenance-service/       # Maintenance Service
│       │   ├── src/main/java/
│       │   │   ├── request/          # Maintenance request domain
│       │   │   ├── inspection/       # Inspection domain
│       │   │   ├── diagnosis/        # Diagnosis domain
│       │   │   ├── approval/         # Approval domain
│       │   │   ├── work/             # Work record domain
│       │   │   └── sparepart/        # Spare parts domain
│       │   ├── src/main/resources/
│       │   │   ├── db/migration/     # Flyway migrations
│       │   │   └── application.yml
│       │   └── src/test/java/        # Unit & integration tests
│       └── reporting-service/        # Reporting & Audit Service
│           ├── src/main/java/
│           │   ├── report/            # Report generation
│           │   └── audit/             # Audit logging
│           ├── src/main/resources/
│           │   ├── db/migration/     # Flyway migrations
│           │   └── application.yml
│           └── src/test/java/        # Unit & integration tests
│   └── infrastructure/               # Infrastructure configuration
│       ├── docker/
│       │   ├── postgres/
│       │   │   └── init/
│       │   │       └── 01-create-databases.sh
│       │   ├── keycloak/
│       │   │   └── asset-erp-realm.json
│       │   └── pgadmin/
│       │       └── servers.json
│       └── scripts/
│           ├── create-databases.sql
│           └── health-check.sh
├── docs/                             # Documentation
│   ├── testing/
│   │   └── backend-health-report.md
│   └── README.md
├── .github/
│   └── workflows/
│       └── backend-ci.yml
├── compose.yaml                      # Docker Compose configuration
├── .env.example                      # Environment variables template
├── .gitignore                        # Git ignore rules
└── README.md                         # This file
```

---

## Quick Start

### Prerequisites

- **Docker Desktop** (for container orchestration)
- **Java 24** (for local development)
- **Maven 3.9+** (included via wrapper)
- **Git** (for version control)

### Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd AMS
   ```

2. **Configure environment variables**
   ```bash
   # Copy the environment template
   cp .env.example .env
   
   # Edit .env with your configuration
   # Note: Use the Keycloak secret from the realm export (CHANGE_ME_LOCAL)
   # or update the realm export to match your preferred secret
   ```

3. **Start the infrastructure**
   ```bash
   # Build and start all services
   docker compose up --build -d
   
   # Verify all containers are healthy
   docker compose ps
   ```

4. **Verify services**
   ```bash
   # Check Discovery Server
   curl http://localhost:8761/actuator/health
   
   # Check API Gateway
   curl http://localhost:8080/actuator/health
   
   # Check Asset Service
   curl http://localhost:8081/actuator/health
   
   # Check Maintenance Service
   curl http://localhost:8082/actuator/health
   
   # Check Reporting Service
   curl http://localhost:8083/actuator/health
   
   # Check Keycloak
   curl http://localhost:8180/health/ready
   ```

5. **Access Keycloak Admin Console**
   - URL: http://localhost:8180/admin
   - Username: `admin`
   - Password: `admin` (from .env or CHANGE_ME_LOCAL)

6. **Stop the infrastructure**
   ```bash
   docker compose down
   ```

---

## Development Setup

### Local Development

1. **Set up Java environment**
   ```bash
   # Verify Java version
   java -version  # Should be Java 24
   ```

2. **Build the project**
   ```bash
   cd backend
   ./mvnw clean verify
   ```

3. **Run individual services locally**
   ```bash
   # Asset Service
   cd services/asset-service
   ../../mvnw spring-boot:run
   
   # Maintenance Service
   cd services/maintenance-service
   ../../mvnw spring-boot:run
   
   # Reporting Service
   cd services/reporting-service
   ../../mvnw spring-boot:run
   ```

### Database Access

- **pgAdmin**: http://localhost:5050
  - Email: admin@asseterp.com
  - Password: (from .env)
- **Direct PostgreSQL**: localhost:5432
  - Databases: asset_db, maintenance_db, reporting_db, keycloak_db

### API Documentation

Each service exposes OpenAPI/Swagger documentation:

- **Asset Service**: http://localhost:8081/swagger-ui.html
- **Maintenance Service**: http://localhost:8082/swagger-ui.html
- **Reporting Service**: http://localhost:8083/swagger-ui.html

---

## API Documentation

### Authentication

All API endpoints require JWT authentication. Obtain a token from Keycloak:

```bash
curl -X POST "http://localhost:8180/realms/asset-erp/protocol/openid-connect/token" \
  -H "Content-Type: application/x-www-form-urlencoded" \
  -d "client_id=asset-erp-internal" \
  -d "grant_type=client_credentials" \
  -d "client_secret=CHANGE_ME_LOCAL"
```

Include the token in requests:
```bash
curl -H "Authorization: Bearer <access_token>" http://localhost:8080/api/v1/assets
```

### API Endpoints

#### Asset Service (via Gateway)

| Endpoint | Method | Description | Roles Required |
|----------|--------|-------------|---------------|
| `/api/v1/assets` | GET | List assets (paginated) | ASSET_OFFICER, AUDITOR, SYSTEM_ADMIN |
| `/api/v1/assets` | POST | Register new asset | STORE_OFFICER, ASSET_OFFICER |
| `/api/v1/assets/{id}` | GET | Get asset details | ASSET_OFFICER, AUDITOR, SYSTEM_ADMIN |
| `/api/v1/assets/{id}` | PATCH | Update asset metadata | ASSET_OFFICER |
| `/api/v1/assignments` | POST | Create assignment | ASSET_OFFICER |
| `/api/v1/assignments/{id}` | PATCH | End assignment | ASSET_OFFICER |
| `/api/v1/transfers` | POST | Initiate transfer | ASSET_OFFICER |
| `/api/v1/transfers/{id}` | PATCH | Complete transfer | ASSET_OFFICER |
| `/api/v1/condition/{assetId}` | POST | Change condition | WORKSHOP_TECHNICIAN, ASSET_OFFICER |
| `/api/v1/disposals` | POST | Request disposal | ASSET_OFFICER |
| `/api/v1/disposals/{id}` | PATCH | Approve disposal | AUTHORIZED_MANAGER |

#### Maintenance Service (via Gateway)

| Endpoint | Method | Description | Roles Required |
|----------|--------|-------------|---------------|
| `/api/v1/maintenance/requests` | GET | List maintenance requests | ASSET_OFFICER, WORKSHOP_TECHNICIAN, AUDITOR |
| `/api/v1/maintenance/requests` | POST | Create maintenance request | DEPARTMENT_CUSTODIAN, ASSET_OFFICER |
| `/api/v1/maintenance/requests/{id}/assign` | PATCH | Assign technician | ASSET_OFFICER |
| `/api/v1/maintenance/requests/{id}/inspections` | POST | Record inspection | WORKSHOP_TECHNICIAN |
| `/api/v1/maintenance/requests/{id}/diagnoses` | POST | Record diagnosis | WORKSHOP_TECHNICIAN |
| `/api/v1/maintenance/requests/{id}/submit-approval` | POST | Submit for approval | ASSET_OFFICER, WORKSHOP_TECHNICIAN |
| `/api/v1/maintenance/approvals/{id}/approve` | PATCH | Approve maintenance | AUTHORIZED_MANAGER |
| `/api/v1/maintenance/requests/{id}/work-records` | POST | Record work | WORKSHOP_TECHNICIAN |
| `/api/v1/maintenance/requests/{id}/complete` | POST | Complete maintenance | WORKSHOP_TECHNICIAN |

#### Reporting Service (via Gateway)

| Endpoint | Method | Description | Roles Required |
|----------|--------|-------------|---------------|
| `/api/v1/reports/assets/inventory` | GET | Asset inventory report | ASSET_OFFICER, AUDITOR, SYSTEM_ADMIN |
| `/api/v1/reports/assets/assignments` | GET | Assignment report | ASSET_OFFICER, AUDITOR, SYSTEM_ADMIN |
| `/api/v1/reports/maintenance` | GET | Maintenance report | ASSET_OFFICER, AUDITOR, SYSTEM_ADMIN |
| `/api/v1/reports/disposals` | GET | Disposal report | ASSET_OFFICER, AUDITOR, SYSTEM_ADMIN |
| `/api/v1/reports/management/summary` | GET | Management summary | AUTHORIZED_MANAGER, AUDITOR, SYSTEM_ADMIN |

### Roles

- **SYSTEM_ADMIN**: Full system access
- **STORE_OFFICER**: Receiving and verification
- **ASSET_OFFICER**: Asset lifecycle management
- **DEPARTMENT_CUSTODIAN**: Asset custody and maintenance requests
- **WORKSHOP_TECHNICIAN**: Maintenance execution
- **AUTHORIZED_MANAGER**: Approvals and authorizations
- **AUDITOR**: Read-only access for audits
- **INTERNAL_SERVICE**: Service-to-service authentication

---

## Testing

### Run All Tests

```bash
cd backend
./mvnw clean verify
```

### Test Coverage

- **Unit Tests**: Service layer business logic
- **Integration Tests**: Database operations, Testcontainers
- **Security Tests**: Authentication and authorization
- **API Tests**: OpenAPI contract validation

### Test Results

Current test status:
- **Total Tests**: 35
- **Passed**: 35
- **Failed**: 0
- **Pass Rate**: 100%

See [Backend Health Report](docs/testing/backend-health-report.md) for detailed test results.

---

## Deployment

### Production Considerations

1. **Environment Variables**
   - Update all passwords and secrets
   - Configure production database URLs
   - Set production Keycloak URLs

2. **Database**
   - Use managed PostgreSQL service
   - Configure connection pooling
   - Enable SSL connections
   - Set up backup strategy

3. **Keycloak**
   - Use production Keycloak instance
   - Configure HTTPS
   - Set up proper realm and client configurations
   - Enable production-grade security

4. **Security**
   - Enable HTTPS for all services
   - Configure proper CORS policies
   - Set up firewall rules
   - Enable security headers

5. **Monitoring**
   - Configure application monitoring
   - Set up log aggregation
   - Enable health check alerts
   - Configure metrics collection

### Docker Deployment

```bash
# Build images
docker compose build

# Start services
docker compose up -d

# View logs
docker compose logs -f

# Scale services
docker compose up -d --scale asset-service=3
```

---

## Security

### Authentication Flow

1. Client authenticates with Keycloak
2. Keycloak issues JWT access token
3. Client includes token in Authorization header
4. API Gateway validates JWT signature
5. Gateway routes request to service
6. Service validates JWT and extracts roles
7. Service enforces @PreAuthorize rules

### Security Best Practices

- ✅ JWT stateless authentication
- ✅ Role-based access control
- ✅ Secure password storage
- ✅ SQL injection prevention (JPA/Hibernate)
- ✅ XSS prevention (input validation)
- ✅ CSRF protection (stateless JWT)
- ✅ Correlation ID for audit trails
- ✅ No secrets in code (environment variables)

---

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

### Development Guidelines

- Follow existing code style
- Write unit tests for new features
- Update documentation
- Ensure all tests pass
- Run `./mvnw clean verify` before committing

---

## License

This project is proprietary software. All rights reserved.

---

## Support

For support and questions:
- Email: support@asseterp.com
- Documentation: See [docs/](docs/) directory
- Issue Tracking: [GitHub Issues](https://github.com/your-org/AMS/issues)

---

## Version History

- **0.1.0-SNAPSHOT** (Current)
  - Initial release
  - Core asset management features
  - Internal maintenance workflow
  - Reporting and audit capabilities
  - Microservices architecture
  - Docker-based deployment

---

**Built with ❤️ for efficient asset and maintenance management**
