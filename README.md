# Asset-ERP Backend

Backend microservices for the **Integrated Fixed Asset and Workshop Management System (Asset-ERP)** built with Java 24, Spring Boot `4.2.0`, Spring Cloud `2026.0.0`, PostgreSQL 16, Flyway, Eureka, Spring Cloud Gateway, and Keycloak OIDC/JWT.

> **Scope note:** This repository implements the backend platform and internal workshop maintenance workflows only. Outsourced/external garage workflows and frontend UI are out of scope.

## Repository Structure

| Path | Contents |
| --- | --- |
| `backend/` | Maven multi-module project (`pom.xml`, `mvnw`, `common-lib`, `discovery-server`, `api-gateway`, `services/asset-service`, `services/maintenance-service`, `services/reporting-service`) |
| `infrastructure/` | PostgreSQL init script (`docker/postgres/init/01-create-databases.sh`), Keycloak realm export (`docker/keycloak/asset-erp-realm.json`), SQL & health-check scripts (`scripts/`) |
| `docs/` | Project requirements, implementation specs, architecture diagrams, API documentation, and development guides |
| `compose.yaml`, `.env.example` | Root Docker Compose orchestration and environment template |
| `.github/workflows/backend-ci.yml` | GitHub Actions CI pipeline (build, Testcontainers tests, Compose validation) |

## Quick Start

1. Copy `.env.example` to `.env` at the repository root (never commit `.env`):
   - **Windows PowerShell:** `Copy-Item .env.example .env`
   - **Linux / macOS:** `cp .env.example .env`
2. Build and start PostgreSQL, Keycloak (`quay.io/keycloak/keycloak:26.0.7`), Discovery Server (`8761`), business services (`8081`–`8083`), and API Gateway (`8080`) from the repository root:
   ```bash
   docker compose up --build -d
   ```
3. Run health checks or stop the stack cleanly:
   ```bash
   docker compose ps
   docker compose down
   ```

See [Local Setup](docs/development/local-setup.md), [Database Setup & Inspection](docs/development/database-setup.md), and [Testing Guide](docs/development/testing-guide.md) for detailed instructions.

## Build & Verification

- **Full Maven suite (from `backend/`):** `.\mvnw.cmd clean verify` (Windows) or `./mvnw clean verify` (Linux/macOS)
- **Compose schema check (from repo root):** `docker compose --env-file .env.example config -q`

## Documentation

Browse the full documentation index in [docs/README.md](docs/README.md).
