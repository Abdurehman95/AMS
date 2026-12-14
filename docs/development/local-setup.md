# Local Setup Guide

## 1. Prerequisites
- **Java 24** (tested with JDK `24.0.1`)
- **Docker** & **Docker Compose**
- **Maven Wrapper** included in `backend/` (`backend/mvnw`, `backend/mvnw.cmd`)

## 2. Environment File
Copy the template at the repository root (never commit `.env`):
- **Windows PowerShell:** `Copy-Item .env.example .env`
- **Linux / macOS:** `cp .env.example .env`

Set `KEYCLOAK_ADMIN` / `KEYCLOAK_ADMIN_PASSWORD` and database passwords in `.env` as needed.

## 3. Starting the Container Stack
From the repository root (`AMS/`):
```bash
docker compose up --build -d
```

Check container status and run the health check script:
```bash
docker compose ps
bash backend/infrastructure/scripts/health-check.sh
```

## 4. Service Endpoints
- **API Gateway:** `http://localhost:8080/actuator/health`
- **Eureka Registry:** `http://localhost:8761`
- **Keycloak (`asset-erp` realm):** `http://localhost:8180`
- **pgAdmin 4 (Browser DB UI):** `http://localhost:5050`
- **Asset Service Swagger UI:** `http://localhost:8081/swagger-ui.html`
- **Maintenance Service Swagger UI:** `http://localhost:8082/swagger-ui.html`
- **Reporting Service Swagger UI:** `http://localhost:8083/swagger-ui.html`

## 5. Stopping the Stack
Preserve PostgreSQL (`postgres_data`) and uploaded asset documents (`asset_documents`):
```bash
docker compose down
```

