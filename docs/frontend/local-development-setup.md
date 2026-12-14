# Frontend Local Development Setup

## 1. Prerequisites
- **Node.js:** `22.x` (`v22.19.0` verified)
- **npm:** `10.x` (`10.9.3` verified)
- Running Asset-ERP backend containers (`docker compose up -d` from repository root)

## 2. Environment Setup
From `frontend/`:
- **PowerShell:** `Copy-Item .env.example .env.local`
- **Bash:** `cp .env.example .env.local`

Default values in `frontend/.env.example`:
- `NEXT_PUBLIC_API_BASE_URL=http://localhost:8080`
- `NEXT_PUBLIC_KEYCLOAK_URL=http://localhost:8180`
- `NEXT_PUBLIC_KEYCLOAK_REALM=asset-erp`
- `NEXT_PUBLIC_KEYCLOAK_CLIENT_ID=asset-erp-web`

## 3. Install & Verify Commands (Inside `frontend/`)
```bash
npm install
npm run lint
npm run typecheck
npm test
npm run build
```

## 4. Development Server & E2E
```bash
npm run dev
```
Open `http://localhost:3000`.

To run Playwright E2E tests (requires Chromium installed via `npx playwright install chromium` and running app):
```bash
npm run test:e2e
```

