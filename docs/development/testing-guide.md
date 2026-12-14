# Testing Guide

## 1. Full Multi-Module Build & Verification
Run unit tests, security tests, Spring Boot slices, and PostgreSQL 16 Testcontainers integration suites from `backend/`:

- **Windows PowerShell:**
  ```powershell
  cd backend
  .\mvnw.cmd clean verify
  ```
- **Linux / macOS:**
  ```bash
  cd backend
  ./mvnw clean verify
  ```

## 2. Single-Module Execution
Target a single module with its dependencies (`-am`), e.g.:
```powershell
cd backend
.\mvnw.cmd -pl services/asset-service -am test
```

## 3. Infrastructure & Compose Validation
From the repository root (`AMS/`):
```bash
docker compose --env-file .env.example config -q
```

When containers are running:
```bash
bash backend/infrastructure/scripts/health-check.sh
```

